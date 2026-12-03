import { createHash, timingSafeEqual } from "node:crypto";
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
function maskEmail(value: string) {
  const [name, domain] = value.split("@");
  if (!name || !domain) return "Email on application";
  return (name.length <= 2 ? name[0] || "*" : name.slice(0, 2)) + "•••@" + domain;
}

export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return NextResponse.json({ error: "Application status is temporarily unavailable. Please try again later." }, { status: 503 });

  const body = await request.json().catch(() => ({}));
  const reference = normaliseReference(body.reference);
  const code = normaliseCode(body.accessCode);
  if (!/^ECF-[A-F0-9]{10}$/.test(reference) || !/^[A-F0-9]{24}$/.test(code)) {
    return NextResponse.json({ error: "Enter a valid application reference and access code." }, { status: 400 });
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: application, error: lookupError } = await admin
    .from("affiliate_program_applications")
    .select("id,application_reference,application_access_code_hash,full_name,email,status,created_at,is_duplicate")
    .eq("application_reference", reference)
    .maybeSingle();

  if (lookupError) return NextResponse.json({ error: "Application status could not be checked. Please try again." }, { status: 503 });

  const valid = !!application && !application.is_duplicate &&
    matchesHash(code, application.application_access_code_hash);

  const { data: allowed, error: limitError } = await admin.rpc("record_affiliate_application_access_attempt", {
    p_reference_hash: hash(reference),
    p_succeeded: valid
  });
  if (limitError) return NextResponse.json({ error: "Application status could not be checked. Please try again." }, { status: 503 });
  if (allowed !== true) {
    return NextResponse.json({ error: "Too many unsuccessful attempts. Please wait 15 minutes before trying again." }, { status: 429 });
  }
  if (!valid || !application) {
    return NextResponse.json({ error: "The application reference or private access code is incorrect." }, { status: 404 });
  }

  let memberQuery = admin.from("affiliate_program_members")
    .select("affiliate_code,status")
    .eq("application_id", application.id)
    .maybeSingle();
  let { data: member } = await memberQuery;
  if (!member && application.id) {
    const { data: linked } = await admin.from("affiliate_program_applications").select("user_id").eq("id", application.id).maybeSingle();
    if (linked?.user_id) {
      const { data: existingMember } = await admin.from("affiliate_program_members")
        .select("affiliate_code,status").eq("user_id", linked.user_id).maybeSingle();
      member = existingMember;
    }
  }

  return NextResponse.json({
    success: true,
    application: {
      reference: application.application_reference,
      fullName: application.full_name,
      emailMasked: maskEmail(application.email),
      status: application.status,
      submittedAt: application.created_at,
      membershipStatus: member?.status || null,
      affiliateCode: member?.affiliate_code || null
    }
  });
}
