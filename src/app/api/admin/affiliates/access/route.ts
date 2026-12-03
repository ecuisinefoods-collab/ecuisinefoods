import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

function makeReference() {
  return "ECF-" + randomBytes(5).toString("hex").toUpperCase();
}
function makeAccessCode() {
  return randomBytes(12).toString("hex").toUpperCase().match(/.{1,4}/g)!.join("-");
}

export async function POST(request: NextRequest) {
  const authorization = request.headers.get("authorization") || "";
  const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!accessToken) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !publishableKey || !serviceKey) return NextResponse.json({ error: "Applicant access management is not configured." }, { status: 503 });

  const requestClient = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + accessToken } }
  });
  const { data: authData, error: authError } = await requestClient.auth.getUser(accessToken);
  if (authError || !authData.user) return NextResponse.json({ error: "Your administrator session has expired. Please sign in again." }, { status: 401 });

  const { data: profile, error: profileError } = await requestClient.from("admin_profiles")
    .select("role,is_active").eq("user_id", authData.user.id).maybeSingle();
  if (profileError) return NextResponse.json({ error: "We could not verify your administrator profile." }, { status: 503 });
  if (!profile?.is_active || profile.role !== "owner") return NextResponse.json({ error: "Only the active account owner can issue applicant access details." }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  const applicationId = String(body.applicationId || "").trim();
  const rotate = body.rotate === true;
  if (!/^[0-9a-f-]{36}$/i.test(applicationId)) return NextResponse.json({ error: "Select a valid application." }, { status: 400 });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: application, error: lookupError } = await admin.from("affiliate_program_applications")
    .select("id,application_reference,application_access_code_hash,is_duplicate,status")
    .eq("id", applicationId).maybeSingle();
  if (lookupError || !application) return NextResponse.json({ error: "This application could not be found. Refresh and try again." }, { status: 404 });
  if (application.is_duplicate) return NextResponse.json({ error: "Duplicate applications cannot receive applicant access details." }, { status: 409 });
  if (application.application_access_code_hash && !rotate) {
    return NextResponse.json({ error: "Access details have already been issued. Regenerate them only if the applicant has lost their private code." }, { status: 409 });
  }

  const reference = application.application_reference || makeReference();
  const accessCode = makeAccessCode();
  const accessCodeHash = createHash("sha256").update(accessCode.replace(/-/g, "")).digest("hex");
  const issuedAt = new Date().toISOString();

  const { error: updateError } = await admin.from("affiliate_program_applications").update({
    application_reference: reference,
    application_access_code_hash: accessCodeHash,
    application_access_issued_at: issuedAt,
    updated_at: issuedAt
  }).eq("id", applicationId);
  if (updateError) return NextResponse.json({ error: "We could not save the applicant access details. Please try again." }, { status: 500 });

  await admin.from("affiliate_program_audit_log").insert({
    actor_user_id: authData.user.id,
    entity_type: "affiliate_application",
    entity_id: applicationId,
    action: rotate ? "applicant_dashboard_access_code_regenerated" : "applicant_dashboard_access_code_issued",
    after_data: { application_reference: reference, issued_at: issuedAt, access_method: "dashboard_reference_and_private_code" }
  });

  return NextResponse.json({ success: true, reference, accessCode, issuedAt });
}
