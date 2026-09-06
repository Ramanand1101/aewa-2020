"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch, getToken, clearSession } from "@/lib/api";
import LanguageToggle from "@/components/LanguageToggle";

const AdminUserContext = createContext(null);
export const useAdminUser = () => useContext(AdminUserContext);

// Every admin page. `perm` is the permission key a district_team / state_team
// admin needs (assigned by super_admin on /admin/access). Overview is always
// visible; super_admin sees everything regardless of `permissions`.
const NAV_ITEMS = [
  { href: "/admin", label: "Overview", exact: true, always: true, icon: "M4 13h6V4H4v9zm0 7h6v-5H4v5zm10 0h6V11h-6v9zm0-16v5h6V4h-6z" },
  { href: "/admin/members", label: "Members", perm: "members", icon: "M16 11a4 4 0 100-8 4 4 0 000 8zm-8 0a4 4 0 100-8 4 4 0 000 8zm0 2c-3 0-6 1.5-6 4v3h9v-3c0-1 .4-2 1-2.7A9 9 0 008 13zm8 0a9 9 0 00-1 .1c.9 1 1 2 1 3.9v3h7v-3c0-2.5-3-4-7-4z" },
  { href: "/admin/users-list", label: "Users List", perm: "users-list", icon: "M4 6h16M4 12h16M4 18h16" },
  { href: "/admin/sahyog", label: "Sahyog Cases", perm: "sahyog", icon: "M12 21s-7-4.4-9.5-8.4C1.5 10 2.7 6 6 6c2 0 3.3 1 4 2.2C10.7 7 12 6 14 6c3.3 0 4.5 4 3.5 6.6C19 16.6 12 21 12 21z" },
  { href: "/admin/sahyog-list", label: "Sahyog List", perm: "sahyog-list", icon: "M4 6h16M4 12h16M4 18h16" },
  { href: "/admin/registers", label: "Registers", perm: "sahyog-list", icon: "M4 4h16v16H4V4zm2 4h12M6 12h12M6 16h8" },
  { href: "/admin/kanyadan", label: "Kanyadan", perm: "kanyadan", icon: "M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 7.7l5.4-.8L12 2z" },
  { href: "/admin/messages", label: "Messages", perm: "messages", icon: "M4 4h16v12H5.2L4 17.2V4z" },
  { href: "/admin/gallery", label: "Gallery", perm: "gallery", icon: "M4 5h16v14H4V5zm2 2v7l4-4 3 3 3-3 3 3V7H6zm2 2a1.5 1.5 0 100 3 1.5 1.5 0 000-3z" },
  { href: "/admin/payments", label: "Payments", perm: "payments", icon: "M3 6h18v12H3V6zm0 4h18M6 15h4" },
  { href: "/admin/newsletter", label: "Newsletter", perm: "newsletter", icon: "M3 5h18v14H3V5zm2 2v.5l7 4.5 7-4.5V7H5z" },
  { href: "/admin/locations", label: "Locations", perm: "locations", icon: "M12 2a7 7 0 00-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 1112 6a2.5 2.5 0 010 5.5z" }
];

const ACCESS_ITEM = {
  href: "/admin/access",
  label: "Access Control",
  superOnly: true,
  icon: "M12 2a5 5 0 00-5 5v3H5v12h14V10h-2V7a5 5 0 00-5-5zm-3 8V7a3 3 0 016 0v3H9zm3 3a2 2 0 011 3.7V19h-2v-2.3A2 2 0 0112 13z"
};

const HOME_EDIT_ITEM = {
  href: "/admin/home-edit",
  label: "Home Edit",
  superOnly: true,
  icon: "M4 5h16v14H4V5zm2 2v7l4-4 3 3 3-3 3 3V7H6zm2 2a1.5 1.5 0 100 3 1.5 1.5 0 000-3z"
};

const ROLE_LABEL = { member: "Member", district_team: "District Team", state_team: "State Team", super_admin: "Super Admin" };

export default function AdminLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState({ loading: true, user: null });

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    apiFetch("/api/auth/me")
      .then(({ user }) => {
        if (!user || !["district_team", "state_team", "super_admin"].includes(user.role)) {
          router.replace("/dashboard");
          return;
        }
        setState({ loading: false, user });
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  const isSuper = state.user?.role === "super_admin";
  const perms = useMemo(() => new Set(state.user?.permissions || []), [state.user]);

  const nav = useMemo(() => {
    if (!state.user) return [];
    const items = NAV_ITEMS.filter((i) => i.always || isSuper || perms.has(i.perm));
    if (isSuper) items.push(HOME_EDIT_ITEM, ACCESS_ITEM);
    return items;
  }, [state.user, isSuper, perms]);

  // Bounce an admin who direct-links to a page they can't access.
  useEffect(() => {
    if (state.loading || !state.user || isSuper) return;
    const item = [...NAV_ITEMS, HOME_EDIT_ITEM, ACCESS_ITEM].find((i) =>
      i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(i.href + "/")
    );
    if (item && !item.always && (item.superOnly || !perms.has(item.perm))) {
      router.replace("/admin");
    }
  }, [pathname, state.loading, state.user, isSuper, perms, router]);

  if (state.loading) {
    return <div className="section text-navy/60">Loading admin panel…</div>;
  }

  const isActive = (item) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");

  function logout() {
    clearSession();
    router.replace("/login");
  }

  return (
    <AdminUserContext.Provider value={state.user}>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
        <aside className="lg:w-60 lg:shrink-0">
          <div className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm lg:sticky lg:top-24">
            <div className="px-2 pb-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-navy/40">Signed in</p>
                <LanguageToggle />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span className="round-full flex h-8 w-8 shrink-0 items-center justify-center bg-saffron text-xs font-bold text-white">
                  {(state.user.name || "?").trim().charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-sm font-semibold text-navy">{state.user.name}</span>
                  {state.user.membershipId && (
                    <span className="block font-mono text-[10px] text-navy/45">{state.user.membershipId}</span>
                  )}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-navy/50">{ROLE_LABEL[state.user.role] || state.user.role}</p>
              {state.user.role === "district_team" && state.user.postingDistrict?.name && (
                <p className="text-xs text-navy/40">{state.user.postingDistrict.name}</p>
              )}
              {state.user.role === "state_team" && state.user.state && (
                <p className="text-xs text-navy/40">{state.user.state}</p>
              )}
            </div>
            <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
              {nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    isActive(item) ? "bg-navy text-white" : "text-navy/70 hover:bg-navy/5 hover:text-navy"
                  }`}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d={item.icon} />
                  </svg>
                  {item.label}
                </Link>
              ))}
            </nav>
            {!isSuper && nav.length <= 1 && (
              <p className="mt-3 px-2 text-xs text-navy/45">
                No sections assigned yet. Ask a Super Admin to grant access.
              </p>
            )}
            <button
              onClick={logout}
              className="mt-3 w-full rounded-lg border border-navy/15 px-3 py-2 text-sm font-semibold text-navy/70 transition hover:bg-navy/5"
            >
              Log out
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </AdminUserContext.Provider>
  );
}
