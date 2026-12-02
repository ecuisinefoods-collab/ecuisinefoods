import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const authorization = request.headers.get("authorization") || "";
    const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!accessToken) {
      return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !publishableKey) {
      return NextResponse.json({ error: "Server authentication is not configured. Please contact the site administrator." }, { status: 503 });
    }

    const requestClient = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } }
    });
    // Approval reads and writes use the same signed-in owner session as the
    // applications page. This avoids false "record not found" responses when
    // the service-role key is missing, stale, or configured for another project.
    // The service-role client is optional and used only for supplementary audit logging.
    const adminClient = serviceKey ? createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    }) : null;

    const { data: authData, error: authError } = await requestClient.auth.getUser(accessToken);
    if (authError || !authData.user) {
      return NextResponse.json({ error: "Your administrator session has expired. Please sign in again." }, { status: 401 });
    }

    const { data: profile, error: profileError } = await requestClient
      .from("admin_profiles")
      .select("role,is_active")
      .eq("user_id", authData.user.id)
      .maybeSingle();

    if (profileError) {
      return NextResponse.json({ error: "We could not verify your administrator profile. Please sign out and sign back in." }, { status: 503 });
    }
    if (!profile?.is_active || profile.role !== "owner") {
      return NextResponse.json({ error: "Only the active account owner can approve affiliate applications." }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const applicationId = String(body.applicationId || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(applicationId)) {
      return NextResponse.json({ error: "Select a valid application." }, { status: 400 });
    }

    const { data: application, error: applicationError } = await requestClient
      .from("affiliate_program_applications")
      .select("id,full_name,email,status,is_duplicate,responsibilities_accepted,responsibilities_version,responsibilities_accepted_at")
      .eq("id", applicationId)
      .maybeSingle();

    if (applicationError) {
      return NextResponse.json({ error: "We could not retrieve this application. Refresh the applications page and try again." }, { status: 503 });
    }
    if (!application) {
      return NextResponse.json({ error: "This application record no longer exists. Refresh the applications list and select it again." }, { status: 404 });
    }
    if (application.is_duplicate) {
      return NextResponse.json({ error: "This submission is flagged as a duplicate and cannot be approved." }, { status: 409 });
    }
    if (!application.responsibilities_accepted || !application.responsibilities_version || !application.responsibilities_accepted_at) {
      return NextResponse.json({ error: "The applicant must accept the current Affiliate Responsibilities & Commitment before approval." }, { status: 409 });
    }
    if (["rejected", "withdrawn"].includes(application.status)) {
      return NextResponse.json({ error: "This application is closed and cannot be approved." }, { status: 409 });
    }

    if (application.status === "approved") {
      return NextResponse.json({
        success: true,
        applicationId,
        status: "approved",
        reviewedAt: new Date().toISOString(),
        alreadyApproved: true
      });
    }

    const reviewedAt = new Date().toISOString();
    const { data: updated, error: updateError } = await requestClient
      .from("affiliate_program_applications")
      .update({
        status: "approved",
        reviewed_by: authData.user.id,
        reviewed_at: reviewedAt,
        updated_at: reviewedAt,
        contact_verified_at: reviewedAt,
        contact_verified_by: authData.user.id,
        contact_verification_method: "admin_approval",
        contact_verification_note: "Approved by the programme owner. Password setup is completed by the applicant from the affiliate dashboard; no activation link is issued."
      })
      .eq("id", applicationId)
      .eq("is_duplicate", false)
      .select("id,status,reviewed_at")
      .maybeSingle();

    if (updateError) {
      return NextResponse.json({ error: "The application could not be approved. Please refresh and try again." }, { status: 500 });
    }
    if (!updated) {
      return NextResponse.json({ error: "The application record was not updated. Refresh the applications list and try again." }, { status: 409 });
    }

    // Audit logging is supplementary: an audit-write issue must not undo a
    // valid approval or force the applicant through a separate activation link.
    if (adminClient) {
      await adminClient.from("affiliate_program_audit_log").insert({
        actor_user_id: authData.user.id,
        entity_type: "affiliate_application",
        entity_id: applicationId,
        action: "application_approved_dashboard_password_setup",
        after_data: {
          applicant_email: application.email,
          approval_method: "admin_dashboard",
          approved_at: reviewedAt,
          activation_link_issued: false
        }
      });
    }

    return NextResponse.json({
      success: true,
      applicationId,
      status: "approved",
      reviewedAt: updated.reviewed_at || reviewedAt,
      passwordSetupLocation: "/affiliate"
    });
  } catch {
    return NextResponse.json({ error: "We could not process this approval. Please try again." }, { status: 500 });
  }
}
