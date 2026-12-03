import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

function makeReference() {
  return "ECF-" + randomBytes(5).toString("hex").toUpperCase();
}

function makeAccessCode() {
  const raw = randomBytes(12).toString("hex").toUpperCase();
  return raw.match(/.{1,4}/g)!.join("-");
}

export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: "Applications are temporarily unavailable. Please try again later." }, { status: 503 });
  }

  const body = await request.json().catch(() => ({}));
  const fullName = String(body.fullName || "").trim().replace(/\s+/g, " ");
  const email = String(body.email || "").trim().toLowerCase();
  const phone = String(body.phone || "").trim();
  const location = String(body.location || "").trim();
  const referralCode = String(body.referralCode || "").trim().toUpperCase();
  const website = String(body.website || "").trim();

  // Quietly accept the hidden honeypot without storing spam.
  if (website) return NextResponse.json({ success: true, trapped: true });

  if (fullName.length < 2 || fullName.length > 160) return NextResponse.json({ error: "Enter your full name." }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  if (phone.length < 3 || phone.length > 40) return NextResponse.json({ error: "Enter a valid phone or WhatsApp number." }, { status: 400 });
  if (location.length > 160) return NextResponse.json({ error: "Your location is too long." }, { status: 400 });
  if (referralCode && !/^[A-Z0-9-]{4,24}$/.test(referralCode)) return NextResponse.json({ error: "The referral code is not valid." }, { status: 400 });
  if (body.responsibilitiesAccepted !== true) return NextResponse.json({ error: "Please accept the Affiliate Guidelines before submitting." }, { status: 400 });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const forwardedIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientIp = forwardedIp || request.headers.get("x-real-ip")?.trim() || "unknown-client";
  const ipHash = createHash("sha256").update(clientIp).digest("hex");
  const { data: submissionAllowed, error: submissionLimitError } = await admin.rpc(
    "check_affiliate_application_submission_limit",
    { p_ip_hash: ipHash }
  );
  if (submissionLimitError) return NextResponse.json({ error: "The application service is temporarily unavailable. Please try again." }, { status: 503 });
  if (submissionAllowed !== true) return NextResponse.json({ error: "Too many applications have been submitted from this connection. Please try again in one hour." }, { status: 429 });

  const { data: existing, error: existingError } = await admin
    .from("affiliate_program_applications")
    .select("id")
    .ilike("email", email)
    .eq("is_duplicate", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingError) return NextResponse.json({ error: "We could not validate this application. Please try again." }, { status: 503 });
  if (existing) {
    await admin.from("affiliate_program_duplicate_application_attempts").insert({
      full_name: fullName,
      email,
      phone,
      location: location || null,
      duplicate_of: existing.id
    });
    return NextResponse.json({ error: "This email address has already been used for an affiliate application.", duplicate: true }, { status: 409 });
  }

  const applicationReference = makeReference();
  const accessCode = makeAccessCode();
  const accessCodeHash = createHash("sha256").update(accessCode.replace(/-/g, "")).digest("hex");

  const { data: application, error: insertError } = await admin
    .from("affiliate_program_applications")
    .insert({
      status: "under_review",
      full_name: fullName,
      email,
      phone,
      location: location || null,
      requested_model: "both",
      referred_by_code: referralCode || null,
      responsibilities_accepted: true,
      responsibilities_version: "2026-11-v6",
      responsibilities_accepted_at: new Date().toISOString(),
      application_reference: applicationReference,
      application_access_code_hash: accessCodeHash,
      application_access_issued_at: new Date().toISOString()
    })
    .select("id")
    .single();

  if (insertError || !application) {
    if (insertError?.code === "23505") {
      const { data: duplicate } = await admin.from("affiliate_program_applications")
        .select("id").ilike("email", email).eq("is_duplicate", false).limit(1).maybeSingle();
      if (duplicate?.id) {
        await admin.from("affiliate_program_duplicate_application_attempts").insert({
          full_name: fullName, email, phone, location: location || null, duplicate_of: duplicate.id
        });
      }
      return NextResponse.json({ error: "This email address has already been used for an affiliate application.", duplicate: true }, { status: 409 });
    }
    return NextResponse.json({ error: "We could not submit your application. Please check your details and try again." }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    applicationReference,
    accessCode,
    applicationId: application.id
  });
}
