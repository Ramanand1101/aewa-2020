"use client";

import Link from "next/link";
import CategoryStats from "@/components/CategoryStats";
import ImpactStats from "@/components/ImpactStats";
import HeroCampaignCard from "@/components/HeroCampaignCard";
import SectionImageSlider from "@/components/SectionImageSlider";
import LatestUpdates from "@/components/LatestUpdates";
import Gallery from "@/components/Gallery";
import AwarenessSection from "@/components/AwarenessSection";
import BrushEdge from "@/components/BrushEdge";
import IndiaMap, { stateIdsFromNames } from "@/components/IndiaMap";
import { useLanguage } from "@/lib/LanguageContext";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import RemoteImage from "@/components/RemoteImage";
import { KANYADAN_ENABLED } from "@/lib/features";

const HERO_FEATURE_ICONS = {
  // shield + check — financial security
  shield: <><path d="M12 3l7 3v5c0 4.6-3.1 8.3-7 10-3.9-1.7-7-5.4-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></>,
  // heart — care in difficult times
  heart: <path d="M12 20s-6.5-4.2-9-8.2C1.4 9 2.7 5.7 6 5.7c1.9 0 3.2 1 4 2.1.8-1.1 2.1-2.1 4-2.1 3.3 0 4.6 3.3 3 6.1-2.5 4-9 8.2-9 8.2z" />,
  // people — a stronger community
  people: <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M14.5 14.3c2.5.4 4.5 2.4 4.5 5.7" /></>,
  // leaf — agricultural community
  leaf: <path d="M5 19c8 0 14-6 14-14 0 0-11-2-14 5C2 15 5 19 5 19zM5 19c2-4 5-7 9-9" />,
  // handshake — rights & dignity
  handshake: <><path d="M11 17l2 2a1 1 0 0 0 3-3" /><path d="M14 14l2.5 2.5a1 1 0 0 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4" /><path d="M21 3l1 11h-2" /><path d="M3 3L2 14l6.5 6.5a1 1 0 1 0 3-3" /><path d="M3 4h8" /></>
};

