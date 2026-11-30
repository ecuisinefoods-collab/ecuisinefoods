import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const authorization = request.headers.get("authorization") || "";
    const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!accessToken) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !publishableKey || !serviceKey) return NextResponse.json({ error: "Server authentication is not configured. Please contact the site administrator." }, { status: 503 });

    // Bind the caller's JWT to this request-scoped client. This makes the
    // permission lookup run under the same authenticated identity and RLS
    // context that the admin dashboard uses, instead of depending on the
    // server-side service key to read the administrator's profile.
    const requestClient = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } }
    });
    const adminClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await requestClient.auth.getUser(accessToken);
    if (authError || !authData.user) return NextResponse.json({ error: "Your administrator session has expired. Please sign in again." }, { status: 401 });

    // This is the same owner-profile check used by /admin/affiliates, now
    // evaluated with the caller's verified Supabase session.
    const { data: profile, error: profileError } = await requestClient
      .from("admin_profiles")
      .select("role,is_active")
      .eq("user_id", authData.user.id)
      .maybeSingle();
    if (profileError) {
      return NextResponse.json({ error: "We could not verify your administrator profile with this session. Please sign out, sign back in, and retry." }, { status: 503 });
    }
    if (!profile) {
      const signedInAs = authData.user.email ? " (" + authData.user.email + ")" : "";
      return NextResponse.json({ error: "The signed-in account" + signedInAs + " does not have an admin profile. Please sign out and sign in with ecuisinefoods@gmail.com." }, { status: 403 });
    }
    if (!profile.is_active) {
      return NextResponse.json({ error: "This admin account is inactive. Contact the account owner to restore access." }, { status: 403 });
    }
    if (profile.role !== "owner") {
      return NextResponse.json({ error: "This account has the " + profile.role + " role. Only the active owner can approve affiliate applicants." }, { status: 403 });
    }

    const body = await request.json();
    const applicationId = String(body.applicationId || "");
    if (!/^[0-9a-f-]{36}$/i.test(applicationId)) return NextResponse.json({ error: "Select a valid application." }, { status: 400 });

    const { data: application, error: applicationError } = await adminClient
      .from("affiliate_program_applications")
      .select("id,full_name,email,status,responsibilities_accepted,responsibilities_version,responsibilities_accepted_at")
      .eq("id", applicationId).maybeSingle();
    if (applicationError || !application) return NextResponse.json({ error: "The application could not be found." }, { status: 404 });
    if (!application.responsibilities_accepted || !application.responsibilities_version || !application.responsibilities_accepted_at) {
      return NextResponse.json({ error: "The applicant must first accept the Affiliate Responsibilities & Commitment." }, { status: 409 });
    }
    if (["rejected", "withdrawn"].includes(application.status)) return NextResponse.json({ error: "This application is closed and cannot be activated." }, { status: 409 });

    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

    const { error: updateError } = await adminClient.from("affiliate_program_applications").update({
      status: "approved",
      reviewed_by: authData.user.id,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      contact_verified_at: new Date().toISOString(),
      contact_verified_by: authData.user.id,
      contact_verification_method: "admin_approval",
      contact_verification_note: "Approved directly by the programme owner; no phone or WhatsApp verification required."
    }).eq("id", applicationId);
    if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });

    await adminClient.from("affiliate_program_activation_tokens").update({ used_at: new Date().toISOString() }).eq("application_id", applicationId).is("used_at", null);
    const { error: tokenError } = await adminClient.from("affiliate_program_activation_tokens").insert({
      application_id: applicationId,
      token_hash: tokenHash,
      issued_by: authData.user.id,
      expires_at: expiresAt
    });
    if (tokenError) return NextResponse.json({ error: "Application approval was recorded, but the activation link could not be generated. Please try again." }, { status: 500 });

    await adminClient.from("affiliate_program_audit_log").insert({
      actor_user_id: authData.user.id,
      entity_type: "affiliate_application",
      entity_id: applicationId,
      action: "application_approved_and_activation_link_issued",
      after_data: { approval_method: "admin_approval", approved_at: new Date().toISOString(), activation_expires_at: expiresAt }
    });

    const origin = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;
    return NextResponse.json({
      activationUrl: origin.replace(/\/$/, "") + "/affiliates/activate?token=" + encodeURIComponent(rawToken),
      expiresAt,
      applicantName: application.full_name
    });
  } catch {
    return NextResponse.json({ error: "We could not process this approval. Please try again." }, { status: 500 });
  }
}
