"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch, getToken, clearSession } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const MemberContext = createContext(null);
export const useMember = () => useContext(MemberContext);

function Icon({ path, className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

const ICONS = {
  profile: "M12 2a5 5 0 015 5 5 5 0 01-5 5 5 5 0 01-5-5 5 5 0 015-5zm0 12c5 0 9 2.5 9 6v2H3v-2c0-3.5 4-6 9-6z",
  idCard: "M4 4h16v16H4V4zm2 4h12M6 12h12M6 16h8",
  upload: "M12 3l4 4h-3v6h-2V7H8l4-4zM5 18h14v2H5z",
  sahyog: "M12 21s-7-4.4-9.5-8.4C1.5 10 2.7 6 6 6c2 0 3.3 1 4 2.2C10.7 7 12 6 14 6c3.3 0 4.5 4 3.5 6.6C19 16.6 12 21 12 21z",
  kanyadan: "M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 7.7l5.4-.8L12 2z",
  vyawastha: "M3 6h18v12H3V6zm0 4h18M6 15h4",
  key: "M12 2a5 5 0 00-5 5v3H5v12h14V10h-2V7a5 5 0 00-5-5zm-3 8V7a3 3 0 016 0v3H9zm3 3a2 2 0 011 3.7V19h-2v-2.3A2 2 0 0112 13z",
  shield: "M12 2l7 3v6c0 5-3.5 8.5-7 9-3.5-.5-7-4-7-9V5l7-3z",
  info: "M12 2a10 10 0 100 20 10 10 0 000-20zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"
};

const NAV = [
  { href: "/dashboard", key: "dash.nav.profile", icon: ICONS.profile, exact: true },
  { href: "/dashboard/id-card", key: "dash.nav.idCard", icon: ICONS.idCard },
  { href: "/dashboard/donation", key: "dash.nav.donation", icon: ICONS.upload },
  { href: "/dashboard/sahyog", key: "dash.nav.viewSahyog", icon: ICONS.sahyog },
  { href: "/dashboard/kanyadan", key: "dash.nav.kanyadan", icon: ICONS.kanyadan },
  { href: "/dashboard/vyawastha", key: "dash.nav.vyawastha", icon: ICONS.vyawastha },
  { href: "/dashboard/password", key: "dash.nav.password", icon: ICONS.key }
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

  const initial = (user.name || "?").trim().charAt(0).toUpperCase();

  const SidebarInner = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 pb-4 pt-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/logo-aewa.jpg" alt="" className="logo-round h-10 w-10 shrink-0 object-cover" />
        <div className="min-w-0 leading-tight">
          <p className="text-base font-extrabold text-white">AEWA</p>
          <p className="truncate text-[10px] text-white/50">Agriculture Employee Association</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {NAV.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`round-lg flex items-center gap-3 border-l-[3px] px-3 py-2.5 text-sm font-semibold transition ${
                active
                  ? "border-gold bg-white/15 text-white"
                  : "border-transparent text-white/75 hover:border-white/20 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon path={item.icon} className={`h-[18px] w-[18px] shrink-0 ${active ? "text-gold" : "text-white/60"}`} />
              <span className="truncate">{t(item.key)}</span>
            </Link>
          );
        })}
        {["district_team", "state_team", "super_admin"].includes(user.role) && (
          <Link
            href="/admin"
            className="round-lg flex items-center gap-3 border-l-[3px] border-transparent px-3 py-2.5 text-sm font-semibold text-gold hover:bg-white/10"
          >
            <Icon path={ICONS.shield} className="h-[18px] w-[18px] shrink-0" />
            <span>{t("dash.nav.admin")}</span>
          </Link>
        )}
      </nav>

      <div className="space-y-1 border-t border-white/10 p-3">
        <Link
          href="/contact"
          className="round-lg flex items-center gap-3 px-3 py-2 text-left text-xs font-semibold text-white/60 hover:bg-white/10 hover:text-white/90"
        >
          <Icon path={ICONS.info} className="h-4 w-4 shrink-0" />
          {t("dash.helpSupport")}
        </Link>
        <button
          onClick={logout}
          className="round-lg block w-full px-3 py-2.5 text-left text-sm font-semibold text-white/80 hover:bg-white/10"
        >
          {t("dash.nav.logout")}
        </button>
        <Link href="/" className="round-lg block px-3 py-2 text-left text-xs font-semibold text-white/50 hover:bg-white/10">
          ← {t("dash.backToSite")}
        </Link>

        <div className="round-lg mt-2 bg-white/5 p-3">
          <p className="text-[11px] font-semibold leading-snug text-white/70">{t("dash.tagline")}</p>
        </div>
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
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-navy/10 bg-white px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button onClick={() => setOpen(true)} className="text-navy lg:hidden" aria-label="Menu">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div className="leading-tight">
                <p className="font-bold text-navy">{t("dash.title")}</p>
                <p className="hidden text-[11px] text-navy/40 sm:block">{t("dash.tagline")}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleLang}
                aria-label="Toggle language"
                className="round-full flex items-center border border-navy/20 text-xs font-bold"
              >
                <span className={`round-full px-2.5 py-1.5 transition ${lang === "hi" ? "bg-navy text-white" : "text-navy/60"}`}>हिं</span>
                <span className={`round-full px-2.5 py-1.5 transition ${lang === "en" ? "bg-navy text-white" : "text-navy/60"}`}>EN</span>
              </button>
              <div className="hidden items-center gap-2 sm:flex">
                <span className="round-full flex h-8 w-8 shrink-0 items-center justify-center bg-saffron text-xs font-bold text-white">
                  {initial}
                </span>
                <span className="leading-tight">
                  <span className="block text-sm font-semibold text-navy">{user.name}</span>
                  <span className="block font-mono text-[10px] text-navy/45">{user.membershipId}</span>
                </span>
              </div>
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
