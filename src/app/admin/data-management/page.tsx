"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle, Archive, ArrowLeft, CheckCircle2, Database, Download,
  FileWarning, RefreshCw, ShieldCheck, Trash2
} from "lucide-react";
import { supabase } from "@/lib/supabase";

type OrderRecord = {
  id: string;
  order_number: number;
  customer_name: string;
  status: string;
  payment_status: string;
  stock_committed: boolean;
  total: number;
  created_at: string;
  hasAffiliateCommission: boolean;
  hasCustomerReview: boolean;
};
type ManualSaleRecord = {
  id: string;
  sale_number: number;
  customer_name: string;
  status: string;
  total_amount: number;
  sale_date: string;
  created_at: string;
  hasRelatedActivity: boolean;
};
type DataSnapshot = {
  orders: OrderRecord[];
  manualSales: ManualSaleRecord[];
  counts: Record<string, number>;
  stock: { productVariants: number; rawMaterials: number; financeOpeningBalances: number };
};
type Group = { label: string; tables: string[]; description: string };

const resetGroups: Group[] = [
  { label: "Customer website orders", tables: ["orders", "order_items", "affiliate_commissions"], description: "Website orders, their item lines and order-linked commissions." },
  { label: "Offline and manual sales", tables: ["manual_sales", "manual_sale_items", "manual_sale_payments", "manual_sale_returns", "manual_sale_return_items"], description: "Manual sales, payment entries and return records." },
  { label: "Affiliate sales activity", tables: ["affiliate_program_sales", "affiliate_program_sale_items", "affiliate_program_earnings", "affiliate_program_order_attributions", "affiliate_program_customer_attributions", "affiliate_program_referral_clicks", "affiliate_program_recruitment_referrals"], description: "Affiliate sales, earnings, referral attribution and recruitment activity." },
  { label: "Affiliate performance tracking", tables: ["affiliate_program_participation_log", "affiliate_program_monthly_targets", "affiliate_program_manager_scorecards", "affiliate_program_leader_rewards"], description: "Member participation history, monthly performance targets, manager scorecards and leader rewards." },
  { label: "Affiliate stock transfers", tables: ["affiliate_program_stock_transfers", "affiliate_program_stock_transfer_items"], description: "Historical stock transfers to affiliates and stockists." },
  { label: "Finance records", tables: ["financial_transactions", "finance_transfers"], description: "Income, expenses, posted entries and account transfers." },
  { label: "Procurement and production", tables: ["supplier_purchases", "supplier_purchase_items", "supplier_payments", "production_batches", "production_batch_materials", "raw_material_movements"], description: "Supplier purchases, supplier payments, production batches and raw-material movements." },
  { label: "Inventory and website analytics", tables: ["inventory_movements", "site_visit_events"], description: "Stock movement history and recorded website visits." },
];

const money = (value: number) => "₦" + Number(value || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 });
const number = (value: number) => Number(value || 0).toLocaleString("en-NG");

