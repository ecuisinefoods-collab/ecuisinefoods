"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, LoaderCircle, MapPin, Plus, RefreshCw, Search, Store, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Stockist = {
  id: string;
  stockist_code: string;
  business_name: string;
  contact_person: string | null;
  phone: string;
  email: string | null;
  state: string;
  city: string;
  address: string | null;
  notes: string | null;
  status: "active" | "inactive";
  created_at: string;
  updated_at: string;
};
type StockistForm = {
  business_name: string;
  contact_person: string;
  phone: string;
  email: string;
  state: string;
  city: string;
  address: string;
  notes: string;
  status: "active" | "inactive";
};

const states = [
  "Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta",
  "Ebonyi","Edo","Ekiti","Enugu","FCT","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi",
  "Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers",
  "Sokoto","Taraba","Yobe","Zamfara",
];
const emptyForm: StockistForm = {
  business_name: "", contact_person: "", phone: "", email: "",
  state: "", city: "", address: "", notes: "", status: "active",
};

export default function StockistsPage() {
  const [stockists, setStockists] = useState<Stockist[]>([]);
  const [form, setForm] = useState<StockistForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [role, setRole] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!supabase) {
      setError("The database connection is not configured.");
      setLoading(false);
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError("Please sign in through the admin dashboard.");
      setLoading(false);
      return;
    }
    const { data: admin, error: profileError } = await supabase
      .from("admin_profiles")
      .select("role,is_active")
      .eq("user_id", user.id)
      .maybeSingle();
    if (profileError || !admin?.is_active || !["owner", "store_manager"].includes(admin.role)) {
      setError("Only the owner and store manager can manage the stockist directory.");
      setLoading(false);
      return;
    }
    setCurrentUserId(user.id);
    setRole(admin.role);
    const { data, error: queryError } = await supabase
      .from("stockists")
      .select("id,stockist_code,business_name,contact_person,phone,email,state,city,address,notes,status,created_at,updated_at")
      .order("business_name", { ascending: true });
    if (queryError) setError(queryError.message);
    else setStockists((data || []) as Stockist[]);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return stockists;
    return stockists.filter(stockist =>
      [
        stockist.stockist_code, stockist.business_name, stockist.contact_person,
        stockist.phone, stockist.email, stockist.state, stockist.city,
      ].some(value => (value || "").toLowerCase().includes(query))
    );
  }, [search, stockists]);

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  function startEdit(stockist: Stockist) {
    setEditingId(stockist.id);
    setForm({
      business_name: stockist.business_name,
      contact_person: stockist.contact_person || "",
      phone: stockist.phone,
      email: stockist.email || "",
      state: stockist.state,
      city: stockist.city,
      address: stockist.address || "",
      notes: stockist.notes || "",
      status: stockist.status,
    });
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveStockist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !currentUserId) return;
    const payload = {
      business_name: form.business_name.trim(),
      contact_person: form.contact_person.trim() || null,
      phone: form.phone.trim(),
      email: form.email.trim() || null,
      state: form.state,
      city: form.city.trim(),
      address: form.address.trim() || null,
      notes: form.notes.trim() || null,
      status: form.status,
    };
    if (!payload.business_name || !payload.phone || !payload.state || !payload.city) {
      setError("Enter the stockist business name, phone number, state and city.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");

    const result = editingId
      ? await supabase.from("stockists").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", editingId)
      : await supabase.from("stockists").insert({ ...payload, created_by: currentUserId });

    if (result.error) {
      setError(result.error.message);
      setSaving(false);
      return;
    }
    resetForm();
    await load();
    setNotice(editingId ? "Stockist details have been updated." : "Stockist has been added to the directory.");
    setSaving(false);
  }

  async function changeStatus(stockist: Stockist) {
    if (!supabase) return;
    const nextStatus = stockist.status === "active" ? "inactive" : "active";
    setSaving(true);
    setError("");
    setNotice("");
    const { error: updateError } = await supabase
      .from("stockists")
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq("id", stockist.id);
    if (updateError) setError(updateError.message);
    else {
      await load();
      setNotice(stockist.business_name + " is now " + nextStatus + ".");
    }
    setSaving(false);
  }

  if (loading) {
    return <main className="grid min-h-screen place-items-center text-sm font-semibold text-[#42694b]"><LoaderCircle className="mr-2 animate-spin"/>Loading stockist directory…</main>;
  }

  return (
    <main className="admin-glass-shell min-h-screen px-4 py-6 text-[#25392b] sm:px-8 sm:py-8">
      <div className="mx-auto max-w-6xl">
        <Link href="/admin" className="inline-flex items-center gap-2 text-sm font-semibold text-[#42694b]"><ArrowLeft size={16}/>Admin dashboard</Link>
        <header className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#9b7835]">Distribution network</p>
            <h1 className="mt-1 text-3xl font-black text-[#1e3b29]">Stockists</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#758276]">Keep one reliable directory of the businesses and contacts that stock eCuisinefoods products.</p>
          </div>
          <button type="button" onClick={() => { setLoading(true); void load(); }} className="inline-flex min-h-10 items-center gap-2 rounded-xl border bg-white px-4 py-2.5 text-xs font-bold"><RefreshCw size={14}/>Refresh</button>
        </header>

        {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-xl border border-[#dce9dc] bg-[#edf4e9] p-3 text-sm text-[#315b43]">{notice}</p>}

        <section className="mt-5 rounded-2xl border border-white/80 bg-white/90 p-4 shadow-xl shadow-[#173d29]/[.04] sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf4e9] text-[#356344]"><Store size={19}/></span>
              <div>
                <h2 className="font-black">{editingId ? "Edit stockist" : "Add a stockist"}</h2>
                <p className="mt-1 text-[10px] text-[#879487]">A directory entry only; this does not create a stockist login.</p>
              </div>
            </div>
            {editingId && <button type="button" onClick={resetForm} className="text-xs font-bold text-[#6b7e6d] underline">Cancel edit</button>}
          </div>

          <form onSubmit={saveStockist} className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-xs font-bold text-[#405443] lg:col-span-2">Business / shop name *
              <input required maxLength={160} value={form.business_name} onChange={event => setForm(value => ({ ...value, business_name: event.target.value }))} placeholder="Enter the registered or trading name" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-2.5 text-sm"/>
            </label>
            <label className="text-xs font-bold text-[#405443]">Contact person
              <input maxLength={120} value={form.contact_person} onChange={event => setForm(value => ({ ...value, contact_person: event.target.value }))} placeholder="Name of contact" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-2.5 text-sm"/>
            </label>
            <label className="text-xs font-bold text-[#405443]">Phone number *
              <input required type="tel" inputMode="tel" maxLength={40} value={form.phone} onChange={event => setForm(value => ({ ...value, phone: event.target.value }))} placeholder="e.g. 080…" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-2.5 text-sm"/>
            </label>
            <label className="text-xs font-bold text-[#405443]">Email address
              <input type="email" maxLength={180} value={form.email} onChange={event => setForm(value => ({ ...value, email: event.target.value }))} placeholder="Optional" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-2.5 text-sm"/>
            </label>
            <label className="text-xs font-bold text-[#405443]">State *
              <select required value={form.state} onChange={event => setForm(value => ({ ...value, state: event.target.value }))} className="mt-1.5 min-h-11 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-2.5 text-sm">
                <option value="">Select state</option>{states.map(state => <option key={state} value={state}>{state}</option>)}
              </select>
            </label>
            <label className="text-xs font-bold text-[#405443]">City / town *
              <input required maxLength={100} value={form.city} onChange={event => setForm(value => ({ ...value, city: event.target.value }))} placeholder="Enter city or town" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-2.5 text-sm"/>
            </label>
            <label className="text-xs font-bold text-[#405443]">Street address / landmark
              <input maxLength={240} value={form.address} onChange={event => setForm(value => ({ ...value, address: event.target.value }))} placeholder="Optional address or landmark" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-2.5 text-sm"/>
            </label>
            {editingId && <label className="text-xs font-bold text-[#405443]">Directory status
              <select value={form.status} onChange={event => setForm(value => ({ ...value, status: event.target.value as "active" | "inactive" }))} className="mt-1.5 min-h-11 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-2.5 text-sm">
                <option value="active">Active</option><option value="inactive">Inactive</option>
              </select>
            </label>}
            <label className="text-xs font-bold text-[#405443] sm:col-span-2 lg:col-span-3">Internal notes
              <textarea rows={2} maxLength={1200} value={form.notes} onChange={event => setForm(value => ({ ...value, notes: event.target.value }))} placeholder="Optional notes for the eCuisinefoods team" className="mt-1.5 w-full rounded-xl border border-[#dce5d9] bg-[#fbfcfa] px-3 py-2.5 text-sm"/>
            </label>
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
              <button disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0b6849] px-5 py-3 text-xs font-extrabold text-white disabled:opacity-50">
                {saving ? <LoaderCircle size={14} className="animate-spin"/> : editingId ? <CheckCircle2 size={14}/> : <Plus size={14}/>}
                {saving ? "Saving…" : editingId ? "Save stockist details" : "Add stockist"}
              </button>
              {editingId && <button type="button" onClick={resetForm} className="min-h-11 rounded-xl border px-4 py-3 text-xs font-bold text-[#607465]">Cancel</button>}
            </div>
          </form>
        </section>

        <section className="mt-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h2 className="text-lg font-black text-[#24452f]">Stockist directory</h2><p className="mt-1 text-xs text-[#879487]">{stockists.length} records · Active stockists can be selected as stock sources.</p></div>
            <label className="flex min-h-10 w-full items-center gap-2 rounded-xl border border-[#dce5d9] bg-white px-3 sm:max-w-xs">
              <Search size={15} className="text-[#879487]"/>
              <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, city or phone" className="min-w-0 flex-1 bg-transparent py-2 text-xs outline-none"/>
            </label>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {shown.length ? shown.map(stockist => (
              <article key={stockist.id} className="rounded-2xl border border-white/90 bg-white/90 p-4 shadow-lg shadow-[#173d29]/[.035] sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[9px] font-black uppercase tracking-[.14em] text-[#9b7835]">{stockist.stockist_code}</p>
                    <h3 className="mt-1 break-words text-sm font-black text-[#24452f]">{stockist.business_name}</h3>
                    <p className="mt-1 flex items-center gap-1.5 text-[10px] text-[#879487]"><MapPin size={12}/>{stockist.city}, {stockist.state}</p>
                  </div>
                  <span className={"shrink-0 rounded-full px-2.5 py-1 text-[9px] font-black uppercase " + (stockist.status === "active" ? "bg-[#e8f3e5] text-[#3b7247]" : "bg-[#f2f3ef] text-[#849184]")}>{stockist.status}</span>
                </div>
                <div className="mt-4 space-y-1.5 border-t border-[#edf0e9] pt-3 text-[11px] text-[#627464]">
                  {stockist.contact_person && <p className="flex items-center gap-2"><UserRound size={13}/>{stockist.contact_person}</p>}
                  <p>{stockist.phone}{stockist.email ? " · " + stockist.email : ""}</p>
                  {stockist.address && <p>{stockist.address}</p>}
                </div>
                {stockist.notes && <p className="mt-3 text-[10px] leading-5 text-[#879487]">{stockist.notes}</p>}
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#edf0e9] pt-3">
                  <button type="button" onClick={() => startEdit(stockist)} className="min-h-9 rounded-lg border px-3 py-2 text-[10px] font-bold text-[#46654a]">Edit details</button>
                  <button type="button" disabled={saving} onClick={() => void changeStatus(stockist)} className="min-h-9 rounded-lg bg-[#f4f7f1] px-3 py-2 text-[10px] font-bold text-[#657666] disabled:opacity-50">{stockist.status === "active" ? "Deactivate" : "Reactivate"}</button>
                </div>
              </article>
            )) : <div className="rounded-2xl border border-dashed border-[#dce5d9] bg-white/70 p-8 text-center md:col-span-2">
              <Store size={27} className="mx-auto text-[#9bad9a]"/>
              <p className="mt-3 text-sm font-bold text-[#526b55]">{stockists.length ? "No matching stockists" : "No stockists have been added yet"}</p>
              <p className="mt-1 text-xs text-[#879487]">{stockists.length ? "Try another search term." : "Add your first stockist using the form above."}</p>
            </div>}
          </div>
        </section>
        <p className="mt-6 text-[10px] leading-5 text-[#93a092]">Deactivating a stockist keeps their directory and historical stock-transfer records. Inactive stockists cannot be selected for new transfers.</p>
      </div>
    </main>
  );
}
