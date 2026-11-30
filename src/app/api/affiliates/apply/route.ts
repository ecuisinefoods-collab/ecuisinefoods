import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const PAGE_SIZE = 1000;

async function findAuthUserByEmail(adminClient: ReturnType<typeof createClient>, email: string) {
  for (let page = 1; page <= 1000; page += 1) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: PAGE_SIZE });
    if (error) throw error;
    const match = data.users.find((user) => (user.email || "").trim().toLowerCase() === email);
    if (match) return match;
    if (data.users.length < PAGE_SIZE) return null;
  }
  throw new Error("User lookup exceeded the safe pagination limit.");
}

export async function POST(request: NextRequest) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) {
      return NextResponse.json({ error: "Applications are temporarily unavailable. Please try again later." }, { status: 503 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Please check your application details and try again." }, { status: 400 });
    }

    // Quietly discard automated submissions caught by the form's honeypot.
    if (String(body.website || "").trim()) return NextResponse.json({ success: true });

    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const location = String(body.location || "").trim();
    const responsibilitiesVersion = String(body.responsibilitiesVersion || "").trim();
    const acceptedAt = String(body.responsibilitiesAcceptedAt || "");
    const referral = String(body.referredByCode || "").trim().toUpperCase();
    const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    if (fullName.length < 2 || fullName.length > 160 || !emailIsValid || email.length > 254 || phone.length < 5 || phone.length > 40 || location.length > 160) {
      return NextResponse.json({ error: "Please enter a valid name, email address and phone number." }, { status: 400 });
    }
    if (body.responsibilitiesAccepted !== true || !responsibilitiesVersion || !Number.isFinite(Date.parse(acceptedAt))) {
      return NextResponse.json({ error: "Please read and accept the Affiliate Responsibilities before submitting." }, { status: 400 });
    }

    const adminClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const existingUser = await findAuthUserByEmail(adminClient, email);

    if (existingUser) {
      const [{ data: member, error: memberError }, { data: legacyProfile, error: legacyError }] = await Promise.all([
        adminClient.from("affiliate_program_members").select("id").eq("user_id", existingUser.id).limit(1),
        adminClient.from("partner_profiles").select("id").eq("user_id", existingUser.id).is("deleted_at", null).limit(1)
      ]);
      if (memberError || legacyError) {
        return NextResponse.json({ error: "We could not verify your account right now. Please try again shortly." }, { status: 503 });
      }
      if ((member && member.length > 0) || (legacyProfile && legacyProfile.length > 0)) {
        return NextResponse.json({
          code: "AFFILIATE_ACCOUNT_EXISTS",
          error: "You already have an account. Please sign in instead.",
          signInUrl: "/affiliate"
        }, { status: 409 });
      }
    }

    const referredByCode = referral && /^[A-Z0-9-]{4,24}$/.test(referral) ? referral : null;
    const { error: insertError } = await adminClient.from("affiliate_program_applications").insert({
      referred_by_code: referredByCode,
      full_name: fullName,
      email,
      phone,
      location: location || null,
      requested_model: "both",
      responsibilities_accepted: true,
      responsibilities_version: responsibilitiesVersion,
      responsibilities_accepted_at: new Date(acceptedAt).toISOString()
    });

    if (insertError) {
      return NextResponse.json({ error: "We could not submit your application. Please check your details and try again. If the problem continues, contact ecuisinefoods@gmail.com." }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "We could not verify your account or submit your application. Please try again shortly." }, { status: 500 });
  }
}
