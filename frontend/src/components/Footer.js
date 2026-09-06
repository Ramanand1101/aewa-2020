"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/LanguageContext";

/* ------------------------------------------------------------------ */
/*  "Join the movement" CTA band — a green painted block with torn      */
/*  brush edges top and bottom (feTurbulence displacement on a white    */
/*  strip), centred kicker pill + two-tone headline + two pill CTAs.    */
/* ------------------------------------------------------------------ */
function BrushEdge({ position, seed }) {
  const id = `brush-${position}-${seed}`;
  return (
    <svg
      className={`pointer-events-none absolute inset-x-0 ${position === "top" ? "-top-px" : "-bottom-px"} h-12 w-full sm:h-16`}
      viewBox="0 0 1440 64"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <filter id={id} x="-5%" y="-60%" width="110%" height="220%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.045" numOctaves="3" seed={seed} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="38" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <rect
        x="-40"
        y={position === "top" ? "-46" : "34"}
        width="1520"
        height="80"
        fill="#fcfcfa"
        filter={`url(#${id})`}
      />
    </svg>
  );
}

function JoinBand() {
  const { t } = useLanguage();
  return (
    <section className="relative isolate overflow-hidden bg-green">
      <BrushEdge position="top" seed="7" />
      <BrushEdge position="bottom" seed="21" />
      <div className="relative mx-auto flex max-w-3xl flex-col items-center gap-6 px-4 py-24 text-center sm:py-28">
        <span className="round-full inline-flex items-center bg-navy px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-white">
          {t("footer.joinKicker")}
        </span>
        <h2 className="font-hero flex flex-col text-3xl font-extrabold leading-[1.12] text-white sm:text-5xl">
          <span>{t("footer.joinHeading1")}</span>
          <span className="font-hi italic text-honey sm:text-[0.92em]">{t("footer.joinHeading2")}</span>
        </h2>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/register"
            className="round-full bg-gold px-6 py-2.5 text-sm font-bold text-navy shadow-card transition duration-200 hover:-translate-y-0.5 hover:bg-[#e79a26] hover:shadow-lifted"
          >
            {t("footer.joinCta1")}
          </Link>
          <Link
            href="/contact"
            className="round-full border-2 border-white/85 px-6 py-2.5 text-sm font-bold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-white hover:text-navy"
          >
            {t("footer.joinCta2")} ›
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const SOCIALS = [
  {
    label: "Facebook",
    href: "https://www.facebook.com/AEWASKT/",
    path: "M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.51 1.5-3.9 3.79-3.9 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12Z"
  },
  {
    label: "Kutumb",
    href: "https://kutumb.app/agri-emp-ass-a-i-w?slug=ca9009949cd6&ref=5NSM8&screen=id_card_toolbar",
    path: "M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3Zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3Zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5Zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5Z"
  }
];

export default function Footer() {
  const { t } = useLanguage();
  const year = new Date().getFullYear();

  const linkCls = "text-navy/70 transition hover:text-saffron";

  return (
    <footer className="bg-cream text-navy">
      <JoinBand />

      <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-14 sm:px-6 lg:flex-row lg:items-start lg:justify-between lg:gap-16 lg:px-8">
        {/* Brand + description + socials */}
        <div className="flex max-w-md flex-col items-start gap-3">
          <img
            src="/img/logo-aewa.jpg"
            alt={t("nav.orgName")}
            className="logo-round h-16 w-16 rounded-full object-cover ring-1 ring-navy/10"
          />
          <p className="text-sm font-semibold text-navy/70">Agriculture Employee Association (AEWA)</p>

          <p className="font-hi text-sm leading-relaxed text-navy/60">
            एवा (AEWA) का उद्देश्य कृषि व्यापार करने वाली कम्पनियों में कार्यरत सदस्यों के हितों का संरक्षण एवं संवर्धन करना है।
          </p>
          <p className="text-sm leading-relaxed text-navy/55">
            AEWA works to protect and promote the interests of members employed in agri-business companies.
          </p>

          <div className="mt-2 text-xs font-bold uppercase tracking-widest text-navy/50">
            {t("footer.followUs")}
          </div>
          <div className="flex items-center gap-3">
            {SOCIALS.map((s) => (
              <a
                key={s.label}
                href={s.href}
                aria-label={s.label}
                target={s.href.startsWith("http") ? "_blank" : undefined}
                rel={s.href.startsWith("http") ? "noopener noreferrer" : undefined}
                className="flex h-9 w-9 items-center justify-center round-full bg-white text-saffron shadow-sm ring-1 ring-navy/10 transition hover:bg-green hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                  <path d={s.path} />
                </svg>
              </a>
            ))}
          </div>
        </div>

        {/* Link columns */}
        <nav className="flex flex-wrap gap-x-12 gap-y-10 sm:gap-x-20">
          <div className="flex min-w-[140px] flex-col gap-3">
            <div className="font-serif text-xs font-bold uppercase tracking-widest text-navy">
              {t("footer.quickLinks")}
            </div>
            <Link href="/about" className={linkCls}>{t("footer.aboutUs")}</Link>
            <Link href="/niyamawali" className={linkCls}>{t("footer.niyamawali")}</Link>
            <Link href="/register" className={linkCls}>{t("footer.register")}</Link>
          </div>

          <div className="flex min-w-[140px] flex-col gap-3">
            <div className="font-serif text-xs font-bold uppercase tracking-widest text-navy">
              {t("footer.more")}
            </div>
            <Link href="/kanyadan" className={linkCls}>{t("footer.kanyadanYojana")}</Link>
            <Link href="/vyawastha-shulk" className={linkCls}>{t("footer.vyawasthaShulk")}</Link>
            <Link href="/login" className={linkCls}>{t("footer.districtLogin")}</Link>
          </div>
        </nav>
      </div>

      {/* bottom bar */}
      <div className="border-t border-navy/10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-4 text-center text-xs text-navy/50 sm:flex-row sm:text-left sm:px-6 lg:px-8">
          <span>{t("footer.charityLine")}</span>
          <span>{t("footer.copyright").replace("{year}", year)}</span>
        </div>
      </div>
    </footer>
  );
}
