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
      {/* Hero — full-bleed photo with a solid amber content box (Naandi style) */}
      <section className="relative flex min-h-[540px] items-center overflow-hidden bg-navy text-white sm:min-h-[640px]">
        <SectionImageSlider section="hero" fill />
        <div aria-hidden="true" className="absolute inset-0 bg-black/15" />
        <div className="section relative w-full">
          <div className="max-w-lg bg-navy/70 p-8 shadow-xl backdrop-blur-sm sm:p-10">
            <h1 className="font-hero text-3xl font-extrabold leading-tight text-white sm:text-4xl lg:text-5xl">
              {t("home2.hero.heading1")} {t("home2.hero.heading2")} {t("home2.hero.heading3")}
            </h1>
            <p className="font-hi mt-5 leading-relaxed text-white/90">{t("home2.hero.text")}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/about" className="bg-white px-6 py-3 text-sm font-bold text-navy transition hover:brightness-95">
                {t("home2.hero.cta1")} →
              </Link>
              <Link href="/register" className="border-2 border-white px-6 py-3 text-sm font-bold text-white transition hover:bg-white hover:text-navy">
                {t("home2.hero.cta2")} →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* About — ditto of the "Shiksha ki Raksha" split-card layout */}
      <section className="bg-cream">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <div className="round-xl mt-[10px] overflow-hidden">
            <div className="grid lg:grid-cols-2 lg:items-stretch">
              <div className="relative min-h-[280px] lg:min-h-[440px]">
                <SectionImageSlider section="about" fallback="/img/we-believe.png" fill />
              </div>

              <div className="flex flex-col justify-center bg-[#d5eef6] p-8 sm:p-10 lg:p-12">
                <p className="text-xs font-bold uppercase tracking-widest text-[#3fa9c4]">{about.eyebrow}</p>
                <h2 className="mt-2 text-2xl font-extrabold leading-snug text-[#3fa9c4] sm:text-3xl">
                  {about.heading1} {about.heading2}
                </h2>
                <p className="font-hi mt-4 leading-relaxed text-navy/75">{about.text}</p>
                <div className="mt-6">
                  <Link
                    href="/about"
                    className="round-lg inline-block bg-[#3fa9c4] px-7 py-3 text-sm font-bold text-white transition hover:brightness-110"
                  >
                    {t("home2.about.more")}
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {ABOUT_PILLARS.map((p) => (
              <div key={p.title} className="text-center">
                <div className={`round-lg mx-auto flex h-12 w-12 items-center justify-center ${p.color}`}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    {p.icon}
                  </svg>
                </div>
                <p className="font-hi mt-2 text-xs font-semibold text-navy/70">{p.title}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Causes — story-card grid (Bal Raksha Bharat style), full-width white band */}
      <section className="w-full bg-white">
        <div className="px-4 py-10 sm:px-8 sm:py-14 lg:px-14 xl:px-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-green">{causes.eyebrow}</p>
              <h2 className="font-serif mt-2 text-3xl font-bold text-navy sm:text-4xl">{causes.heading}</h2>
            </div>
            <Link href={causes.viewAllHref} className="round-lg border border-green px-5 py-2 text-sm font-semibold text-green transition hover:bg-green hover:text-white">
              {causes.viewAll}
            </Link>
          </div>

          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {CAUSES.map((c) => (
            <div key={c.section} className="flex flex-col">
              <SectionImageSlider
                section={c.section}
                fallback={c.img}
                alt={c.title}
                aspectRatio="3/4"
                className="round-lg w-full"
              />
              <h3 className="font-serif mt-5 text-lg font-bold leading-snug text-rust sm:text-xl">{c.title}</h3>
              {c.desc && (
                <p className="font-hi mt-3 line-clamp-5 text-sm leading-relaxed text-navy/70">{c.desc}</p>
              )}
              <div className="mt-auto pt-5">
                <Link
                  href={c.href}
                  className="round-lg inline-block bg-navy/55 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-navy/75"
                >
                  {causes.readMore}
                </Link>
              </div>
            </div>
            ))}
          </div>
        </div>
      </section>

      {/* Impact — full-width band: heading + CTA left, inline stats right */}
      <section className="w-full bg-green/[0.07]">
        <div className="px-4 py-12 sm:px-8 sm:py-16 lg:px-14 xl:px-20">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:items-center lg:gap-16">
            <div>
              <h2 className="font-serif text-3xl font-extrabold uppercase leading-tight text-green sm:text-4xl">
                {t("home2.impact.heading")}
              </h2>
              <p className="font-hi mt-4 leading-relaxed text-navy/75">{t("home2.impact.sub")}</p>
              <Link
                href="/sahyog"
                className="round-lg mt-7 inline-block bg-green px-8 py-3 text-sm font-bold uppercase tracking-wide text-white transition hover:brightness-110"
              >
                {t("sahyogList.title")} →
              </Link>
            </div>
            <ImpactStats />
          </div>
        </div>
      </section>

      {/* Gallery / news coverage — renders only when items exist */}
      <Gallery />

      {/* Latest updates */}
      <section className="section bg-gold/[0.08]">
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

      {/* User type selector — full-width teal band (Bal Raksha Bharat style) */}
      <section className="w-full bg-[#3fa9c4] text-white">
        <div className="px-4 py-14 sm:px-8 sm:py-16 lg:px-14 xl:px-20">
          <h2 className="text-center text-2xl font-extrabold uppercase tracking-wide sm:text-3xl">
            {t("home.userType.heading")}
          </h2>
          <p className="font-hi mx-auto mt-4 max-w-2xl text-center leading-relaxed text-white/85">
            {t("home.userType.sub")}
          </p>
          <div className="mt-10">
            <CategoryStats />
          </div>
        </div>
      </section>

      {/* Campaign card */}
      <section className="bg-rose/[0.06]">
        <div className="section max-w-md">
          <HeroCampaignCard />
        </div>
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
