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
      .then((d) => (d.user ? setUser(d.user) : router.push("/login")))
      .catch(() => router.push("/login"))
      .finally(() => setLoading(false));
  }, [router]);

  useEffect(() => setOpen(false), [pathname]);

  function logout() {
    clearSession();
    router.push("/login");
  }

  if (loading) return <div className="section">{t("dashboard.loading")}</div>;
  if (!user) return null;

  const isActive = (item) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");

  const links = (
    <nav className="flex flex-col gap-1 p-3">
      {NAV.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
            isActive(item) ? "bg-white/15 text-white" : "text-white/80 hover:bg-white/10"
          }`}
        >
          {t(item.key)}
        </Link>
      ))}
      {["district_team", "state_team", "super_admin"].includes(user.role) && (
        <Link href="/admin" className="rounded-lg px-3 py-2.5 text-sm font-semibold text-gold hover:bg-white/10">
          {t("dash.nav.admin")}
        </Link>
      )}
      <button
        onClick={logout}
        className="mt-2 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-white/80 hover:bg-white/10"
      >
        {t("dash.nav.logout")}
      </button>
    </nav>
  );

  return (
    <MemberContext.Provider value={{ user, setUser }}>
      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Desktop sidebar — sticky while the content scrolls */}
        <aside className="round-lg hidden w-60 shrink-0 self-start bg-navy lg:sticky lg:top-6 lg:block lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto">
          <p className="px-4 pt-4 text-lg font-bold text-white">{t("dash.title")}</p>
          {links}
        </aside>

        {/* Mobile top bar */}
        <div className="min-w-0 flex-1 lg:min-h-[calc(100vh-9rem)]">
          <div className="round-lg mb-4 flex items-center justify-between bg-navy px-4 py-3 lg:hidden">
            <p className="font-bold text-white">{t("dash.title")}</p>
            <button onClick={() => setOpen((o) => !o)} className="text-white" aria-label="Menu">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
          {open && <div className="round-lg mb-4 bg-navy lg:hidden">{links}</div>}

          {children}
        </div>
      </div>
    </MemberContext.Provider>
  );
}
