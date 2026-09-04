"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch, getToken, clearSession } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const MemberContext = createContext(null);
export const useMember = () => useContext(MemberContext);

const NAV = [
  { href: "/dashboard", key: "dash.nav.profile", exact: true },
  { href: "/dashboard/id-card", key: "dash.nav.idCard" },
  { href: "/dashboard/donation", key: "dash.nav.donation" },
  { href: "/dashboard/sahyog", key: "dash.nav.viewSahyog" },
  { href: "/dashboard/kanyadan", key: "dash.nav.kanyadan" },
  { href: "/dashboard/vyawastha", key: "dash.nav.vyawastha" },
  { href: "/dashboard/password", key: "dash.nav.password" }
];

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t, lang, toggleLang } = useLanguage();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.push("/login");
      return;
    }
    apiFetch("/api/auth/me")
      .then((d) => (d.user ? setUser(d.user) : router.push("/login")))
      .catch(() => router.push("/login"))
      .finally(() => setLoading(false));
  }, [router]);

  useEffect(() => setOpen(false), [pathname]);

  function logout() {
    clearSession();
    router.push("/login");
  }

  if (loading || !user)
    return (
      <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-cream">
        <span
          className="round-full h-9 w-9 animate-spin border-[3px] border-navy/20 border-t-navy"
          aria-hidden
        />
        <p className="text-sm font-semibold text-navy/60">{t("dashboard.loading")}</p>
      </div>
    );

  const isActive = (item) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");

  const SidebarInner = (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-4 pt-5">
        <p className="text-lg font-bold text-white">{t("dash.title")}</p>
        <p className="mt-0.5 truncate text-xs text-white/50">{user.name} · {user.membershipId}</p>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`block rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
              isActive(item) ? "bg-white/15 text-white" : "text-white/80 hover:bg-white/10"
            }`}
          >
            {t(item.key)}
          </Link>
        ))}
        {["district_team", "state_team", "super_admin"].includes(user.role) && (
          <Link href="/admin" className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-gold hover:bg-white/10">
            {t("dash.nav.admin")}
          </Link>
        )}
      </nav>
      <div className="space-y-1 border-t border-white/10 p-3">
        <button
          onClick={logout}
          className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-white/80 hover:bg-white/10"
        >
          {t("dash.nav.logout")}
        </button>
        <Link href="/" className="block rounded-lg px-3 py-2 text-left text-xs font-semibold text-white/50 hover:bg-white/10">
          ← {t("dash.backToSite")}
        </Link>
      </div>
    </div>
  );

  return (
    <MemberContext.Provider value={{ user, setUser }}>
      {/* App shell — covers the site chrome; only the content scrolls */}
      <div className="fixed inset-0 z-[60] flex overflow-hidden bg-cream">
        {/* Fixed sidebar (desktop) */}
        <aside className="hidden w-64 shrink-0 bg-navy lg:block">{SidebarInner}</aside>

        {/* Right pane */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-navy/10 bg-white px-4 py-3">
            <div className="flex items-center gap-3">
              <button onClick={() => setOpen(true)} className="text-navy lg:hidden" aria-label="Menu">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <span className="font-bold text-navy lg:hidden">{t("dash.title")}</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleLang}
                aria-label="Toggle language"
                className="flex items-center rounded-full border border-navy/20 text-xs font-bold"
              >
                <span className={`rounded-full px-2.5 py-1.5 transition ${lang === "hi" ? "bg-navy text-white" : "text-navy/60"}`}>हिं</span>
                <span className={`rounded-full px-2.5 py-1.5 transition ${lang === "en" ? "bg-navy text-white" : "text-navy/60"}`}>EN</span>
              </button>
              <span className="hidden text-sm font-semibold text-navy sm:inline">{user.name}</span>
              <button onClick={logout} className="text-navy/60 hover:text-navy" aria-label={t("dash.nav.logout")}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
                </svg>
              </button>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        </div>

        {/* Mobile drawer */}
        {open && (
          <div className="fixed inset-0 z-[70] lg:hidden">
            <div className="absolute inset-0 bg-navy/50" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-64 bg-navy shadow-xl">{SidebarInner}</aside>
          </div>
        )}
      </div>
    </MemberContext.Provider>
  );
}
