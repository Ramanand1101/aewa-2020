"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch, getToken, clearSession } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import LanguageToggle from "@/components/LanguageToggle";
import LeafLoader from "@/components/LeafLoader";
import { formatValidUntil } from "@/lib/validity";
import { KANYADAN_ENABLED } from "@/lib/features";
import { Identicon } from "@/lib/avatar";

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
  campaign:
    "M9 4.5C9.8 4.5 10.54 5.27 11.13 6.5H9a1 1 0 010-2zm6 0a1 1 0 010 2h-2.13c.59-1.23 1.33-2 2.13-2zM17.82 6.5c.11-.31.18-.65.18-1A2.5 2.5 0 0015.5 3c-1.44 0-2.6.99-3.5 2.4C11.1 3.99 9.94 3 8.5 3A2.5 2.5 0 006 5.5c0 .35.07.69.18 1H4a2 2 0 00-2 2v3h20v-3a2 2 0 00-2-2h-2.18zM2 20a2 2 0 002 2h7V11H2v9zm11 2h7a2 2 0 002-2v-9h-9v11z",
  key: "M12 2a5 5 0 00-5 5v3H5v12h14V10h-2V7a5 5 0 00-5-5zm-3 8V7a3 3 0 016 0v3H9zm3 3a2 2 0 011 3.7V19h-2v-2.3A2 2 0 0112 13z",
  shield: "M12 2l7 3v6c0 5-3.5 8.5-7 9-3.5-.5-7-4-7-9V5l7-3z",
  info: "M12 2a10 10 0 100 20 10 10 0 000-20zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"
};

