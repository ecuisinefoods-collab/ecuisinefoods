import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resetTables = [
  "orders",
  "order_items",
  "affiliate_commissions",
  "affiliate_program_order_attributions",
  "affiliate_program_referral_clicks",
  "affiliate_program_customer_attributions",
  "affiliate_program_recruitment_referrals",
  "affiliate_program_participation_log",
  "affiliate_program_monthly_targets",
  "affiliate_program_manager_scorecards",
  "affiliate_program_leader_rewards",
  "affiliate_program_sales",
  "affiliate_program_sale_items",
  "affiliate_program_earnings",
  "affiliate_program_stock_transfers",
  "affiliate_program_stock_transfer_items",
  "manual_sales",
  "manual_sale_items",
  "manual_sale_payments",
  "manual_sale_returns",
  "manual_sale_return_items",
  "financial_transactions",
  "finance_transfers",
  "inventory_movements",
  "supplier_purchases",
  "supplier_purchase_items",
  "supplier_payments",
  "production_batches",
  "production_batch_materials",
  "raw_material_movements",
  "site_visit_events",
] as const;

async function getOwnerClients(request: NextRequest) {
  const authorization = request.headers.get("authorization") || "";
  const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!accessToken) {
    return { response: NextResponse.json({ error: "Please sign in again." }, { status: 401 }) };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !publishableKey || !serviceKey) {
    return { response: NextResponse.json({ error: "Server-side data management is not configured. Please contact the system administrator." }, { status: 503 }) };
  }

  const requestClient = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  const adminClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await requestClient.auth.getUser(accessToken);
  if (authError || !authData.user) {
    return { response: NextResponse.json({ error: "Your administrator session has expired. Please sign in again." }, { status: 401 }) };
  }

  const { data: profile, error: profileError } = await requestClient
    .from("admin_profiles")
    .select("role,is_active")
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (profileError) {
    return { response: NextResponse.json({ error: "We could not verify your Founder permissions. Sign out, sign in again and retry." }, { status: 503 }) };
  }
  if (!profile?.is_active || profile.role !== "owner") {
    return { response: NextResponse.json({ error: "Only the active Founder account can use Data Management and destructive controls." }, { status: 403 }) };
  }

  return { adminClient, requestClient, user: authData.user };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await getOwnerClients(request);
    if ("response" in auth) return auth.response;
    const { adminClient } = auth;
    const backupId = request.nextUrl.searchParams.get("backupId");

    if (backupId) {
      const { data, error } = await adminClient
        .from("admin_data_reset_archives")
        .select("id,created_at,reason,row_counts,archive")
        .eq("id", backupId)
        .maybeSingle();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      if (!data) return NextResponse.json({ error: "The requested reset archive was not found." }, { status: 404 });
      return NextResponse.json(data);
    }

    const [ordersResult, salesResult, commissionResult, paymentResult, returnResult] = await Promise.all([
      adminClient.from("orders")
        .select("id,order_number,customer_name,status,payment_status,stock_committed,coupon_id,total,created_at")
        .order("created_at", { ascending: false }).limit(100),
      adminClient.from("manual_sales")
        .select("id,sale_number,customer_name,status,total_amount,sale_date,created_at")
        .order("created_at", { ascending: false }).limit(100),
      adminClient.from("affiliate_commissions").select("order_id"),
      adminClient.from("manual_sale_payments").select("sale_id"),
      adminClient.from("manual_sale_returns").select("sale_id"),
    ]);

    const firstError = ordersResult.error || salesResult.error || commissionResult.error || paymentResult.error || returnResult.error;
    if (firstError) return NextResponse.json({ error: firstError.message }, { status: 500 });

    const orderIds = (ordersResult.data || []).map(row => row.id);
    const orderItemResult = orderIds.length
      ? await adminClient.from("order_items").select("id,order_id").in("order_id", orderIds)
      : { data: [], error: null };
    if (orderItemResult.error) return NextResponse.json({ error: orderItemResult.error.message }, { status: 500 });
    const orderItemIds = (orderItemResult.data || []).map(row => row.id);
    const reviewResult = orderItemIds.length
      ? await adminClient.from("customer_reviews").select("order_item_id").in("order_item_id", orderItemIds)
      : { data: [], error: null };
    if (reviewResult.error) return NextResponse.json({ error: reviewResult.error.message }, { status: 500 });

    const commissionOrderIds = new Set((commissionResult.data || []).map(row => row.order_id));
    const reviewedItemIds = new Set((reviewResult.data || []).map(row => row.order_item_id));
    const reviewedOrderIds = new Set((orderItemResult.data || [])
      .filter(row => reviewedItemIds.has(row.id)).map(row => row.order_id));
    const paidOrReturnSaleIds = new Set([
      ...(paymentResult.data || []).map(row => row.sale_id),
      ...(returnResult.data || []).map(row => row.sale_id),
    ]);

    const countResults = await Promise.all(resetTables.map(async table => {
      const { count, error } = await adminClient.from(table).select("*", { count: "exact", head: true });
      if (error) throw new Error(`Could not count ${table}: ${error.message}`);
      return [table, count || 0] as const;
    }));

    const [variantsResult, materialsResult, accountsResult] = await Promise.all([
      adminClient.from("product_variants").select("stock_quantity"),
      adminClient.from("raw_materials").select("quantity_on_hand"),
      adminClient.from("finance_accounts").select("opening_balance"),
    ]);
    const auxiliaryError = variantsResult.error || materialsResult.error || accountsResult.error;
    if (auxiliaryError) return NextResponse.json({ error: auxiliaryError.message }, { status: 500 });

    const orders = (ordersResult.data || []).map(row => ({
      ...row,
      hasAffiliateCommission: commissionOrderIds.has(row.id),
      hasCustomerReview: reviewedOrderIds.has(row.id),
    }));
    const manualSales = (salesResult.data || []).map(row => ({
      ...row,
      hasRelatedActivity: paidOrReturnSaleIds.has(row.id),
    }));

    return NextResponse.json({
      orders,
      manualSales,
      counts: Object.fromEntries(countResults),
      stock: {
        productVariants: (variantsResult.data || []).reduce((sum, row) => sum + Number(row.stock_quantity || 0), 0),
        rawMaterials: (materialsResult.data || []).reduce((sum, row) => sum + Number(row.quantity_on_hand || 0), 0),
        financeOpeningBalances: (accountsResult.data || []).reduce((sum, row) => sum + Number(row.opening_balance || 0), 0),
      },
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load Data Management." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await getOwnerClients(request);
    if ("response" in auth) return auth.response;
    const { requestClient, user } = auth;
    const body = await request.json() as {
      action?: string;
      recordType?: string;
      recordId?: string;
      reason?: string;
      confirmation?: string;
    };

    const reason = String(body.reason || "").trim();
    if (reason.length < 5) {
      return NextResponse.json({ error: "Enter a reason of at least five characters." }, { status: 400 });
    }

    if (body.action === "delete_record") {
      const recordType = String(body.recordType || "");
      const recordId = String(body.recordId || "");
      if (!["order", "manual_sale"].includes(recordType) || !/^[0-9a-f-]{36}$/i.test(recordId)) {
        return NextResponse.json({ error: "Select a valid record to delete." }, { status: 400 });
      }

      const { data, error } = await requestClient.rpc("admin_delete_business_record", {
        p_actor_user_id: user.id,
        p_record_type: recordType,
        p_record_id: recordId,
        p_reason: reason,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 409 });
      return NextResponse.json(data);
    }

    if (body.action === "reset_operational_data") {
      if (body.confirmation !== "RESET OPERATIONAL DATA") {
        return NextResponse.json({ error: "The confirmation phrase does not match." }, { status: 400 });
      }
      const { data, error } = await requestClient.rpc("admin_reset_operational_data", {
        p_actor_user_id: user.id,
        p_reason: reason,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 409 });
      return NextResponse.json(data);
    }

    return NextResponse.json({ error: "Unsupported Data Management action." }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The Data Management action could not be completed." }, { status: 500 });
  }
}
