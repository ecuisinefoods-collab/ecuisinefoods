"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowUpRight, ChevronRight, LayoutDashboard, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { adminSections, getVisibleAdminTools, type AdminSection } from "@/lib/admin-section-config";

export default function AdminSectionLanding() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const section = useMemo<AdminSection | undefined>(
    () => adminSections.find(item => item.slug === slug),
    [slug]
  );
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState("");

  useEffect(() => {
    let active = true;

    const loadAccess = async () => {
      if (!supabase) {
        if (active) {
          setAccessError("The admin database connection is not available.");
          setLoading(false);
        }
        return;
      }

      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        if (active) {
          setAccessError("Sign in with an approved admin account to view this workspace.");
          setLoading(false);
        }
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("admin_profiles")
        .select("role,is_active")
        .eq("user_id", authData.user.id)
        .maybeSingle();

      if (!active) return;

      if (profileError || !profile?.is_active || !profile.role) {
        setAccessError("Your account does not have active access to this workspace.");
      } else {
        setRole(profile.role);
      }
      setLoading(false);
    };

    void loadAccess();
    return () => { active = false; };
  }, []);

  if (!section) {
    return (
      <main className="min-h-screen bg-[#f6f5ef] px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-xl rounded-2xl border border-[#e4e6dc] bg-[#fbfaf6] p-7 text-center">
          <h1 className="text-xl font-semibold text-[#263d30]">Workspace not found</h1>
          <p className="mt-2 text-sm leading-6 text-[#6f7b70]">The page may have moved or the address may be incorrect.</p>
          <Link href="/admin" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#315f43] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#244d35]">
            Return to admin overview
          </Link>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f6f5ef] px-4 py-7 sm:px-6">
        <div className="mx-auto max-w-6xl animate-pulse">
          <div className="h-3 w-32 rounded-full bg-[#e7e9df]" />
          <div className="mt-7 flex items-center gap-4">
            <div className="h-12 w-12 rounded-2xl bg-[#e4ebe1]" />
            <div className="flex-1">
              <div className="h-5 w-48 rounded bg-[#e7e9df]" />
              <div className="mt-2 h-3 w-72 max-w-full rounded bg-[#e7e9df]" />
            </div>
          </div>
          <div className="mt-9 h-3 w-28 rounded bg-[#e7e9df]" />
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-36 rounded-2xl border border-[#e7e5db] bg-[#fbfaf6]" />
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (accessError || !role) {
    return (
      <main className="grid min-h-[70vh] place-items-center bg-[#f6f5ef] px-4 py-10">
        <section className="w-full max-w-lg rounded-2xl border border-[#e4e6dc] bg-[#fbfaf6] p-7 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-[#4e7958]" />
          <h1 className="mt-3 text-xl font-semibold text-[#263d30]">Workspace access unavailable</h1>
          <p className="mt-2 text-sm leading-6 text-[#6f7b70]">{accessError || "Your account could not be verified."}</p>
          <Link href="/admin" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#315f43] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#244d35]">
            Return to admin overview
          </Link>
        </section>
      </main>
    );
  }

  const groups = getVisibleAdminTools(section, role);
  const toolCount = groups.reduce((total, group) => total + group.tools.length, 0);
  const groupCount = groups.length;

  return (
    <main className="admin-section-workspace min-h-screen bg-[#f6f5ef] px-4 pb-28 pt-5 text-[#263b30] sm:px-6 sm:pt-7 lg:px-9 lg:pb-12 lg:pt-8">
      <div className="mx-auto w-full max-w-6xl">
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs font-medium text-[#778276]">
          <Link href="/admin" className="inline-flex min-h-8 items-center gap-1.5 rounded-md transition hover:text-[#315f43] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#49764f]">
            <LayoutDashboard size={14} />
            Admin overview
          </Link>
          <ChevronRight size={13} className="text-[#a5ada1]" />
          <span aria-current="page" className="font-semibold text-[#344c3a]">{section.label}</span>
        </nav>

        <header className="border-b border-[#e4e4d9] pb-6 sm:pb-7">
          <div className="flex items-start gap-3.5 sm:gap-4">
            <span className="mt-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#dce6d8] bg-[#eaf0e6] text-[#3e6b49] sm:h-12 sm:w-12">
              <section.icon size={22} strokeWidth={1.8} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#758574]">Business workspace</p>
              <h1 className="mt-1 text-[25px] font-semibold leading-tight tracking-[-.035em] text-[#263d30] sm:text-3xl lg:text-[34px]">
                {section.label}
              </h1>
              <p className="mt-2 max-w-3xl text-[13px] leading-6 text-[#677569] sm:text-sm sm:leading-7">
                {section.description}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-[#788579]">
                <span>{toolCount} {toolCount === 1 ? "page" : "pages"} available</span>
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#b3b9aa]" />
                <span>{groupCount} {groupCount === 1 ? "work area" : "work areas"}</span>
              </div>
            </div>
          </div>
        </header>

        <section className="pt-7 sm:pt-8" aria-labelledby="workspace-pages-heading">
          <div className="mb-5 flex flex-col gap-1.5 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.17em] text-[#8a9487]">Workspace directory</p>
              <h2 id="workspace-pages-heading" className="mt-1 text-lg font-semibold tracking-tight text-[#2d4435] sm:text-xl">
                Pages and functions
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-[#788579] sm:text-[13px]">
                Select a page to manage that specific part of the business.
              </p>
            </div>
            <span className="hidden text-[11px] font-medium text-[#899287] sm:block">
              {toolCount} available {toolCount === 1 ? "page" : "pages"}
            </span>
          </div>

          <div className="space-y-7 sm:space-y-8">
            {groups.map((group, index) => (
              <section key={group.title} aria-labelledby={`workspace-group-${index}`}>
                <div className="mb-3 flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#e4e0d3] bg-[#f0eee5] text-[10px] font-bold tabular-nums text-[#7b806d]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h3 id={`workspace-group-${index}`} className="text-sm font-semibold tracking-tight text-[#334a39] sm:text-[15px]">
                        {group.title}
                      </h3>
                      <span className="text-[10px] font-medium text-[#92998e]">
                        {group.tools.length} {group.tools.length === 1 ? "page" : "pages"}
                      </span>
                    </div>
                    <p className="mt-1 max-w-3xl text-xs leading-5 text-[#7b867b] sm:text-[13px]">
                      {group.description}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {group.tools.map(tool => (
                    <Link
                      key={tool.href}
                      href={tool.href}
                      className="group flex min-h-[156px] min-w-0 flex-col rounded-2xl border border-[#e5e3d9] bg-[#fbfaf6] p-4 shadow-[0_2px_8px_rgba(42,58,43,.025)] transition duration-200 hover:-translate-y-0.5 hover:border-[#c9d7c5] hover:bg-[#fffefa] hover:shadow-[0_10px_24px_rgba(42,58,43,.06)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#527a58] sm:p-5"
                    >
                      <div className="flex items-start gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#e0e8dc] bg-[#edf2e9] text-[#416c4a]">
                          <tool.icon size={18} strokeWidth={1.8} />
                        </span>
                        <span className="min-w-0 flex-1 pt-0.5">
                          <span className="block text-[14px] font-semibold leading-5 text-[#2d4435] sm:text-[15px]">
                            {tool.label}
                          </span>
                          <span className="mt-1.5 block text-xs leading-5 text-[#748075]">
                            {tool.description}
                          </span>
                        </span>
                        <ArrowUpRight size={16} className="mt-1 shrink-0 text-[#9aa596] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#3f704b]" />
                      </div>
                      <div className="mt-auto pt-4">
                        <span className="inline-flex min-h-9 items-center gap-1.5 border-t border-[#ecebe3] pt-3 text-[11px] font-semibold text-[#47724e] transition group-hover:text-[#2e5e3b]">
                          {tool.action}
                          <ArrowUpRight size={12} />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </section>

        <footer className="mt-8 flex flex-col gap-3 border-t border-[#e4e4d9] pt-5 sm:mt-10 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-5 text-[#7e897e]">
            Choose a page above to open its records and management tools.
          </p>
          <Link
            href="/admin"
            className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl border border-[#d9dfd4] bg-[#fbfaf6] px-4 py-2 text-xs font-semibold text-[#45634a] transition hover:border-[#b9cbb4] hover:bg-[#f0f4ed] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#527a58] sm:self-auto"
          >
            <LayoutDashboard size={14} />
            Back to admin overview
          </Link>
        </footer>
      </div>
    </main>
  );
}
