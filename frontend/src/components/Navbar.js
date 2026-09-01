"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useLanguage } from "@/lib/LanguageContext";

const LINK_KEYS = [
  { href: "/", key: "nav.home" },
  { href: "/about", key: "nav.about" },
  { href: "/members", key: "nav.users" },
  { href: "/kanyadan", key: "nav.kanyadan" },
  { href: "/vyawastha-shulk", key: "nav.vyawastha" },
  { href: "/sahyog", key: "nav.sahyog" },
  { href: "/niyamawali", key: "nav.niyamawali" },
  { href: "/contact", key: "nav.contact" }
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [announce, setAnnounce] = useState(true);
  const { lang, toggleLang, t } = useLanguage();
  const pathname = usePathname();

  const isActive = (href) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur">
      {/* Row 1 — branding + utilities */}
      <div className="border-b border-navy/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex min-w-0 items-center gap-2 sm:gap-3">
            <img
              src="/img/logo-aewa.jpg"
              alt={t("nav.orgName")}
              className="logo-round h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-navy/10 sm:h-12 sm:w-12"
            />
            <div className="min-w-0 leading-tight">
              <div className="line-clamp-2 font-serif text-[13px] font-bold leading-tight tracking-wide text-navy sm:text-sm md:text-base">
                {t("nav.orgName")}
              </div>
              <div className="truncate text-[10px] text-navy/50 sm:text-xs">{t("nav.orgNameHi")}</div>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Toggle language"
              className="flex items-center rounded-full border border-navy/20 text-xs font-bold"
            >
              <span className={`rounded-full px-2.5 py-1.5 transition ${lang === "hi" ? "bg-navy text-white" : "text-navy/60"}`}>हिं</span>
              <span className={`rounded-full px-2.5 py-1.5 transition ${lang === "en" ? "bg-navy text-white" : "text-navy/60"}`}>EN</span>
            </button>
            <Link
              href="/login"
              className="whitespace-nowrap rounded-lg border-2 border-saffron px-2.5 py-1 text-xs font-semibold text-saffron transition hover:bg-saffron hover:text-white sm:px-4 sm:py-1.5 sm:text-sm"
            >
              <span className="sm:hidden">{t("nav.login")}</span>
              <span className="hidden sm:inline">
                {t("nav.login")} / {t("nav.register")}
              </span>
            </Link>
            <button
              className="text-navy xl:hidden"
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
      <div className="hidden border-b border-navy/10 xl:block">
        <nav className="mx-auto flex max-w-7xl items-center gap-1 px-4 py-2.5 sm:px-6 lg:px-8">
          {LINK_KEYS.map((l) => {
            const active = isActive(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 text-xs font-semibold tracking-wide transition ${
                  active ? "text-saffron" : "text-navy/80 hover:bg-navy/5 hover:text-saffron"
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
        <nav className="flex flex-col gap-1 border-b border-navy/10 bg-white px-4 py-3 xl:hidden">
          {LINK_KEYS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-md px-3 py-2 text-sm font-semibold ${
                isActive(l.href) ? "bg-saffron/10 text-saffron" : "text-navy/80 hover:bg-navy/5"
              }`}
              onClick={() => setOpen(false)}
            >
              {t(l.key)}
            </Link>
          ))}
          <div className="mt-2 flex gap-2">
            <Link href="/login" className="flex-1 rounded-lg border-2 border-navy px-4 py-2 text-center text-sm font-semibold text-navy" onClick={() => setOpen(false)}>{t("nav.login")}</Link>
            <Link href="/register" className="flex-1 rounded-lg bg-saffron px-4 py-2 text-center text-sm font-semibold text-white" onClick={() => setOpen(false)}>{t("nav.register")}</Link>
          </div>
        </nav>
      )}

      {announce && (
        <div className="flex items-center justify-center gap-2 bg-rust px-4 py-2 text-xs font-semibold text-white sm:text-sm">
          <Link href="/register" className="text-center transition hover:brightness-95">
            {t("nav.announcement")}
          </Link>
          <button
            type="button"
            onClick={() => setAnnounce(false)}
            aria-label={lang === "hi" ? "बंद करें" : "Close"}
            className="shrink-0 leading-none text-white/80 transition hover:text-white"
          >
            ✕
          </button>
        </div>
      )}
    </header>
  );
}
