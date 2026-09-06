"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/LanguageContext";
import { getStoredUser } from "@/lib/api";
import LanguageToggle from "@/components/LanguageToggle";

const LINK_KEYS = [
  { href: "/", key: "nav.home" },
  { href: "/about", key: "nav.about" },
  { href: "/kanyadan", key: "nav.kanyadan" },
  { href: "/vyawastha-shulk", key: "nav.vyawastha" },
  { href: "/sahyog", key: "nav.sahyog" },
  { href: "/niyamawali", key: "nav.niyamawali" },
  { href: "/contact", key: "nav.contact" }
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [announce, setAnnounce] = useState(true);
  const [user, setUser] = useState(null);
  const { lang, t } = useLanguage();
  const pathname = usePathname();

  // localStorage is client-only — read after mount so SSR markup stays stable.
  useEffect(() => setUser(getStoredUser()), [pathname]);

  const isActive = (href) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const initial = (user?.name || "?").trim().charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-50 border-b border-ink/[0.08] bg-cream/85 shadow-[0_1px_20px_-8px_rgba(18,36,25,0.15)] backdrop-blur-md">
      {/* Row 1 — branding + utilities */}
      <div className="border-b border-ink/[0.06]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex min-w-0 items-center gap-2 sm:gap-3">
            <img
              src="/img/logo-aewa.jpg"
              alt={t("nav.orgName")}
              className="logo-round h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-ink/10 sm:h-12 sm:w-12"
            />
            <div className="min-w-0 leading-tight">
              <div className="line-clamp-2 font-serif text-[13px] font-bold leading-tight tracking-wide text-ink sm:text-sm md:text-base">
                {t("nav.orgName")}
              </div>
              <div className="truncate text-[10px] text-ink/50 sm:text-xs">{t("nav.orgNameHi")}</div>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <LanguageToggle />
            {user ? (
              <Link href="/dashboard" className="flex items-center gap-2" aria-label={t("nav.orgName")}>
                <span className="round-full flex h-8 w-8 shrink-0 items-center justify-center bg-saffron text-xs font-bold text-white">
                  {initial}
                </span>
                <span className="hidden leading-tight sm:block">
                  <span className="block text-sm font-semibold text-ink">{user.name}</span>
                  {user.membershipId && (
                    <span className="block font-mono text-[10px] text-ink/45">{user.membershipId}</span>
                  )}
                </span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="whitespace-nowrap rounded-lg border-2 border-saffron px-2.5 py-1 text-xs font-semibold text-saffron transition hover:bg-saffron hover:text-white sm:px-4 sm:py-1.5 sm:text-sm"
              >
                <span className="sm:hidden">{t("nav.login")}</span>
                <span className="hidden sm:inline">
                  {t("nav.login")} / {t("nav.register")}
                </span>
              </Link>
            )}
            <button
              className="text-ink xl:hidden"
              aria-label="Toggle menu"
              onClick={() => setOpen((o) => !o)}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Row 2 — primary navigation */}
      <div className="hidden border-b border-ink/[0.06] xl:block">
        <nav className="mx-auto flex max-w-7xl items-center gap-1 px-4 py-2.5 sm:px-6 lg:px-8">
          {LINK_KEYS.map((l) => {
            const active = isActive(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`flex items-center gap-1.5 whitespace-nowrap round-full px-3.5 py-2 text-xs font-semibold tracking-wide transition duration-200 ${
                  active ? "bg-saffron/10 text-saffron" : "text-ink/80 hover:bg-navy/5 hover:text-saffron"
                }`}
              >
                {active && <span className="h-1.5 w-1.5 rounded-full bg-saffron" />}
                {t(l.key)}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Mobile menu */}
      {open && (
        <nav className="flex flex-col gap-1 border-b border-ink/10 bg-cream/95 px-4 py-3 backdrop-blur-md xl:hidden">
          {LINK_KEYS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`round-lg px-3 py-2 text-sm font-semibold transition ${
                isActive(l.href) ? "bg-saffron/10 text-saffron" : "text-ink/80 hover:bg-navy/5"
              }`}
              onClick={() => setOpen(false)}
            >
              {t(l.key)}
            </Link>
          ))}
          <div className="mt-2 flex gap-2">
            {user ? (
              <Link href="/dashboard" className="btn-primary flex-1 py-2 text-center text-sm" onClick={() => setOpen(false)}>{user.name}</Link>
            ) : (
              <>
                <Link href="/login" className="round-full flex-1 border-2 border-ink px-4 py-2 text-center text-sm font-semibold text-ink" onClick={() => setOpen(false)}>{t("nav.login")}</Link>
                <Link href="/register" className="btn-primary flex-1 py-2 text-center text-sm" onClick={() => setOpen(false)}>{t("nav.register")}</Link>
              </>
            )}
          </div>
        </nav>
      )}

      {announce && (
        <div className="px-3 pb-1 pt-2 sm:px-4">
          <div className="relative mx-auto flex max-w-5xl items-center justify-center gap-2.5 round-xl bg-gradient-to-r from-gold via-[#f4b455] to-[#e79a26] px-12 py-3.5 text-xs font-bold text-ink shadow-card sm:text-sm">
            <span className="hidden shrink-0 items-center gap-1.5 round-full bg-ink/85 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-gold sm:inline-flex">
              <span className="h-1.5 w-1.5 round-full bg-gold motion-safe:animate-pulse" />
              {lang === "hi" ? "सूचना" : "Notice"}
            </span>
            <Link href="/register" className="text-center underline-offset-2 transition hover:underline">
              {t("nav.announcement")}
            </Link>
            <button
              type="button"
              onClick={() => setAnnounce(false)}
              aria-label={lang === "hi" ? "बंद करें" : "Close"}
              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center round-full text-ink/70 transition hover:bg-ink/10 hover:text-ink"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
