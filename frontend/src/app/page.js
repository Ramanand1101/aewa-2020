"use client";

import Link from "next/link";
import CategoryStats from "@/components/CategoryStats";
import ImpactStats from "@/components/ImpactStats";
import HeroCampaignCard from "@/components/HeroCampaignCard";
import SectionImageSlider from "@/components/SectionImageSlider";
import LatestUpdates from "@/components/LatestUpdates";
import Gallery from "@/components/Gallery";
import { useLanguage } from "@/lib/LanguageContext";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export default function HomePage() {
  const { t, lang } = useLanguage();
  const [homeContent, setHomeContent] = useState(null);

  useEffect(() => {
    apiFetch("/api/home-content")
      .then((d) => setHomeContent(d.content))
      .catch(() => {});
  }, []);

  const suffix = lang === "hi" ? "Hi" : "En";
  const hc = (key) => homeContent && homeContent[`${key}${suffix}`];
  const about = {
    eyebrow: hc("aboutEyebrow") || t("home2.about.eyebrow"),
    heading1: hc("aboutHeading1") || t("home2.about.heading1"),
    heading2: hc("aboutHeading2") || t("home2.about.heading2"),
    text: hc("aboutText") || t("home.welcome.text")
  };
  const causes = {
    eyebrow: hc("causesEyebrow") || t("home2.causes.eyebrow"),
    heading: hc("causesHeading") || t("home2.causes.heading"),
    viewAll: hc("causesViewAll") || t("home2.causes.viewAll"),
    viewAllHref: (homeContent && homeContent.causesViewAllHref) || "/about",
    tag: hc("causesTag") || t("home2.causes.tag"),
    readMore: hc("causesReadMore") || t("home2.causes.readMoreBtn")
  };

  const ABOUT_PILLARS = [
    {
      title: t("home.programs.p1.title"),
      color: "bg-green/10 text-green",
      // shield + check — protection / assistance
      icon: <><path d="M12 3l7 3v5c0 4.6-3.1 8.3-7 10-3.9-1.7-7-5.4-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></>
    },
    {
      title: t("home.programs.p2.title"),
      color: "bg-rose/10 text-rose",
      // heart — kanyadan
      icon: <path d="M12 20s-6.5-4.2-9-8.2C1.4 9 2.7 5.7 6 5.7c1.9 0 3.2 1 4 2.1.8-1.1 2.1-2.1 4-2.1 3.3 0 4.6 3.3 3 6.1-2.5 4-9 8.2-9 8.2z" />
    },
    {
      title: t("home.programs.p3.title"),
      color: "bg-gold/10 text-gold",
      // medical cross — medical assistance
      icon: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8v8M8 12h8" /></>
    },
    {
      title: t("home.programs.p4.title"),
      color: "bg-sky/10 text-sky",
      // id card — membership
      icon: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="11" r="2" /><path d="M13 10h5M13 14h5M5.5 16c.6-1.6 4.4-1.6 5 0" /></>
    }
  ];

  const cause = (n, pKey, img, defHref) => ({
    section: `cause${n}`,
    title: hc(`cause${n}Title`) || t(`home.programs.${pKey}.title`),
    desc: hc(`cause${n}Desc`) || t(`home.programs.${pKey}.desc`),
    href: (homeContent && homeContent[`cause${n}Href`]) || defHref,
    img
  });
  const CAUSES = [
    cause(1, "p1", "/img/sudden-death-assistance.png", "/about"),
    cause(2, "p2", "/img/kanyadan-yojana.png", "/kanyadan"),
    cause(3, "p3", "/img/medical-assistance.png", "/about"),
    cause(4, "p4", "/img/vyawastha-shulk-membership.png", "/vyawastha-shulk")
  ];

  return (
    <div>
      {/* Hero — dark faded text panel on the left, photo on the right */}
      <section className="bg-navy text-white">
        <div className="grid lg:grid-cols-2">
          {/* Left: dark faded panel */}
          <div className="relative flex items-center overflow-hidden bg-navy">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.06] [background:repeating-linear-gradient(45deg,#fff_0_2px,transparent_2px_26px)]"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-black/30 via-transparent to-black/40" />
            <div className="section relative w-full py-14 lg:py-24">
              <h1 className="font-hero text-4xl font-extrabold leading-[1.12] sm:text-5xl lg:text-[3.5rem]">
                <span className="block">{t("home2.hero.heading1")}</span>
                <span className="block">{t("home2.hero.heading2")}</span>
                <span className="block">
                  {t("home2.hero.heading3")
                    .split(" ")
                    .map((w, i) => (
                      <span key={i} className={i % 2 ? "text-white" : "text-gold"}>
                        {w}{" "}
                      </span>
                    ))}
                </span>
              </h1>
              <p className="font-hi mt-5 max-w-md text-white/85">{t("home2.hero.text")}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/about" className="bg-green px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:brightness-95">
                  {t("home2.hero.cta1")} →
                </Link>
                <Link href="/register" className="bg-white px-6 py-3 text-sm font-bold text-navy shadow-sm transition hover:brightness-95">
                  {t("home2.hero.cta2")} →
                </Link>
              </div>
              <div className="mt-10 flex items-center gap-3">
                <div className="flex -space-x-3">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-9 w-9 rounded-full border-2 border-navy bg-white/20" />
                  ))}
                </div>
                <div className="text-sm">
                  <p className="font-semibold">{t("home2.hero.supportersLabel")}</p>
                  <p className="text-white/60">{t("home2.hero.supportersSub")}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right: photo only */}
          <div className="relative min-h-[260px] bg-navy sm:min-h-[360px] lg:min-h-full">
            <SectionImageSlider section="hero" fill />
            {/* soft fade where the photo meets the dark panel */}
            <div aria-hidden="true" className="absolute inset-y-0 left-0 hidden w-24 bg-gradient-to-r from-navy to-transparent lg:block" />
          </div>
        </div>
      </section>

      {/* About */}
      <section className="section">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <SectionImageSlider section="about" fallback="/img/we-believe.png" className="rounded-2xl shadow-md" aspectRatio="4/3" />
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-green">{about.eyebrow}</p>
            <h2 className="font-serif mt-3 text-3xl font-bold leading-tight text-navy sm:text-4xl">
              {about.heading1} <span className="text-green">{about.heading2}</span>
            </h2>
            <p className="font-hi mt-5 leading-relaxed text-navy/70">{about.text}</p>

            <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {ABOUT_PILLARS.map((p) => (
                <div key={p.title} className="text-center">
                  <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${p.color}`}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      {p.icon}
                    </svg>
                  </div>
                  <p className="font-hi mt-2 text-xs font-semibold text-navy/70">{p.title}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Causes grid */}
      <section className="section bg-cream">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-green">{causes.eyebrow}</p>
            <h2 className="font-serif mt-2 text-3xl font-bold text-navy sm:text-4xl">{causes.heading}</h2>
          </div>
          <Link href={causes.viewAllHref} className="rounded-full border border-green px-5 py-2 text-sm font-semibold text-green transition hover:bg-green hover:text-white">
            {causes.viewAll}
          </Link>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {CAUSES.map((c) => (
            <div key={c.section} className="group relative h-[280px] overflow-hidden shadow-lg sm:h-[320px] lg:h-[360px]">
              <SectionImageSlider section={c.section} fallback={c.img} alt={c.title} fill />
              <div className="absolute inset-0 bg-navy/60" />
              <div className="absolute inset-0 flex flex-col items-center px-6 pt-10 text-center text-white">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{causes.tag}</p>
                <h3 className="font-serif mt-4 text-2xl font-bold leading-tight sm:text-3xl">{c.title}</h3>
                {c.desc && <p className="font-hi mt-3 line-clamp-4 text-sm leading-relaxed text-white/85">{c.desc}</p>}
              </div>
              <Link
                href={c.href}
                className="absolute bottom-10 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border-2 border-white px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-white hover:text-navy"
              >
                {causes.readMore}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Impact band */}
      <section className="relative overflow-hidden bg-green/5">
        <img src="/img/impact-banner.png" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="section relative">
          <h2 className="font-serif text-center text-2xl font-bold text-navy sm:text-3xl">{t("home2.impact.heading")}</h2>
          <div className="mt-10">
            <ImpactStats />
          </div>
        </div>
      </section>

      {/* Gallery / news coverage — renders only when items exist */}
      <Gallery />

      {/* Latest updates */}
      <section className="section bg-cream">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-serif text-3xl font-bold text-navy">{t("home2.updates.heading")}</h2>
        </div>
        <div className="mt-8">
          <LatestUpdates />
        </div>
      </section>

      {/* Network band (replaces fabricated partner logos) */}
      <section className="section">
        <div className="rounded-2xl bg-navy p-10 text-center sm:p-14">
          <p className="text-xs font-bold uppercase tracking-widest text-gold">{t("home2.network.eyebrow")}</p>
          <h2 className="font-serif mt-3 text-2xl font-bold text-white sm:text-3xl">{t("home2.network.heading")}</h2>
          <p className="font-hi mx-auto mt-3 max-w-xl text-white/70">{t("home2.network.text")}</p>
        </div>
      </section>

      {/* User type selector — kept, real functionality */}
      <section className="section">
        <h2 className="font-serif text-center text-2xl font-bold text-navy sm:text-3xl">{t("home.userType.heading")}</h2>
        <div className="mt-8">
          <CategoryStats />
        </div>
      </section>

      {/* Campaign card */}
      <section className="section max-w-md">
        <HeroCampaignCard />
      </section>

      {/* CTA banner */}
      <section className="bg-rust">
        <div className="section flex flex-col items-center justify-between gap-5 text-center sm:flex-row sm:text-left">
          <div>
            <h3 className="font-serif text-xl font-bold text-white">{t("home2.cta.heading")}</h3>
            <p className="font-hi mt-1 text-sm text-white/90">{t("home2.cta.text")}</p>
          </div>
          <Link href="/register" className="shrink-0 rounded-lg bg-white px-6 py-3 text-sm font-bold text-navy shadow-sm transition hover:brightness-95">
            {t("home2.cta.button")} →
          </Link>
        </div>
      </section>
    </div>
  );
}