function HeroFeatureCard({ icon, color, title, desc }) {
  return (
    <div className="round-xl flex items-center gap-3 bg-white p-5 text-left shadow-card">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center round-full text-white ${color}`}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {icon}
        </svg>
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold leading-tight text-ink">{title}</p>
        <p className="text-xs leading-snug text-ink/55">{desc}</p>
      </div>
    </div>
  );
}

function HeroStat({ icon, value, label }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center round-full bg-white/10 text-white">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {icon}
        </svg>
      </span>
      <div className="min-w-0 leading-tight">
        <p className="text-lg font-extrabold text-white sm:text-xl">{value}</p>
        <p className="text-xs text-white/60">{label}</p>
      </div>
    </div>
  );
}

const NETWORK_BASE_STATES = ["up", "br", "mp", "rj", "hr", "pb", "ut", "ct", "jh"];

export default function HomePage() {
  const { t, lang } = useLanguage();
  const [homeContent, setHomeContent] = useState(null);
  const [memberCount, setMemberCount] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [dbStates, setDbStates] = useState([]);

  useEffect(() => {
    apiFetch("/api/home-content")
      .then((d) => setHomeContent(d.content))
      .catch(() => {});
    apiFetch("/api/stats")
      .then((d) => setMemberCount(d.total))
      .catch(() => {});
    apiFetch("/api/campaigns")
      .then((d) => setCampaigns(d.campaigns || []))
      .catch(() => {});
    apiFetch("/api/locations/states")
      .then((d) => setDbStates(d.states || []))
      .catch(() => {});
  }, []);

  // Every state that has districts in the DB lights up on the map, so adding a
  // new state's districts in admin is all it takes. The original 9 stay as a
  // floor (Punjab has a team but no District rows yet).
  const networkStates = [...new Set([...NETWORK_BASE_STATES, ...stateIdsFromNames(dbStates)])];

  async function installApp() {
    const e = typeof window !== "undefined" && window.__aewaInstallPrompt;
    if (!e) return;
    e.prompt();
    try {
      await e.userChoice;
    } catch {}
    window.__aewaInstallPrompt = null;
  }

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
      color: "bg-green/15 text-ink",
      // shield + check — protection / assistance
      icon: <><path d="M12 3l7 3v5c0 4.6-3.1 8.3-7 10-3.9-1.7-7-5.4-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></>
    },
    KANYADAN_ENABLED && {
      title: t("home.programs.p2.title"),
      color: "bg-gold/20 text-ink",
      // heart — kanyadan
      icon: <path d="M12 20s-6.5-4.2-9-8.2C1.4 9 2.7 5.7 6 5.7c1.9 0 3.2 1 4 2.1.8-1.1 2.1-2.1 4-2.1 3.3 0 4.6 3.3 3 6.1-2.5 4-9 8.2-9 8.2z" />
    },
    {
      title: t("home.programs.p3.title"),
      color: "bg-green/15 text-ink",
      // medical cross — medical assistance
      icon: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8v8M8 12h8" /></>
    },
    {
      title: t("home.programs.p4.title"),
      color: "bg-gold/20 text-ink",
      // id card — membership
      icon: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="11" r="2" /><path d="M13 10h5M13 14h5M5.5 16c.6-1.6 4.4-1.6 5 0" /></>
    }
  ].filter(Boolean);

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
  ].filter((c) => KANYADAN_ENABLED || c.href !== "/kanyadan");

  return (
    <div>
      {/* Hero — wavy-bottom photo with a floating badge, centered heading,
          feature cards + app-install card, and a stats bar */}
      <section className="relative overflow-hidden bg-cream">
        <svg width="0" height="0" className="absolute">
          <clipPath id="hero-wave" clipPathUnits="objectBoundingBox">
            <path d="M0,0 H1 V0.8 C0.75,1 0.25,0.65 0,0.9 Z" />
          </clipPath>
        </svg>

        <div className="relative">
          {/* On phones the whole photo is shown (object-contain) so nobody at
              the edges is cropped; the pale background fills any small bands.
              From sm up it's the full-bleed cover banner as designed. */}
          <div className="relative h-[320px] bg-mist sm:h-[480px] lg:h-[600px] sm:bg-transparent" style={{ clipPath: "url(#hero-wave)" }}>
            <SectionImageSlider section="hero" fill imgClassName="object-contain sm:object-cover" />
            <div aria-hidden="true" className="absolute inset-0 bg-transparent sm:bg-ink/15" />
          </div>

          {/* On phones this sits as a normal block below the photo so it never
              covers the slider; from sm up it floats over the photo's edge. */}
          <div className="round-xl relative mx-4 mt-3 flex items-center gap-3 bg-ink px-5 py-4 text-white shadow-lifted sm:absolute sm:bottom-6 sm:right-10 sm:mx-0 sm:mt-0 sm:max-w-sm">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center round-full bg-white/15">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {HERO_FEATURE_ICONS.people}
              </svg>
            </span>
            <div className="min-w-0">
              <p className="text-base font-bold leading-tight">{t("home2.hero.badgeTitle")}</p>
              <p className="text-xs leading-snug text-white/70">{t("home2.hero.badgeSub")}</p>
            </div>
          </div>
        </div>

        <div className="section-wide relative text-center">
          <span className="round-full inline-flex items-center gap-2 bg-saffron/10 px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-saffron">
            {t("nav.orgName")}
          </span>
          <h1 className="font-hero mt-5 text-5xl font-extrabold leading-[1.1] text-ink sm:text-6xl lg:text-7xl">
            {t("home2.hero.heading1")} {t("home2.hero.heading2")}
            <br />
            <span className="text-saffron">{t("home2.hero.heading3")}</span>
          </h1>
          <p className="font-hi mx-auto mt-6 max-w-xl text-base leading-relaxed text-ink/65">{t("home2.hero.text")}</p>

          <div className="mx-auto mt-10 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <HeroFeatureCard icon={HERO_FEATURE_ICONS.shield} color="bg-saffron" title={t("home2.hero.f1Title")} desc={t("home2.hero.f1Desc")} />
            <HeroFeatureCard icon={HERO_FEATURE_ICONS.people} color="bg-gold" title={t("home2.hero.f2Title")} desc={t("home2.hero.f2Desc")} />
            <HeroFeatureCard icon={HERO_FEATURE_ICONS.handshake} color="bg-saffron" title={t("home2.hero.f3Title")} desc={t("home2.hero.f3Desc")} />

            <div className="round-xl flex items-center gap-3 bg-ink p-5 text-left text-white shadow-card">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center round-full bg-white/15">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3l4 4h-3v9h-2V7H8l4-4zM5 19h14v2H5z" />
                </svg>
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight">{t("home2.hero.installTitle")}</p>
                <p className="mt-0.5 text-xs leading-snug text-white/70">{t("home2.hero.installText")}</p>
                <button onClick={installApp} className="mt-1.5 text-xs font-bold text-gold hover:underline">
                  {t("home2.hero.installBtn")} →
                </button>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/about" className="round-full bg-saffron px-7 py-3 text-sm font-bold text-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lifted">
              {t("home2.hero.cta1")} →
            </Link>
            <Link href="/register" className="round-full border-2 border-ink/20 px-7 py-3 text-sm font-bold text-ink transition duration-200 hover:-translate-y-0.5 hover:bg-ink hover:text-white">
              {t("home2.hero.cta2")} →
            </Link>
          </div>
        </div>

        {/* Stats bar */}
        <div className="mt-12 bg-ink py-6">
          <div className="section-wide flex flex-wrap items-center justify-center gap-x-10 gap-y-5 sm:justify-between">
            <HeroStat icon={HERO_FEATURE_ICONS.people} value={memberCount != null ? `${memberCount.toLocaleString("en-IN")}+` : "…"} label={t("home2.hero.statMembers")} />
            <HeroStat icon={HERO_FEATURE_ICONS.shield} value="100%" label={t("home2.hero.statTransparent")} />
            <HeroStat icon={HERO_FEATURE_ICONS.heart} value={t("home2.hero.statSupport")} label={t("home2.hero.statSupportSub")} />
            <HeroStat icon={HERO_FEATURE_ICONS.leaf} value={t("home2.hero.statStronger")} label={t("home2.hero.statStrongerSub")} />
            <p className="font-hi hidden text-sm italic text-white/50 lg:block">{t("home2.hero.statTagline")}</p>
          </div>
        </div>
      </section>

      {/* Active donation campaigns — admin-created via /admin/campaigns; only
          renders once at least one is active, so it's invisible until used.
          Placed right after the hero (highest-priority, time-sensitive asks).
          Compact card size regardless of count — a single campaign should
          look like a card, not take over the page as a second hero. */}
      {campaigns.length > 0 && (
        <section className="w-full border-y-4 border-[#F0A93E] bg-[#9E1B1B]">
          <div className="section-wide">
            <span className="inline-flex items-center gap-2.5 rounded-full bg-white/15 px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-white">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
              </span>
              {t("campaigns.homeTitle")}
            </span>
            <h2 className="font-serif mt-4 text-3xl font-bold text-white sm:text-4xl">{t("campaigns.homeTitle")}</h2>
            <p className="font-hi mt-3 max-w-2xl text-white/70">{t("campaigns.homeSubtitle")}</p>

            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {campaigns.map((c) => {
                const pct = c.targetAmount ? Math.min(100, Math.round((c.raisedAmount / c.targetAmount) * 100)) : null;
                return (
                  <div key={c._id} className="round-2xl flex max-w-sm flex-col overflow-hidden bg-white shadow-card">
                    {c.imageUrl && (
                      <RemoteImage src={c.imageUrl} width={640} className="h-40 w-full bg-mist object-contain" />
                    )}
                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="font-serif text-lg font-bold text-ink">{c.title}</h3>
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink/65">{c.description}</p>
                      <div className="mt-4">
                        <p className="text-2xl font-extrabold text-[#C9761B]">
                          ₹{Number(c.raisedAmount || 0).toLocaleString("en-IN")}
                          {c.targetAmount ? <span className="text-base font-bold text-ink/50"> / ₹{Number(c.targetAmount).toLocaleString("en-IN")}</span> : ""}
                        </p>
                        {pct !== null && (
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10">
                            <div className="h-full rounded-full bg-[#9E1B1B]" style={{ width: `${pct}%` }} />
                          </div>
                        )}
                      </div>
                      <Link
                        href={`/donate/${c._id}`}
                        className="round-full mt-4 inline-flex items-center justify-center gap-2 bg-[#9E1B1B] px-5 py-2.5 text-sm font-semibold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-[#7f1515] hover:shadow-lifted"
                      >
                        {t("campaigns.donateNow")} <span aria-hidden>→</span>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* About — ditto of the "Shiksha ki Raksha" split-card layout */}
      <section className="bg-cream">
        <div className="section-wide">
          <div className="round-2xl mt-[10px] overflow-hidden border border-ink/[0.08] shadow-lifted">
            <div className="grid lg:grid-cols-2 lg:items-stretch">
              <div className="relative min-h-[280px] lg:min-h-[440px]">
                <SectionImageSlider section="about" fallback="/img/we-believe.png" fill />
              </div>

              <div className="band-mist flex flex-col items-center justify-center p-8 text-center sm:p-10 lg:p-12">
                <span className="eyebrow text-saffron">{about.eyebrow}</span>
                <h2 className="mt-3 text-2xl font-extrabold leading-snug text-ink sm:text-3xl">
                  {about.heading1} {about.heading2}
                </h2>
                <p className="font-hi mt-4 leading-relaxed text-ink/75">{about.text}</p>
                <div className="mt-6">
                  <Link href="/about" className="btn-primary px-7 py-3 text-sm">
                    {t("home2.about.more")}
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <div className={`mt-12 grid grid-cols-2 gap-5 lg:gap-6 ${ABOUT_PILLARS.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-4"}`}>
            {ABOUT_PILLARS.map((p) => (
              <div key={p.title} className="card card-hover flex min-h-[180px] flex-col items-center justify-center gap-4 py-8 text-center">
                <div className={`round-2xl flex h-16 w-16 items-center justify-center ${p.color}`}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    {p.icon}
                  </svg>
                </div>
                <p className="font-hi text-sm font-semibold text-ink/75">{p.title}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Causes — story-card grid (Bal Raksha Bharat style), full-width white band */}
      <section className="w-full bg-white">
        <div className="section-wide">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="eyebrow text-saffron">{causes.eyebrow}</span>
              <h2 className="font-serif mt-3 text-3xl font-bold text-ink sm:text-4xl">{causes.heading}</h2>
            </div>
            <Link href={causes.viewAllHref} className="round-full border-2 border-ink px-5 py-2 text-sm font-semibold text-ink transition duration-200 hover:bg-navy hover:text-white">
              {causes.viewAll}
            </Link>
          </div>

          <div className={`mt-12 grid gap-10 sm:grid-cols-2 lg:gap-12 ${CAUSES.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
            {CAUSES.map((c) => (
            <div key={c.section} className="group flex flex-col">
              <div className="round-2xl overflow-hidden shadow-card transition duration-300 group-hover:-translate-y-1 group-hover:shadow-lifted">
                <SectionImageSlider
                  section={c.section}
                  fallback={c.img}
                  alt={c.title}
                  aspectRatio="3/4"
                  className="w-full transition duration-500 group-hover:scale-[1.04]"
                />
              </div>
              <h3 className="font-serif mt-6 text-xl font-bold leading-snug text-ink sm:text-2xl">{c.title}</h3>
              {c.desc && (
                <p className="font-hi mt-3 line-clamp-5 text-sm leading-relaxed text-ink/70">{c.desc}</p>
              )}
              <div className="mt-auto pt-6">
                <Link
                  href={c.href}
                  className="round-full inline-flex items-center gap-1.5 bg-navy px-6 py-2.5 text-sm font-semibold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-navy/85 hover:shadow-lifted"
                >
                  {causes.readMore} <span aria-hidden>→</span>
                </Link>
              </div>
            </div>
            ))}
          </div>
        </div>
      </section>

      {/* Impact — torn-paper yellow band: heading + CTA left, inline stats right */}
      <section className="relative isolate w-full overflow-hidden bg-gold">
        <BrushEdge position="top" seed={13} />
        <BrushEdge position="bottom" seed={29} />
        <div className="section-wide relative">
          <div className="flex flex-col gap-10 lg:flex-row lg:items-center lg:gap-16">
            <div className="lg:max-w-sm lg:shrink-0">
              <h2 className="font-serif text-3xl font-extrabold uppercase leading-tight text-ink sm:text-4xl">
                {t("home2.impact.heading")}
              </h2>
              <p className="font-hi mt-4 leading-relaxed text-ink/80">{t("home2.impact.sub")}</p>
              <Link
                href="/sahyog"
                className="round-full mt-7 inline-flex items-center gap-2 bg-navy px-6 py-3 text-sm font-bold uppercase tracking-wide text-white transition duration-200 hover:-translate-y-0.5 hover:shadow-lifted"
              >
                {t("sahyogList.title")} →
              </Link>
            </div>
            <div className="lg:flex-1">
              <ImpactStats />
            </div>
          </div>
        </div>
      </section>

      {/* Awareness / safety notices — admin-managed via /admin/awareness,
          renders only when there's at least one active post */}
      <AwarenessSection />

      {/* Gallery / news coverage — renders only when items exist */}
      <Gallery />

      {/* Latest updates */}
      <section className="band-honey section-wide">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-serif text-3xl font-bold text-ink">{t("home2.updates.heading")}</h2>
        </div>
        <div className="mt-8">
          <LatestUpdates />
        </div>
      </section>

      {/* Reach — India map with active states in green */}
      <section className="section-wide">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-center lg:gap-14">
          <div className="lg:w-[42%] lg:shrink-0">
            <span className="eyebrow text-saffron">{t("home2.network.eyebrow")}</span>
            <h2 className="font-serif mt-3 text-3xl font-extrabold uppercase leading-tight text-ink sm:text-4xl">
              {t("home2.network.heading").replace("{n}", networkStates.length)}
            </h2>
            <p className="font-hi mt-4 leading-relaxed text-ink/75">{t("home2.network.text")}</p>
            <p className="font-hi mt-5 flex items-start gap-2.5 text-sm font-semibold text-ink/70">
              <span className="mt-0.5 h-3.5 w-3.5 shrink-0 round-full bg-green ring-4 ring-green/20" />
              {t("home2.network.mapNote")}
            </p>
          </div>
          <div className="mx-auto w-full max-w-md flex-1 lg:mx-0 lg:max-w-2xl">
            <IndiaMap present={networkStates} />
          </div>
        </div>
      </section>

      {/* User type selector — kept, real functionality */}
      <section className="band-mist section-wide">
        <h2 className="font-serif text-center text-2xl font-bold text-ink sm:text-3xl">{t("home.userType.heading")}</h2>
        <div className="mt-8">
          <CategoryStats />
        </div>
      </section>

      {/* Campaign card */}
      <section className="section-wide">
        <div className="mx-auto w-full max-w-2xl">
          <HeroCampaignCard />
        </div>
      </section>

      {/* CTA banner — rounded bubble */}
      <section className="section-wide pt-0">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-5 round-3xl bg-gradient-to-r from-gold to-[#e79a26] px-8 py-10 text-center shadow-card sm:flex-row sm:px-12 sm:text-left">
          <div>
            <h3 className="font-serif text-2xl font-extrabold text-ink sm:text-3xl">{t("home2.cta.heading")}</h3>
            <p className="font-hi mt-1.5 text-sm text-ink/80">{t("home2.cta.text")}</p>
          </div>
          <Link href="/register" className="round-full shrink-0 bg-navy px-7 py-3 text-sm font-bold text-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lifted">
            {t("home2.cta.button")} →
          </Link>
        </div>
      </section>
    </div>
  );
}
