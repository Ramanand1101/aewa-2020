"use client";

import { useLanguage } from "@/lib/LanguageContext";

// Canonical हिं / EN pill toggle used sitewide (navbar, member panel, admin).
// Uses `round-full` (not Tailwind's `rounded-full`) because the global flat
// rule in globals.css zeroes out every border-radius except the `.round-*`
// opt-ins.
export default function LanguageToggle({ className = "" }) {
  const { lang, toggleLang } = useLanguage();
  return (
    <button
      type="button"
      onClick={toggleLang}
      aria-label="Toggle language"
      className={`round-full flex items-center border border-navy/20 text-xs font-bold ${className}`}
    >
      <span className={`round-full px-2.5 py-1.5 transition ${lang === "hi" ? "bg-navy text-white" : "text-navy/60"}`}>हिं</span>
      <span className={`round-full px-2.5 py-1.5 transition ${lang === "en" ? "bg-navy text-white" : "text-navy/60"}`}>EN</span>
    </button>
  );
}
