"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/lib/LanguageContext";

// Mobile-only bottom tab bar. Desktop keeps the top navbar.
const TABS = [
  {
    href: "/",
    hi: "होम",
    en: "Home",
    // house
    icon: "M3 10.5 12 4l9 6.5M5 9.5V20h14V9.5"
  },
  {
    href: "/about",
    hi: "हमारे बारे में",
    en: "About Us",
    // info
    icon: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M12 11v6M12 7.5h.01"
  },
  {
    href: "/register",
    hi: "रजिस्टर",
    en: "Register",
    // user +
    icon: "M16 21v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V21M9.5 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M22 11h-6"
  },
  {
    href: "/login",
    hi: "लॉगिन",
    en: "Login",
    // arrow into door
    icon: "M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"
  }
];

export default function BottomNav() {
  const pathname = usePathname();
  const { lang } = useLanguage();

  // Hide inside the admin/dashboard areas — they have their own chrome.
  if (pathname?.startsWith("/admin") || pathname?.startsWith("/dashboard")) return null;

  const isActive = (href) => (href === "/" ? pathname === "/" : pathname?.startsWith(href));

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-4 border-t border-white/10 bg-navy text-white sm:hidden">
      {TABS.map((tab) => {
        const active = isActive(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`flex flex-col items-center gap-1 px-1 py-2 text-center text-[11px] font-semibold leading-tight transition ${
              active ? "bg-gold text-navy" : "text-white/80"
            }`}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={tab.icon} />
            </svg>
            {lang === "hi" ? tab.hi : tab.en}
          </Link>
        );
      })}
    </nav>
  );
}
