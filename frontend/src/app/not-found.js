"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/LanguageContext";

// Shown for any address the site doesn't have (Next.js renders this inside
// the normal header/footer). Bilingual, follows the site's language toggle.
const TEXT = {
  hi: {
    title: "यह पेज नहीं मिला",
    body: "आप जिस पेज को खोज रहे हैं वह मौजूद नहीं है, हटा दिया गया है, या पता गलत लिखा गया है।",
    home: "होम पेज पर जाएँ",
    or: "या इनमें से कोई चुनें",
    links: [
      ["/register", "सदस्य बनें"],
      ["/login", "लॉगिन"],
      ["/vyawastha-shulk", "व्यवस्था शुल्क"],
      ["/contact", "संपर्क करें"]
    ]
  },
  en: {
    title: "Page not found",
    body: "The page you're looking for doesn't exist, has been moved, or the address was typed incorrectly.",
    home: "Go to the home page",
    or: "or pick one of these",
    links: [
      ["/register", "Become a member"],
      ["/login", "Login"],
      ["/vyawastha-shulk", "Vyawastha Shulk"],
      ["/contact", "Contact us"]
    ]
  }
};

export default function NotFound() {
  const { lang } = useLanguage();
  const t = TEXT[lang] || TEXT.en;

  return (
    <div className="section flex justify-center">
      <div className="w-full max-w-xl text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/logo-aewa.jpg" alt="AEWA" className="logo-round mx-auto h-20 w-20 object-contain" />
        <p className="mt-6 text-6xl font-extrabold tracking-tight text-saffron sm:text-7xl">404</p>
        <h1 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">{t.title}</h1>
        <p className="mx-auto mt-3 max-w-md text-ink/60">{t.body}</p>

        <Link href="/" className="btn-primary mt-7 inline-block px-7 py-3">
          {t.home}
        </Link>

        <p className="mt-8 text-xs font-semibold uppercase tracking-wide text-ink/40">{t.or}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {t.links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className="round-full border border-green/30 bg-green/5 px-4 py-2 text-sm font-semibold text-green transition hover:bg-green/10"
            >
              {label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