const NAV = [
  { href: "/dashboard", key: "dash.nav.profile", icon: ICONS.profile, exact: true },
  { href: "/dashboard/campaigns", key: "dash.nav.campaigns", icon: ICONS.campaign },
  // ID card isn't its own tab anymore — it opens from a "View/Download" button
  // on the profile page (dashboard/page.js) instead. The route itself still
  // exists (linked from there), just not listed in this sidebar.
  { href: "/dashboard/donation", key: "dash.nav.donation", icon: ICONS.upload },
  { href: "/dashboard/sahyog", key: "dash.nav.viewSahyog", icon: ICONS.sahyog },
  ...(KANYADAN_ENABLED ? [{ href: "/dashboard/kanyadan", key: "dash.nav.kanyadan", icon: ICONS.kanyadan }] : []),
  { href: "/dashboard/vyawastha", key: "dash.nav.vyawastha", icon: ICONS.vyawastha },
  { href: "/dashboard/password", key: "dash.nav.password", icon: ICONS.key }
];

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useLanguage();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.push("/login");
      return;
    }
    apiFetch("/api/auth/me")
      .then((d) => {
        if (d.user) return setUser(d.user);
        // Account no longer exists (e.g. deleted by an admin) — the stored
        // token/user are stale, so drop them instead of leaving the navbar
        // showing a signed-in identity that can't actually do anything.
        clearSession();
        router.push("/login");
      })
      .catch(() => {
        clearSession();
        router.push("/login");
      })
      .finally(() => setLoading(false));
  }, [router]);

  useEffect(() => setOpen(false), [pathname]);

  function logout() {
    clearSession();
    router.push("/login");
  }

  if (loading || !user)
    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-cream">
        <LeafLoader label={t("dashboard.loading")} iconClassName="h-60 w-60" />
      </div>
    );

  // Gate: only an admin-approved (active) member — or a team/admin account —
  // may see the dashboard. Everyone else gets a status screen.
  //
  // Exception: a member whose renewal lapsed also lands in status="pending"
  // (see backend's syncExpiredMemberships), but they've been active before
  // and just need to pay the renewal fee — not wait for admin approval like
  // a brand-new signup. Distinguish the two without a schema change: a
  // fresh signup's validUntil is always a future cycle date (set at
  // registration), while a lapsed member's validUntil is necessarily in the
  // past (that's the only reason the sweep would have moved them).
  const isTeam = ["district_team", "division_team", "state_team", "super_admin"].includes(user.role);
  const isLapsed = user.status === "pending" && user.validUntil && new Date(user.validUntil) < new Date();
  if (!isTeam && user.status !== "active" && !isLapsed) {
    const suspended = user.status === "suspended" || user.status === "rejected";
    return (
      <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-cream px-6 text-center">
        <span className="flex h-16 w-16 items-center justify-center round-full bg-saffron/10 text-saffron">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {suspended ? (
              <><circle cx="12" cy="12" r="9" /><path d="M15 9l-6 6M9 9l6 6" /></>
            ) : (
              <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>
            )}
          </svg>
        </span>
        <div className="max-w-md">
          <h1 className="font-serif text-2xl font-extrabold text-ink">
            {t(suspended ? "dashboard.gate.suspendedTitle" : "dashboard.gate.pendingTitle")}
          </h1>
          <p className="font-hi mt-3 text-sm leading-relaxed text-ink/70">
            {t(suspended ? "dashboard.gate.suspendedText" : "dashboard.gate.pendingText")}
          </p>
          {user.membershipId && <p className="mt-3 font-mono text-xs text-ink/45">{user.membershipId}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {!suspended && (
            <button onClick={() => window.location.reload()} className="btn-primary text-sm">
              {t("dashboard.gate.checkStatus")}
            </button>
          )}
          <Link href="/contact" className="btn-outline text-sm">{t("dashboard.gate.contact")}</Link>
          <button onClick={logout} className="round-full px-6 py-3 text-sm font-bold text-ink/55 transition hover:text-ink">
            {t("dash.nav.logout")}
          </button>
        </div>
      </div>
    );
  }

  const isActive = (item) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");

  const avatarSeed = user._id || user.membershipId || user.name;

  const SidebarInner = (
    <div className="flex h-full flex-col">
      <Link href="/" className="flex items-center gap-2.5 px-5 pb-4 pt-5 transition hover:opacity-90">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/logo-aewa.jpg" alt="" className="logo-round h-10 w-10 shrink-0 object-cover" />
        <div className="min-w-0 leading-tight">
          <p className="text-base font-extrabold text-white">AEWA</p>
          <p className="truncate text-[10px] text-white/50">Agriculture Employee Association</p>
        </div>
      </Link>

      {/* On mobile the drawer covers the header (where this toggle normally
          lives) entirely, so there'd be no way to switch language without
          closing the drawer first — give the sidebar its own copy too. The
          desktop sidebar sits alongside the header (both visible at once),
          so hide this copy there instead of showing it twice. */}
      <div className="px-5 pb-3 lg:hidden">
        <LanguageToggle className="bg-white/10" />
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
        {["district_team", "division_team", "state_team", "super_admin"].includes(user.role) && (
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
          <header
            className="flex shrink-0 items-center justify-between gap-3 border-b border-ink/10 bg-white px-4 py-3 sm:px-6"
            style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.75rem)" }}
          >
            <div className="flex items-center gap-3">
              <button onClick={() => setOpen(true)} className="text-ink lg:hidden" aria-label="Menu">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div className="leading-tight">
                <p className="font-bold text-ink">{t("dash.title")}</p>
                <p className="hidden text-[11px] text-ink/40 sm:block">{t("dash.tagline")}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <LanguageToggle />
              <div className="hidden items-center gap-2 sm:flex">
                {user.profilePhotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.profilePhotoUrl} alt="" className="round-full h-8 w-8 shrink-0 object-cover" />
                ) : (
                  <Identicon seed={avatarSeed} size={32} className="round-full h-8 w-8 shrink-0" />
                )}
                <span className="leading-tight">
                  <span className="block text-sm font-semibold text-ink">{user.name}</span>
                  <span className="block font-mono text-[10px] text-ink/45">{user.membershipId}</span>
                </span>
              </div>
              <button onClick={logout} className="text-ink/60 hover:text-ink" aria-label={t("dash.nav.logout")}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
                </svg>
              </button>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
            {isLapsed && (
              <div className="round-lg mb-5 flex flex-wrap items-center justify-between gap-3 border border-red-200 bg-red-50 px-4 py-3">
                <p className="font-hi text-sm font-semibold text-red-700">
                  {t("dashboard.renewal.lapsedBanner")}
                  {user.validUntil && ` (${formatValidUntil(user.validUntil)})`}
                </p>
                <Link href="/dashboard/vyawastha/add" className="round-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-red-700">
                  {t("dashboard.renewal.renewNow")}
                </Link>
              </div>
            )}
            {children}
          </main>
        </div>

        {/* Mobile drawer */}
        {open && (
          <div className="fixed inset-0 z-[70] lg:hidden">
            <div className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-64 bg-navy shadow-xl">{SidebarInner}</aside>
          </div>
        )}
      </div>
    </MemberContext.Provider>
  );
}
