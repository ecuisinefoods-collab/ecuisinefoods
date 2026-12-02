"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowUpRight, ChevronRight, CircleHelp, LayoutDashboard, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { adminSections, getRoleLabel, getVisibleAdminTools, type AdminSection } from "@/lib/admin-section-config";

export default function AdminSectionLanding() {
  const params = useParams<{ slug: string }>();
  const slug = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const section = useMemo<AdminSection | undefined>(() => adminSections.find(item => item.slug === slug), [slug]);
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState("");

  useEffect(() => {
    let active = true;
    const loadAccess = async () => {
      if (!supabase) {
        if (active) { setAccessError("The admin database connection is not available."); setLoading(false); }
        return;
      }
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        if (active) { setAccessError("Sign in with an approved admin account to view this workspace."); setLoading(false); }
        return;
      }
      const { data: profile, error: profileError } = await supabase.from("admin_profiles")
        .select("role,is_active").eq("user_id", authData.user.id).maybeSingle();
      if (!active) return;
      if (profileError || !profile?.is_active || !profile.role) setAccessError("Your account does not have active access to this workspace.");
      else setRole(profile.role);
      setLoading(false);
    };
    void loadAccess();
    return () => { active = false; };
  }, []);

  if (!section) return <main className="min-h-[70vh] bg-[#f7f8f5] px-4 py-10 sm:px-6"><div className="mx-auto max-w-2xl rounded-2xl border border-[#e5e9e1] bg-white p-6 text-center shadow-sm">
    <h1 className="text-xl font-bold text-[#203d2d]">Workspace not found</h1><p className="mt-2 text-sm text-[#708072]">This section may have moved or the address may be incorrect.</p>
    <Link href="/admin" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#174c35] px-4 py-2.5 text-sm font-semibold text-white">Return to overview</Link>
  </div></main>;

  if (loading) return <main className="min-h-[70vh] bg-[#f7f8f5] px-4 py-8 sm:px-6"><div className="mx-auto max-w-7xl animate-pulse">
    <div className="h-4 w-40 rounded bg-[#e7ece4]"/><div className="mt-6 h-44 rounded-3xl bg-[#e5ebe2]"/>
    <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({length:6}).map((_,index)=><div key={index} className="h-44 rounded-2xl bg-white shadow-sm"/>)}</div>
  </div></main>;

  if (accessError || !role) return <main className="grid min-h-[70vh] place-items-center bg-[#f7f8f5] px-4 py-10"><section className="w-full max-w-lg rounded-2xl border border-[#e5e9e1] bg-white p-6 text-center shadow-sm">
    <ShieldCheck className="mx-auto h-9 w-9 text-[#5b8065]"/><h1 className="mt-3 text-xl font-bold text-[#203d2d]">Workspace access unavailable</h1>
    <p className="mt-2 text-sm leading-6 text-[#708072]">{accessError || "Your account could not be verified."}</p>
    <Link href="/admin" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#174c35] px-4 py-2.5 text-sm font-semibold text-white">Return to admin overview</Link>
  </section></main>;

  const groups = getVisibleAdminTools(section, role);
  const toolCount = groups.reduce((total, group) => total + group.tools.length, 0);
  const accentClasses: Record<AdminSection["accent"],{icon:string;chip:string;glow:string}> = {
    green:{icon:"bg-[#e7f1e8] text-[#24583a]",chip:"border-[#d5e4d5] bg-[#f1f7ef] text-[#376346]",glow:"bg-[#8fb99a]/15"},
    sage:{icon:"bg-[#eaf1e7] text-[#426346]",chip:"border-[#d9e5d4] bg-[#f3f7f0] text-[#526e50]",glow:"bg-[#a8c39c]/15"},
    purple:{icon:"bg-[#eee9f7] text-[#70529c]",chip:"border-[#e1d8ef] bg-[#f6f2fb] text-[#70529c]",glow:"bg-[#b7a0db]/15"},
    gold:{icon:"bg-[#f7f0dd] text-[#8a6b25]",chip:"border-[#eadfbd] bg-[#fbf7eb] text-[#806326]",glow:"bg-[#d7bf78]/15"},
    blue:{icon:"bg-[#e8eff6] text-[#426b8d]",chip:"border-[#d9e4ee] bg-[#f2f6fa] text-[#496f8d]",glow:"bg-[#9ebbd1]/15"},
    slate:{icon:"bg-[#e9edf0] text-[#536475]",chip:"border-[#d9e0e5] bg-[#f3f6f8] text-[#536475]",glow:"bg-[#aab8c5]/15"},
  };
  const accent = accentClasses[section.accent];
  const featuredTool = groups[0]?.tools[0];

  return <main className="min-h-screen bg-[#f7f8f5] px-4 py-5 sm:px-6 sm:py-7 lg:px-9 lg:py-9"><div className="mx-auto w-full max-w-[1440px]">
    <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-xs font-medium text-[#839084]">
      <Link href="/admin" className="inline-flex items-center gap-1.5 transition hover:text-[#24583a]"><LayoutDashboard size={14}/> Overview</Link>
      <ChevronRight size={13}/><span className="text-[#344c39]">{section.label}</span>
    </nav>
    <section className="relative isolate overflow-hidden rounded-[24px] border border-[#254f3b] bg-gradient-to-br from-[#173f2e] via-[#123827] to-[#0d2b20] px-5 py-6 text-white shadow-[0_14px_36px_rgba(19,57,39,.12)] sm:rounded-[28px] sm:px-8 sm:py-8 lg:px-10 lg:py-9">
      <div aria-hidden="true" className={`pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full ${accent.glow} blur-2xl sm:h-80 sm:w-80`}/>
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-1/3 h-52 w-52 rounded-full bg-white/[0.035] blur-2xl"/>
      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.18em] text-[#d7e7d8]"><span className="h-1.5 w-1.5 rounded-full bg-[#d8c17d]"/> Business workspace</div>
          <h1 className="mt-4 text-[27px] font-semibold leading-tight tracking-[-.035em] text-white sm:text-4xl lg:text-[42px]">{section.label}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#d0dfd2] sm:text-[15px] sm:leading-7">{section.description}</p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center rounded-full border px-3 py-1.5 text-[11px] font-semibold ${accent.chip}`}>{toolCount} available {toolCount===1?"tool":"tools"}</span>
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] font-medium text-[#d4e0d4]">{groups.length} work areas</span>
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] font-medium text-[#d4e0d4]">{getRoleLabel(role)} access</span>
          </div>
        </div>
        <div className="relative flex shrink-0 items-center gap-3 sm:pb-1">
          <div className={`grid h-16 w-16 place-items-center rounded-2xl border border-white/15 bg-white/[0.07] text-white shadow-inner sm:h-20 sm:w-20 ${accent.icon}`}><section.icon size={34} strokeWidth={1.7}/></div>
          {featuredTool && <Link href={featuredTool.href} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#f1d681] px-4 py-3 text-xs font-bold text-[#26442f] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#f7e3a0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Open {featuredTool.label}<ArrowUpRight size={15}/></Link>}
        </div>
      </div>
    </section>
    <section className="mt-8 sm:mt-10">
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-[10px] font-bold uppercase tracking-[.17em] text-[#8b988b]">Navigate your workspace</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#243d2d] sm:text-2xl">Explore {section.label}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#788678]">Choose a workspace tool below. Each opens its own focused page.</p></div>
        <span className="text-xs font-semibold text-[#7b887a]">{toolCount} tools available to your role</span>
      </div>
      <div className="space-y-8">{groups.map(group => <section key={group.title} aria-label={group.title}>
        <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div><h3 className="text-sm font-bold tracking-tight text-[#334b38] sm:text-base">{group.title}</h3><p className="mt-1 text-xs leading-5 text-[#849083]">{group.description}</p></div>
          <span className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#9aa397]">{group.tools.length} {group.tools.length===1?"tool":"tools"}</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{group.tools.map(tool => <Link key={tool.href} href={tool.href}
          className="group flex min-h-[174px] min-w-0 flex-col rounded-2xl border border-[#e4e9e1] bg-white p-4 shadow-[0_5px_18px_rgba(27,53,34,.035)] transition duration-200 hover:-translate-y-1 hover:border-[#bfd1bd] hover:shadow-[0_14px_30px_rgba(27,53,34,.085)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#497955] sm:p-5">
          <div className="flex items-start justify-between gap-3"><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${accent.icon}`}><tool.icon size={19} strokeWidth={1.8}/></span>
            <span className="grid h-8 w-8 place-items-center rounded-full border border-[#edf0eb] text-[#9aa69a] transition group-hover:border-[#d6e4d3] group-hover:bg-[#f2f7f0] group-hover:text-[#386346]"><ArrowUpRight size={15}/></span></div>
          <div className="mt-4 flex-1"><h4 className="text-[14px] font-bold tracking-tight text-[#263e2e] sm:text-[15px]">{tool.label}</h4><p className="mt-1.5 text-xs leading-5 text-[#788579]">{tool.description}</p></div>
          <div className="mt-4 flex items-center gap-2 border-t border-[#f0f2ed] pt-3 text-[11px] font-bold text-[#47734f]">Open tool <ArrowUpRight size={13} className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5"/></div>
        </Link>)}</div>
      </section>)}</div>
    </section>
    <footer className="mt-9 flex flex-col gap-3 rounded-2xl border border-[#e5e9e1] bg-[#fffefa] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#edf3eb] text-[#47734f]"><CircleHelp size={17}/></span>
        <div><p className="text-xs font-bold text-[#3b5140]">Need a different workspace?</p><p className="mt-1 text-xs leading-5 text-[#879286]">Use the main navigation to move between business areas.</p></div></div>
      <Link href="/admin" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#dfe6dc] bg-white px-4 py-2 text-xs font-bold text-[#45634a] transition hover:border-[#afc6ad] hover:bg-[#f8faf6]">Back to overview <LayoutDashboard size={14}/></Link>
    </footer>
  </div></main>;
}
