"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch, getToken, getStoredUser, clearSession } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import LanguageToggle from "@/components/LanguageToggle";
import LeafLoader from "@/components/LeafLoader";

const AdminUserContext = createContext(null);
export const useAdminUser = () => useContext(AdminUserContext);

function Icon({ path, className = "h-[18px] w-[18px] shrink-0" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

// Every admin page. `perm` is the permission key a district_team / state_team
// admin needs (assigned by super_admin on /admin/access). Overview is always
// visible; super_admin sees everything regardless of `permissions`.
// Which labelled group each item sits under in the sidebar.
const SECTIONS = [
  { key: "main", labelKey: "admin.group.main" },
  { key: "sahyog", labelKey: "admin.group.sahyog" },
  { key: "content", labelKey: "admin.group.content" },
  { key: "system", labelKey: "admin.group.system" }
];

const NAV_ITEMS = [
  { href: "/admin", section: "main", labelKey: "admin.nav.overview", exact: true, always: true, icon: "M4 13h6V4H4v9zm0 7h6v-5H4v5zm10 0h6V11h-6v9zm0-16v5h6V4h-6z" },
  { href: "/admin/members", section: "main", labelKey: "admin.nav.members", perm: "members", icon: "M16 11a4 4 0 100-8 4 4 0 000 8zm-8 0a4 4 0 100-8 4 4 0 000 8zm0 2c-3 0-6 1.5-6 4v3h9v-3c0-1 .4-2 1-2.7A9 9 0 008 13zm8 0a9 9 0 00-1 .1c.9 1 1 2 1 3.9v3h7v-3c0-2.5-3-4-7-4z" },
  { href: "/admin/users-list", section: "main", labelKey: "admin.nav.usersList", perm: "users-list", icon: "M4 6h16M4 12h16M4 18h16" },
  { href: "/admin/registers", section: "main", superOnly: true, labelKey: "admin.nav.registers", perm: "sahyog-list", icon: "M4 4h16v16H4V4zm2 4h12M6 12h12M6 16h8" },
  { href: "/admin/sahyog", section: "sahyog", labelKey: "admin.nav.sahyogCases", perm: "sahyog", icon: "M12 21s-7-4.4-9.5-8.4C1.5 10 2.7 6 6 6c2 0 3.3 1 4 2.2C10.7 7 12 6 14 6c3.3 0 4.5 4 3.5 6.6C19 16.6 12 21 12 21z" },
  { href: "/admin/sahyog-list", section: "sahyog", labelKey: "admin.nav.sahyogList", perm: "sahyog-list", icon: "M4 6h16M4 12h16M4 18h16" },
  { href: "/admin/kanyadan", section: "sahyog", labelKey: "admin.nav.kanyadan", perm: "kanyadan", icon: "M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 7.7l5.4-.8L12 2z" },
  { href: "/admin/campaigns", section: "sahyog", labelKey: "admin.nav.campaigns", perm: "campaigns", icon: "M12 21s-7-4.4-9.5-8.4C1.5 10 2.7 6 6 6c2 0 3.3 1 4 2.2C10.7 7 12 6 14 6c3.3 0 4.5 4 3.5 6.6C19 16.6 12 21 12 21z" },
  { href: "/admin/messages", section: "content", superOnly: true, labelKey: "admin.nav.messages", perm: "messages", icon: "M4 4h16v12H5.2L4 17.2V4z" },
  { href: "/admin/gallery", section: "content", superOnly: true, labelKey: "admin.nav.gallery", perm: "gallery", icon: "M4 5h16v14H4V5zm2 2v7l4-4 3 3 3-3 3 3V7H6zm2 2a1.5 1.5 0 100 3 1.5 1.5 0 000-3z" },
  { href: "/admin/newsletter", section: "content", superOnly: true, labelKey: "admin.nav.newsletter", perm: "newsletter", icon: "M3 5h18v14H3V5zm2 2v.5l7 4.5 7-4.5V7H5z" },
  { href: "/admin/payments", section: "system", superOnly: true, labelKey: "admin.nav.payments", perm: "payments", icon: "M3 6h18v12H3V6zm0 4h18M6 15h4" },
  { href: "/admin/locations", section: "system", superOnly: true, labelKey: "admin.nav.locations", perm: "locations", icon: "M12 2a7 7 0 00-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 1112 6a2.5 2.5 0 010 5.5z" }
];

const ACCESS_ITEM = {
  href: "/admin/access",
  section: "system",
  labelKey: "admin.nav.accessControl",
  superOnly: true,
  icon: "M12 2a5 5 0 00-5 5v3H5v12h14V10h-2V7a5 5 0 00-5-5zm-3 8V7a3 3 0 016 0v3H9zm3 3a2 2 0 011 3.7V19h-2v-2.3A2 2 0 0112 13z"
};

const HOME_EDIT_ITEM = {
  href: "/admin/home-edit",
  section: "content",
  labelKey: "admin.nav.homeEdit",
  superOnly: true,
  icon: "M4 5h16v14H4V5zm2 2v7l4-4 3 3 3-3 3 3V7H6zm2 2a1.5 1.5 0 100 3 1.5 1.5 0 000-3z"
};

const OFFICIALS_ITEM = {
  href: "/admin/officials",
  section: "content",
  labelKey: "admin.nav.officials",
  superOnly: true,
  icon: "M12 12a5 5 0 100-10 5 5 0 000 10zm0 2c-4.4 0-8 2.7-8 6v1a1 1 0 001 1h14a1 1 0 001-1v-1c0-3.3-3.6-6-8-6z"
};

const DESIGNATIONS_ITEM = {
  href: "/admin/designations",
  section: "system",
  labelKey: "admin.nav.designations",
  superOnly: true,
  icon: "M4 4h16v16H4V4zm2 4h12M6 12h12M6 16h8"
};

const AWARENESS_ITEM = {
  href: "/admin/awareness",
  section: "content",
  labelKey: "admin.nav.awareness",
  superOnly: true,
  icon: "M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 7.7l5.4-.8L12 2z"
};

const ROLE_LABEL = { member: "Member", district_team: "District Team", division_team: "Division Team", state_team: "State Team", super_admin: "Super Admin" };

export default function AdminLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useLanguage();
  const [state, setState] = useState({ loading: true, user: null });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    // If a valid-looking admin session is already cached (e.g. the tab was
    // backgrounded and the browser reloaded it on return), render from that
    // immediately instead of blanking the whole panel behind a spinner
    // while /api/auth/me revalidates in the background below.
    const cached = getStoredUser();
    if (cached && ["district_team", "division_team", "state_team", "super_admin"].includes(cached.role)) {
      setState({ loading: false, user: cached });
    }
    apiFetch("/api/auth/me")
      .then(({ user }) => {
        if (!user) {
          // Account no longer exists (e.g. deleted by an admin) — drop the
          // stale token/user instead of leaving the navbar showing a
          // signed-in identity that can't actually do anything.
          clearSession();
          router.replace("/login");
          return;
        }
        if (!["district_team", "division_team", "state_team", "super_admin"].includes(user.role)) {
          router.replace("/dashboard");
          return;
        }
        setState({ loading: false, user });
      })
      .catch(() => {
        clearSession();
        router.replace("/login");
      });
  }, [router]);

  useEffect(() => setOpen(false), [pathname]);

  const isSuper = state.user?.role === "super_admin";
  const perms = useMemo(() => new Set(state.user?.permissions || []), [state.user]);

  const nav = useMemo(() => {
    if (!state.user) return [];
    // superOnly areas are backed by super_admin-only APIs — a team admin's
    // permission key can't open them, so don't show a page that would 403.
    const items = NAV_ITEMS.filter((i) => i.always || isSuper || (!i.superOnly && perms.has(i.perm)));
    if (isSuper) items.push(HOME_EDIT_ITEM, OFFICIALS_ITEM, DESIGNATIONS_ITEM, AWARENESS_ITEM, ACCESS_ITEM);
    return items;
  }, [state.user, isSuper, perms]);

  // Bounce an admin who direct-links to a page they can't access.
  useEffect(() => {
    if (state.loading || !state.user || isSuper) return;
    const item = [...NAV_ITEMS, HOME_EDIT_ITEM, OFFICIALS_ITEM, DESIGNATIONS_ITEM, AWARENESS_ITEM, ACCESS_ITEM].find((i) =>
      i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(i.href + "/")
    );
    if (item && !item.always && (item.superOnly || !perms.has(item.perm))) {
      router.replace("/admin");
    }
  }, [pathname, state.loading, state.user, isSuper, perms, router]);

  if (state.loading) {
    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-cream">
        <LeafLoader label="Loading admin panel…" iconClassName="h-60 w-60" />
      </div>
    );
  }

  const user = state.user;
  const isActive = (item) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
  const initial = (user.name || "?").trim().charAt(0).toUpperCase();
  const roleLabel = ROLE_LABEL[user.role] || user.role;
  const scope =
    (user.role === "district_team" && user.postingDistrict?.name) ||
    (user.role === "division_team" && user.division && `${user.division} Division`) ||
    (user.role === "state_team" && user.state) ||
    null;

  function logout() {
    clearSession();
    router.replace("/login");
  }

  const SidebarInner = (
    <div className="flex h-full flex-col">
      <Link href="/" className="flex items-center gap-2.5 px-5 pb-4 pt-5 transition hover:opacity-90">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/logo-aewa.jpg" alt="" className="logo-round h-10 w-10 shrink-0 object-cover" />
        <div className="min-w-0 leading-tight">
          <p className="text-base font-extrabold text-white">AEWA</p>
          <p className="truncate text-[10px] text-white/50">{t("dash.nav.admin")}</p>
        </div>
      </Link>

      <nav className="flex-1 overflow-y-auto px-3 pb-2">
        {SECTIONS.map((section) => {
          const items = nav.filter((i) => i.section === section.key);
          if (!items.length) return null;
          return (
            <div key={section.key}>
              <p className="px-3 pb-1.5 pt-4 text-[10px] font-bold uppercase tracking-[0.13em] text-white/35">
                {t(section.labelKey)}
              </p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const active = isActive(item);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-150 ${
                        active
                          ? "bg-sprout text-ink shadow-sm"
                          : "text-white/70 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Icon
                        path={item.icon}
                        className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                          active ? "text-saffron" : "text-white/45 group-hover:text-white/80"
                        }`}
                      />
                      <span className="truncate">{t(item.labelKey)}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
        {!isSuper && nav.length <= 1 && (
          <p className="px-3 pt-3 text-xs leading-snug text-white/55">{t("admin.overviewOnlyAccess")}</p>
        )}
      </nav>

      <div className="space-y-1 border-t border-white/10 p-3">
        <Link
          href="/dashboard"
          className="round-lg flex items-center gap-3 px-3 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/10"
        >
          <Icon
            path="M12 12a5 5 0 100-10 5 5 0 000 10zm0 2c-4.4 0-8 2.7-8 6v1a1 1 0 001 1h14a1 1 0 001-1v-1c0-3.3-3.6-6-8-6z"
            className="h-[18px] w-[18px] shrink-0 text-white/60"
          />
          {t("admin.myProfile")}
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
        <div className="mt-2 rounded-xl bg-green/90 p-3.5 shadow-sm">
          <p className="flex items-center gap-1.5 text-[13px] font-bold text-white">
            <span aria-hidden>🌱</span> AEWA
          </p>
          <p className="mt-1 text-[11px] font-semibold leading-snug text-white/85">{t("dash.tagline")}</p>
        </div>
      </div>
    </div>
  );

  return (
    <AdminUserContext.Provider value={user}>
      {/* App shell — covers the site chrome; only the content scrolls */}
      <div className="fixed inset-0 z-[60] flex overflow-hidden bg-cream">
        <aside className="hidden w-64 shrink-0 bg-ink lg:block">{SidebarInner}</aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header
            className="flex shrink-0 items-center justify-between gap-3 border-b border-ink/10 bg-white px-4 py-3 sm:px-6"
            style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.75rem)" }}
          >
            <div className="flex items-center gap-3">
              <button onClick={() => setOpen(true)} className="-ml-1.5 rounded-lg p-1.5 text-ink transition hover:bg-navy/5 lg:hidden" aria-label="Menu">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div className="leading-tight">
                <p className="font-bold text-ink">{t("dash.nav.admin")}</p>
                <p className="hidden text-[11px] text-ink/40 sm:block">{roleLabel}{scope ? ` · ${scope}` : ""}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <LanguageToggle />
              <Link href="/dashboard" className="flex items-center gap-2" title={t("admin.myProfile")}>
                <span className="round-full flex h-8 w-8 shrink-0 items-center justify-center bg-saffron text-xs font-bold text-white">
                  {initial}
                </span>
                <span className="hidden leading-tight sm:block">
                  <span className="block text-sm font-semibold text-ink">{user.name}</span>
                  <span className="block font-mono text-[10px] text-ink/45">{user.membershipId || roleLabel}</span>
                </span>
              </Link>
              <button onClick={logout} className="rounded-lg p-1.5 text-ink/60 transition hover:bg-navy/5 hover:text-ink" aria-label={t("dash.nav.logout")}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
                </svg>
              </button>
            </div>
          </header>

          {/* data-admin-scroll: the root layout also renders a <main>, so
              pages that need to scroll this container to top (e.g. jumping
              to an edit form) can't rely on a bare `main` selector. */}
          <main data-admin-scroll className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        </div>

        {/* Mobile drawer — always mounted so the open/close transition can
            actually animate, instead of the panel just popping in/out. */}
        <div className={`fixed inset-0 z-[70] lg:hidden ${open ? "" : "pointer-events-none"}`}>
          <div
            className={`absolute inset-0 bg-ink/50 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
            onClick={() => setOpen(false)}
          />
          <aside
            className={`absolute inset-y-0 left-0 w-64 bg-ink shadow-xl transition-transform duration-300 ease-out ${
              open ? "translate-x-0" : "-translate-x-full"
            }`}
          >
            {SidebarInner}
          </aside>
        </div>
      </div>
    </AdminUserContext.Provider>
  );
}
