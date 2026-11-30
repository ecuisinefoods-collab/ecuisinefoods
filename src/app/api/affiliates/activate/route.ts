import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !publishableKey || !serviceKey) return NextResponse.json({ error: "Account activation is temporarily unavailable. Please contact the programme team." }, { status: 503 });

  const body = await request.json().catch(() => ({}));
  const token = String(body.token || "");
  const password = String(body.password || "");
  if (token.length < 30 || token.length > 200) return NextResponse.json({ error: "This activation link is invalid or incomplete." }, { status: 400 });
  if (password.length < 10 || password.length > 128) return NextResponse.json({ error: "Choose a password between 10 and 128 characters." }, { status: 400 });

  const adminClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { data: activation, error: tokenError } = await adminClient
    .from("affiliate_program_activation_tokens")
    .select("id,application_id,issued_by,expires_at,used_at")
    .eq("token_hash", tokenHash).maybeSingle();
  if (tokenError || !activation || activation.used_at || new Date(activation.expires_at).getTime() <= Date.now()) {
    return NextResponse.json({ error: "This activation link has expired or has already been used. Please contact the programme team for a new link." }, { status: 410 });
  }

  const { data: application, error: applicationError } = await adminClient
    .from("affiliate_program_applications")
    .select("id,user_id,full_name,email,requested_model,referred_by_code,status,contact_verified_at,responsibilities_accepted,responsibilities_version,responsibilities_accepted_at")
    .eq("id", activation.application_id).maybeSingle();
  if (applicationError || !application || application.status !== "approved" || !application.contact_verified_at || !application.responsibilities_accepted || !application.responsibilities_version || !application.responsibilities_accepted_at) {
    return NextResponse.json({ error: "This application is not eligible for activation. Please contact the programme team." }, { status: 409 });
  }

  const { data: claimed, error: claimError } = await adminClient.from("affiliate_program_activation_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("id", activation.id).is("used_at", null).gt("expires_at", new Date().toISOString()).select("id").maybeSingle();
  if (claimError || !claimed) return NextResponse.json({ error: "This activation link has already been used or has expired." }, { status: 410 });

  let userId = application.user_id as string | null;
  let createdUser = false;
  if (userId) {
    const { error } = await adminClient.auth.admin.updateUserById(userId, { password, email_confirm: true, user_metadata: { full_name: application.full_name } });
    if (error) {
      await adminClient.from("affiliate_program_activation_tokens").update({ used_at: null }).eq("id", activation.id);
      return NextResponse.json({ error: "We could not update the existing sign-in account. Please contact the programme team." }, { status: 409 });
    }
  } else {
    const { data, error } = await adminClient.auth.admin.createUser({
      email: application.email,
      password,
      email_confirm: true,
      user_metadata: { full_name: application.full_name }
    });
    if (error || !data.user) {
      await adminClient.from("affiliate_program_activation_tokens").update({ used_at: null }).eq("id", activation.id);
      const message = error?.message.toLowerCase().includes("already") 
        ? "An account already exists with this email address. Please contact the programme team so we can securely link your existing account."
        : "We could not create your sign-in account. Please try again or contact the programme team.";
      return NextResponse.json({ error: message }, { status: 409 });
    }
    userId = data.user.id;
    createdUser = true;
  }

  const { data: existingMember } = await adminClient.from("affiliate_program_members").select("id").eq("user_id", userId).maybeSingle();
  if (existingMember) {
    await adminClient.from("affiliate_program_activation_tokens").update({ used_at: null }).eq("id", activation.id);
    return NextResponse.json({ error: "An affiliate membership already exists for this account. Please contact the programme team." }, { status: 409 });
  }

  const affiliateCode = "ECF-" + randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
  const { data: createdMember, error: memberError } = await adminClient.from("affiliate_program_members").insert({
    user_id: userId,
    application_id: application.id,
    affiliate_code: affiliateCode,
    affiliate_model: application.requested_model,
    level: "beginner",
    status: "active",
    programme_start_date: new Date().toISOString().slice(0, 10),
    created_by: activation.issued_by
  }).select("id").single();
  if (memberError || !createdMember) {
    if (createdUser && userId) await adminClient.auth.admin.deleteUser(userId);
    await adminClient.from("affiliate_program_activation_tokens").update({ used_at: null }).eq("id", activation.id);
    return NextResponse.json({ error: "Your account could not be fully activated. The activation link has been restored; please try again or contact the programme team." }, { status: 500 });
  }

  if (application.referred_by_code) {
    const { data: referrer } = await adminClient.from("affiliate_program_members")
      .select("id").eq("affiliate_code", application.referred_by_code).eq("status", "active").maybeSingle();
    if (referrer && referrer.id !== createdMember.id) {
      const { data: priorReferral } = await adminClient.from("affiliate_program_recruitment_referrals")
        .select("id").eq("referred_application_id", application.id).maybeSingle();
      if (!priorReferral) {
        const { error: referralError } = await adminClient.from("affiliate_program_recruitment_referrals").insert({
          referrer_member_id: referrer.id,
          referred_application_id: application.id,
          referred_member_id: createdMember.id
        });
        if (referralError) {
          await adminClient.from("affiliate_program_members").delete().eq("user_id", userId);
          if (createdUser && userId) await adminClient.auth.admin.deleteUser(userId);
          await adminClient.from("affiliate_program_activation_tokens").update({ used_at: null }).eq("id", activation.id);
          return NextResponse.json({ error: "Your membership could not be fully recorded. Please try again or contact the programme team." }, { status: 500 });
        }
      }
    }
  }

  const { error: linkError } = await adminClient.from("affiliate_program_applications").update({
    user_id: userId,
    updated_at: new Date().toISOString()
  }).eq("id", application.id);
  if (linkError) {
    await adminClient.from("affiliate_program_recruitment_referrals").delete().eq("referred_member_id", createdMember.id);
    await adminClient.from("affiliate_program_members").delete().eq("user_id", userId);
    if (createdUser) await adminClient.auth.admin.deleteUser(userId);
    await adminClient.from("affiliate_program_activation_tokens").update({ used_at: null }).eq("id", activation.id);
    return NextResponse.json({ error: "Your membership could not be linked to the application. Please try again." }, { status: 500 });
  }

  await adminClient.from("affiliate_program_audit_log").insert([
    { actor_user_id: activation.issued_by, entity_type: "affiliate_member", entity_id: createdMember.id, action: "activated_after_manual_contact_verification", after_data: { application_id: application.id, affiliate_code: affiliateCode, verification_at: application.contact_verified_at } },
    { actor_user_id: activation.issued_by, entity_type: "affiliate_application", entity_id: application.id, action: "activation_link_completed", after_data: { user_id: userId, affiliate_code: affiliateCode } }
  ]);

  return NextResponse.json({ success: true, affiliateCode });
}