export default function DataManagementPage() {
  const [snapshot, setSnapshot] = useState<DataSnapshot | null>(null);
  const [tab, setTab] = useState<"orders" | "sales">("orders");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetReason, setResetReason] = useState("");
  const [resetPhrase, setResetPhrase] = useState("");
  const [lastBackupId, setLastBackupId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const requestHeaders = useCallback(async () => {
    if (!supabase) throw new Error("Database connection is not configured.");
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error("Please sign in to the Founder account again.");
    return { Authorization: "Bearer " + session.access_token };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const headers = await requestHeaders();
      const response = await fetch("/api/admin/data-management", { headers, cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not load business records.");
      setSnapshot(payload as DataSnapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Data Management.");
    } finally {
      setLoading(false);
    }
  }, [requestHeaders]);

  useEffect(() => { void load(); }, [load]);

  const orderRows = useMemo(() => snapshot?.orders || [], [snapshot]);
  const saleRows = useMemo(() => snapshot?.manualSales || [], [snapshot]);
  const resetTotal = useMemo(() => resetGroups.reduce(
    (sum, group) => sum + group.tables.reduce((subtotal, table) => subtotal + Number(snapshot?.counts?.[table] || 0), 0),
    0
  ), [snapshot]);

  async function deleteRecord(type: "order" | "manual_sale", record: OrderRecord | ManualSaleRecord) {
    const label = type === "order"
      ? "customer order #" + (record as OrderRecord).order_number
      : "offline sale #" + (record as ManualSaleRecord).sale_number;
    const reason = window.prompt("Why are you deleting " + label + "? This reason will be saved in the audit log.");
    if (reason === null) return;
    if (reason.trim().length < 5) {
      setError("Please provide a clear reason of at least five characters.");
      return;
    }
    if (!window.confirm("Permanently delete " + label + "? This cannot be undone from the register.")) return;

    setBusyId(record.id);
    setError("");
    setNotice("");
    try {
      const headers = await requestHeaders();
      const response = await fetch("/api/admin/data-management", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_record", recordType: type, recordId: record.id, reason: reason.trim() }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "The record could not be deleted.");
      setNotice(label + " was deleted. The action and reason were written to the audit log.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The delete action failed.");
    } finally {
      setBusyId("");
    }
  }

  async function resetOperationalData() {
    if (resetPhrase !== "RESET OPERATIONAL DATA") {
      setError("Type the exact confirmation phrase to continue.");
      return;
    }
    if (resetReason.trim().length < 5) {
      setError("Enter a reset reason of at least five characters.");
      return;
    }
    const confirmed = window.confirm(
      "FINAL CONFIRMATION: This will clear recorded orders, sales, affiliate sales activity, finance entries, procurement, production, stock movements and website visits. Finished-goods stock, raw-material quantities and finance opening balances will also be set to zero. A database archive will be saved first. Continue?"
    );
    if (!confirmed) return;

    setResetBusy(true);
    setError("");
    setNotice("");
    try {
      const headers = await requestHeaders();
      const response = await fetch("/api/admin/data-management", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset_operational_data",
          reason: resetReason.trim(),
          confirmation: resetPhrase,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "The operational reset could not be completed.");
      setLastBackupId(String(payload.backup_id || ""));
      setNotice("Operational data has been reset. The pre-reset archive was saved successfully.");
      setResetPhrase("");
      setResetReason("");
      setResetOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The operational reset failed.");
    } finally {
      setResetBusy(false);
    }
  }

  async function downloadBackup(backupId: string) {
    try {
      const headers = await requestHeaders();
      const response = await fetch("/api/admin/data-management?backupId=" + encodeURIComponent(backupId), { headers, cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not retrieve the archive.");
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "ecuisinefoods-operational-backup-" + backupId + ".json";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download the backup archive.");
    }
  }

  const deleteOrderAllowed = (order: OrderRecord) =>
    !["Completed", "Out for delivery"].includes(order.status) &&
    !["paid", "refunded"].includes(order.payment_status) &&
    !(order.status === "Cancelled" && order.stock_committed) &&
    !order.hasAffiliateCommission &&
    !order.hasCustomerReview;

  const deleteSaleAllowed = (sale: ManualSaleRecord) =>
    ["draft", "pending_approval"].includes(sale.status) && !sale.hasRelatedActivity;

  return (
    <main className="admin-glass-shell min-h-screen px-4 py-6 text-[#24382b] sm:px-8 sm:py-8">
      <div className="mx-auto max-w-6xl">
        <Link href="/admin/sections/people-system" className="inline-flex items-center gap-2 text-sm font-semibold text-[#42694b]">
          <ArrowLeft size={16} /> People &amp; System
        </Link>

        <header className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#8a9787]">Founder controls</p>
            <h1 className="mt-1 text-3xl font-semibold text-[#1e3b29]">Data Management</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#657765]">
              Correct accidental entries and manage a controlled reset of operational records. Every destructive action is restricted to the active Founder account and recorded.
            </p>
          </div>
          <button onClick={() => void load()} disabled={loading || resetBusy} className="inline-flex items-center gap-2 rounded-xl border border-[#dce7dc] bg-white px-4 py-3 text-xs font-bold text-[#2e5f43] shadow-sm disabled:opacity-50">
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Refresh data
          </button>
        </header>

        {error && <p role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><AlertTriangle size={17} className="mt-0.5 shrink-0" />{error}</p>}
        {notice && <p role="status" className="mt-5 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><CheckCircle2 size={17} className="mt-0.5 shrink-0" />{notice}</p>}

        {lastBackupId && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d8e6d8] bg-white p-4">
            <div className="flex min-w-0 items-start gap-3">
              <Archive size={19} className="mt-0.5 shrink-0 text-[#36734c]" />
              <div className="min-w-0"><p className="text-sm font-bold text-[#24432f]">Pre-reset archive saved</p><p className="mt-1 break-all text-[11px] text-[#6b7e6c]">Archive reference: {lastBackupId}</p></div>
            </div>
            <button onClick={() => void downloadBackup(lastBackupId)} className="inline-flex items-center gap-2 rounded-xl bg-[#245b42] px-4 py-2.5 text-xs font-bold text-white"><Download size={14} /> Download archive</button>
          </div>
        )}

        <section className="mt-6 rounded-2xl border border-[#e1e9df] bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="flex items-center gap-2 text-base font-bold text-[#24432f]"><Trash2 size={17} /> Individual record deletion</h2><p className="mt-1 text-xs leading-relaxed text-[#718071]">Use this for accidental entries. The system checks linked activity before allowing deletion.</p></div>
            <span className="rounded-full bg-[#edf5ed] px-3 py-1.5 text-[10px] font-bold text-[#326b47]">Founder only</span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 border-b border-[#e8eee7] pb-3">
            <button onClick={() => setTab("orders")} className={tab === "orders" ? "rounded-xl bg-[#245b42] px-4 py-2.5 text-xs font-bold text-white" : "rounded-xl border border-[#dfe8de] bg-white px-4 py-2.5 text-xs font-semibold text-[#526b56]"}>Customer orders ({orderRows.length})</button>
            <button onClick={() => setTab("sales")} className={tab === "sales" ? "rounded-xl bg-[#245b42] px-4 py-2.5 text-xs font-bold text-white" : "rounded-xl border border-[#dfe8de] bg-white px-4 py-2.5 text-xs font-semibold text-[#526b56]"}>Offline sales ({saleRows.length})</button>
          </div>

          {loading ? <p className="py-8 text-sm text-[#718071]">Loading records…</p> : tab === "orders" ? (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="text-[10px] uppercase tracking-wide text-[#718071]"><tr><th className="py-3 pr-4">Order</th><th className="py-3 pr-4">Customer</th><th className="py-3 pr-4">Date</th><th className="py-3 pr-4">Status / payment</th><th className="py-3 pr-4 text-right">Total</th><th className="py-3 text-right">Action</th></tr></thead>
                <tbody className="divide-y divide-[#edf1ec]">
                  {orderRows.map(order => {
                    const allowed = deleteOrderAllowed(order);
                    return <tr key={order.id}>
                      <td className="py-3 pr-4 font-bold text-[#243b2b]">#{order.order_number}</td>
                      <td className="py-3 pr-4"><span className="font-semibold text-[#314c37]">{order.customer_name}</span><span className="mt-1 block text-[10px] text-[#7a897b]">{order.hasCustomerReview ? "Customer review linked" : order.stock_committed ? "Stock will be restored first" : "No stock committed"}</span></td>
                      <td className="py-3 pr-4 text-[#697a6c]">{new Date(order.created_at).toLocaleDateString("en-NG")}</td>
                      <td className="py-3 pr-4"><span className="font-semibold text-[#364f3b]">{order.status}</span><span className="mt-1 block text-[10px] capitalize text-[#7a897b]">{order.payment_status.replaceAll("_", " ")}</span></td>
                      <td className="py-3 pr-4 text-right font-semibold text-[#243b2b]">{money(order.total)}</td>
                      <td className="py-3 text-right">{allowed ? <button disabled={busyId === order.id} onClick={() => void deleteRecord("order", order)} className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[10px] font-bold text-red-700 disabled:opacity-50"><Trash2 size={13} />{busyId === order.id ? "Deleting…" : "Delete"}</button> : <span className="inline-block max-w-[160px] text-[10px] text-[#8a9389]">Protected: completed, paid, reviewed or linked commission activity</span>}</td>
                    </tr>;
                  })}
                </tbody>
              </table>
              {!orderRows.length && <p className="py-8 text-center text-sm text-[#7b897b]">No customer orders are currently recorded.</p>}
            </div>
          ) : (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="text-[10px] uppercase tracking-wide text-[#718071]"><tr><th className="py-3 pr-4">Sale</th><th className="py-3 pr-4">Customer</th><th className="py-3 pr-4">Date</th><th className="py-3 pr-4">Status</th><th className="py-3 pr-4 text-right">Total</th><th className="py-3 text-right">Action</th></tr></thead>
                <tbody className="divide-y divide-[#edf1ec]">
                  {saleRows.map(sale => {
                    const allowed = deleteSaleAllowed(sale);
                    return <tr key={sale.id}>
                      <td className="py-3 pr-4 font-bold text-[#243b2b]">#{sale.sale_number}</td>
                      <td className="py-3 pr-4 font-semibold text-[#314c37]">{sale.customer_name}</td>
                      <td className="py-3 pr-4 text-[#697a6c]">{new Date(sale.sale_date + "T00:00:00").toLocaleDateString("en-NG")}</td>
                      <td className="py-3 pr-4 font-semibold text-[#364f3b]">{sale.status.replaceAll("_", " ")}</td>
                      <td className="py-3 pr-4 text-right font-semibold text-[#243b2b]">{money(sale.total_amount)}</td>
                      <td className="py-3 text-right">{allowed ? <button disabled={busyId === sale.id} onClick={() => void deleteRecord("manual_sale", sale)} className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[10px] font-bold text-red-700 disabled:opacity-50"><Trash2 size={13} />{busyId === sale.id ? "Deleting…" : "Delete"}</button> : <span className="inline-block max-w-[160px] text-[10px] text-[#8a9389]">Protected: approved, supplied, paid or returned sale</span>}</td>
                    </tr>;
                  })}
                </tbody>
              </table>
              {!saleRows.length && <p className="py-8 text-center text-sm text-[#7b897b]">No offline sales are currently recorded.</p>}
            </div>
          )}
          <p className="mt-3 text-[10px] leading-relaxed text-[#7b897b]">Only unfinished, unpaid records with no stock or related financial activity can be deleted individually. Completed orders and supplied sales remain protected to preserve stock and accounting history.</p>
        </section>

        <section className="mt-6 rounded-2xl border border-[#e5c9a0] bg-[#fffaf1] p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="flex items-center gap-2 text-base font-bold text-[#533b20]"><Database size={18} /> Reset operational data to zero</h2><p className="mt-1 max-w-3xl text-xs leading-relaxed text-[#7d6647]">For a deliberate fresh start, not for correcting one mistaken entry. A private database archive is created before anything is cleared.</p></div>
            <span className="rounded-full bg-[#f8e9d2] px-3 py-1.5 text-[10px] font-bold text-[#855717]">Destructive action</span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#efe1cf] bg-white/80 p-3"><p className="text-[10px] text-[#806d56]">Records in reset scope</p><p className="mt-1 text-xl font-bold text-[#4d3921]">{loading ? "…" : number(resetTotal)}</p></div>
            <div className="rounded-xl border border-[#efe1cf] bg-white/80 p-3"><p className="text-[10px] text-[#806d56]">Finished-goods stock</p><p className="mt-1 text-xl font-bold text-[#4d3921]">{loading ? "…" : number(snapshot?.stock.productVariants || 0)}</p></div>
            <div className="rounded-xl border border-[#efe1cf] bg-white/80 p-3"><p className="text-[10px] text-[#806d56]">Raw-material quantity</p><p className="mt-1 text-xl font-bold text-[#4d3921]">{loading ? "…" : number(snapshot?.stock.rawMaterials || 0)}</p></div>
            <div className="rounded-xl border border-[#efe1cf] bg-white/80 p-3"><p className="text-[10px] text-[#806d56]">Finance opening balances</p><p className="mt-1 text-xl font-bold text-[#4d3921]">{loading ? "…" : money(snapshot?.stock.financeOpeningBalances || 0)}</p></div>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {resetGroups.map(group => {
              const total = group.tables.reduce((sum, table) => sum + Number(snapshot?.counts?.[table] || 0), 0);
              return <div key={group.label} className="rounded-xl border border-[#f0e3d1] bg-white/75 p-3">
                <div className="flex items-center justify-between gap-2"><p className="text-xs font-bold text-[#4d3921]">{group.label}</p><span className="rounded-full bg-[#f8efe2] px-2 py-1 text-[10px] font-bold tabular-nums text-[#7b5c35]">{number(total)}</span></div>
                <p className="mt-1 text-[10px] leading-relaxed text-[#806d56]">{group.description}</p>
              </div>;
            })}
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#e7d0ae] bg-white/70 p-3 text-[11px] leading-relaxed text-[#725a3a]">
            <FileWarning size={16} className="mt-0.5 shrink-0" />
            <p>The reset keeps products, pack sizes and prices, categories, supplier and raw-material definitions, finance accounts, locations, admin/team accounts, affiliate member accounts and applications, programme settings, website content, system settings and audit logs. It does clear the operational records listed above and sets finished-goods stock, raw-material quantities and finance opening balances to zero. Order and sale numbering sequences are intentionally retained.</p>
          </div>

          {!resetOpen ? (
            <button onClick={() => { setResetOpen(true); setError(""); }} disabled={loading || resetBusy} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#8a4b23] px-4 py-3 text-xs font-bold text-white shadow-sm disabled:opacity-50"><AlertTriangle size={15} /> Review full reset</button>
          ) : (
            <div className="mt-4 rounded-2xl border border-[#dfc49e] bg-white p-4">
              <h3 className="text-sm font-bold text-[#51391e]">Confirm the operational reset</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#806d56]">The database will first save a private JSON archive of the affected records and stock balances. The reset will only proceed after you provide a reason and type the phrase exactly as shown.</p>
              <label className="mt-4 block text-[11px] font-bold text-[#5b462b]">Reason for reset</label>
              <textarea value={resetReason} onChange={event => setResetReason(event.target.value)} rows={2} maxLength={500} placeholder="For example: clearing test records before the official business launch." className="mt-1 w-full rounded-xl border border-[#e6d7c4] p-3 text-xs text-[#354737] outline-none focus:border-[#9a6b36]" />
              <label className="mt-3 block text-[11px] font-bold text-[#5b462b]">Type RESET OPERATIONAL DATA to continue</label>
              <input value={resetPhrase} onChange={event => setResetPhrase(event.target.value)} placeholder="RESET OPERATIONAL DATA" className="mt-1 w-full rounded-xl border border-[#e6d7c4] p-3 text-xs font-semibold tracking-wide text-[#354737] outline-none focus:border-[#9a6b36]" />
              <div className="mt-4 flex flex-wrap gap-2">
                <button onClick={() => void resetOperationalData()} disabled={resetBusy || resetPhrase !== "RESET OPERATIONAL DATA" || resetReason.trim().length < 5} className="inline-flex items-center gap-2 rounded-xl bg-[#8a4b23] px-4 py-3 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"><Database size={14} />{resetBusy ? "Creating archive and resetting…" : "Archive and reset data"}</button>
                <button onClick={() => { setResetOpen(false); setResetPhrase(""); setResetReason(""); }} disabled={resetBusy} className="rounded-xl border border-[#e6d7c4] px-4 py-3 text-xs font-bold text-[#6a5841] disabled:opacity-50">Cancel</button>
              </div>
            </div>
          )}
          <p className="mt-3 text-[10px] leading-relaxed text-[#806d56]">The archive is retained in the database and can be downloaded from this page. This version provides a backup export, but not a one-click restore; keep a downloaded copy before relying on a full reset.</p>
          {lastBackupId && <button onClick={() => void downloadBackup(lastBackupId)} className="mt-2 inline-flex items-center gap-2 text-xs font-bold text-[#75502a] underline"><Download size={13} /> Download the latest reset archive</button>}
        </section>

        <div className="mt-5 flex items-start gap-2 rounded-xl border border-[#dfe8de] bg-white/75 p-4 text-[11px] leading-relaxed text-[#637766]">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#3e7850]" />
          <p>For ordinary data-entry mistakes, delete only the unfinished record. For an order already in fulfilment or a sale already supplied, use the existing cancellation, return or finance correction workflow rather than erasing its history.</p>
        </div>
      </div>
    </main>
  );
}
