import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

function normaliseReference(value: unknown) {
  return String(value || "").trim().toUpperCase().replace(/\s+/g, "");
}
function normaliseCode(value: unknown) {
  return String(value || "").toUpperCase().replace(/[^A-F0-9]/g, "");
}
function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
function matchesHash(candidate: string, stored: string | null | undefined) {
  if (!stored || !/^[a-f0-9]{64}$/i.test(stored)) return false;
  const left = Buffer.from(hash(candidate), "hex");
  const right = Buffer.from(stored, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}
function makeAffiliateCode() {
  return "ECF-" + randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
}

export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !publishableKey || !serviceKey) {
    return NextResponse.json({ error: "Account setup is temporarily unavailable. Please contact the programme team." }, { status: 503 });
  }

  const body = await request.json().catch(() => ({}));
  const reference = normaliseReference(body.reference);
  const code = normaliseCode(body.accessCode);
  const password = String(body.password || "");
  if (!/^ECF-[A-F0-9]{10}$/.test(reference) || !/^[A-F0-9]{24}$/.test(code)) {
    return NextResponse.json({ error: "Enter a valid application reference and private access code." }, { status: 400 });
  }
  if (password.length < 10 || password.length > 128) {
    return NextResponse.json({ error: "Choose a password between 10 and 128 characters." }, { status: 400 });
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: application, error: lookupError } = await admin
    .from("affiliate_program_applications")
    .select("id,user_id,full_name,email,requested_model,referred_by_code,status,is_duplicate,application_access_code_hash,responsibilities_accepted,responsibilities_version,responsibilities_accepted_at")
    .eq("application_reference", reference)
    .maybeSingle();

  if (lookupError) return NextResponse.json({ error: "We could not retrieve this application. Please try again." }, { status: 503 });

  const valid = !!application && !application.is_duplicate &&
    matchesHash(code, application.application_access_code_hash);
  const { data: allowed, error: limitError } = await admin.rpc("record_affiliate_application_access_attempt", {
    p_reference_hash: hash(reference),
    p_succeeded: valid
  });
  if (limitError) return NextResponse.json({ error: "Account setup is temporarily unavailable. Please try again." }, { status: 503 });
  if (allowed !== true) {
    return NextResponse.json({ error: "Too many unsuccessful attempts. Please wait 15 minutes before trying again." }, { status: 429 });
  }
  if (!valid || !application) {
    return NextResponse.json({ error: "The application reference or private access code is incorrect." }, { status: 404 });
  }
  if (application.status !== "approved") {
    return NextResponse.json({ error: "Password setup becomes available after the programme team approves your application." }, { status: 409 });
  }
  if (application.responsibilities_accepted !== true || !application.responsibilities_version || !application.responsibilities_accepted_at) {
    return NextResponse.json({ error: "The current Affiliate Responsibilities & Commitment must be accepted before activation." }, { status: 409 });
  }

  let userId: string | null = null;
  let createdUser = false;
  let alreadyActive = false;

  const { data: applicationMember, error: memberLookupError } = await admin
    .from("affiliate_program_members")
    .select("id,user_id,affiliate_code,status")
    .eq("application_id", application.id)
    .maybeSingle();
  if (memberLookupError) return NextResponse.json({ error: "We could not check this affiliate account. Please try again." }, { status: 503 });

  if (applicationMember) {
    const existingMemberUserId = applicationMember.user_id;
    if (!existingMemberUserId) {
      return NextResponse.json({ error: "This affiliate membership has no linked sign-in account. Please contact programme support." }, { status: 409 });
    }
    userId = existingMemberUserId;
    alreadyActive = true;
    const { error: updateError } = await admin.auth.admin.updateUserById(existingMemberUserId, {
      password,
      email_confirm: true
    });
    if (updateError) return NextResponse.json({ error: "We could not update the password for this affiliate account. Please contact programme support." }, { status: 409 });
  } else if (application.user_id) {
    const linkedApplicationUserId = application.user_id;
    userId = linkedApplicationUserId;
    const { data: staffProfile } = await admin.from("admin_profiles").select("user_id").eq("user_id", linkedApplicationUserId).maybeSingle();
    if (staffProfile) return NextResponse.json({ error: "This application is linked to a protected administrator account. Please contact programme support." }, { status: 409 });
    const { data: otherMember } = await admin.from("affiliate_program_members").select("id").eq("user_id", linkedApplicationUserId).maybeSingle();
    if (otherMember) return NextResponse.json({ error: "This account is already linked to another affiliate membership. Please contact programme support." }, { status: 409 });
    const { error: updateError } = await admin.auth.admin.updateUserById(linkedApplicationUserId, {
      password,
      email_confirm: true
    });
    if (updateError) return NextResponse.json({ error: "We could not prepare the existing account for password sign-in. Please contact programme support." }, { status: 409 });
  } else {
    const { data: existingUsers, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (listError) return NextResponse.json({ error: "We could not prepare your sign-in account. Please try again." }, { status: 503 });
    const existingUser = existingUsers.users.find(user => (user.email || "").trim().toLowerCase() === application.email.trim().toLowerCase());

    if (existingUser) {
      const { data: staffProfile } = await admin.from("admin_profiles").select("user_id").eq("user_id", existingUser.id).maybeSingle();
      const { data: otherMember } = await admin.from("affiliate_program_members").select("id").eq("user_id", existingUser.id).maybeSingle();
      if (staffProfile || otherMember) {
        return NextResponse.json({ error: "This email is already connected to another protected account. Please contact programme support." }, { status: 409 });
      }
      const existingAuthUserId = existingUser.id;
      userId = existingAuthUserId;
      const { error: updateError } = await admin.auth.admin.updateUserById(existingAuthUserId, {
        password,
        email_confirm: true
      });
      if (updateError) return NextResponse.json({ error: "We could not prepare the existing sign-in account. Please contact programme support." }, { status: 409 });
    } else {
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email: application.email,
        password,
        email_confirm: true,
        user_metadata: { full_name: application.full_name, affiliate_application_id: application.id, account_type: "affiliate" }
      });
      if (createError || !created.user) {
        return NextResponse.json({ error: "We could not create your sign-in account. Please try again or contact programme support." }, { status: 409 });
      }
      userId = created.user.id;
      createdUser = true;
    }
  }

  if (!userId) return NextResponse.json({ error: "Your sign-in account could not be identified. Please contact programme support." }, { status: 500 });

  let affiliateCode = applicationMember?.affiliate_code || "";
  let memberId = applicationMember?.id || "";

  if (!applicationMember) {
    let codeAttempts = 0;
    while (codeAttempts < 5) {
      affiliateCode = makeAffiliateCode();
      const { data: existingCode } = await admin.from("affiliate_program_members").select("id").eq("affiliate_code", affiliateCode).maybeSingle();
      if (!existingCode) break;
      codeAttempts++;
    }
    if (!affiliateCode || codeAttempts >= 5) {
      if (createdUser) await admin.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: "We could not generate your affiliate account code. Please try again." }, { status: 500 });
    }

    const { data: member, error: createMemberError } = await admin
      .from("affiliate_program_members")
      .insert({
        user_id: userId,
        application_id: application.id,
        affiliate_code: affiliateCode,
        affiliate_model: application.requested_model,
        level: "beginner",
        status: "active",
        programme_start_date: new Date().toISOString().slice(0, 10),
        created_by: application.user_id || userId
      })
      .select("id")
      .single();
    if (createMemberError || !member) {
      if (createdUser) await admin.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: "Your affiliate membership could not be created. Please try again or contact programme support." }, { status: 500 });
    }
    memberId = member.id;

    const referralCode = String(application.referred_by_code || "").trim().toUpperCase();
    if (referralCode) {
      const { data: referrer } = await admin.from("affiliate_program_members")
        .select("id").eq("affiliate_code", referralCode).eq("status", "active").maybeSingle();
      if (referrer && referrer.id !== memberId) {
        const { data: priorReferral } = await admin.from("affiliate_program_recruitment_referrals")
          .select("id").eq("referred_application_id", application.id).maybeSingle();
        if (!priorReferral) {
          await admin.from("affiliate_program_recruitment_referrals").insert({
            referrer_member_id: referrer.id,
            referred_application_id: application.id,
            referred_member_id: memberId
          });
        }
      }
    }
  }

  const { error: linkError } = await admin.from("affiliate_program_applications").update({
    user_id: userId,
    updated_at: new Date().toISOString()
  }).eq("id", application.id);
  if (linkError) {
    if (!applicationMember) await admin.from("affiliate_program_members").delete().eq("id", memberId);
    if (createdUser) await admin.auth.admin.deleteUser(userId);
    return NextResponse.json({ error: "Your affiliate membership could not be linked to the application. Please try again." }, { status: 500 });
  }

  await admin.from("affiliate_program_audit_log").insert({
    actor_user_id: userId,
    entity_type: "affiliate_member",
    entity_id: memberId,
    action: alreadyActive ? "affiliate_password_set_from_dashboard_access_code" : "affiliate_activated_from_dashboard_access_code",
    after_data: {
      application_id: application.id,
      affiliate_code: affiliateCode,
      activation_method: "application_reference_and_private_access_code",
      email_verification_email_sent: false
    }
  });

  const authClient = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: signedIn, error: signInError } = await authClient.auth.signInWithPassword({
    email: application.email,
    password
  });

  if (signInError || !signedIn.session) {
    return NextResponse.json({
      success: true,
      activated: true,
      affiliateCode,
      message: "Your account is ready. Sign in with your application email and the password you just created."
    });
  }

  return NextResponse.json({
    success: true,
    activated: true,
    affiliateCode,
    session: {
      access_token: signedIn.session.access_token,
      refresh_token: signedIn.session.refresh_token
    }
  });
}
