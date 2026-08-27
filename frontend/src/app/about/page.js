"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/LanguageContext";
import { apiFetch, assetUrl } from "@/lib/api";

const ICONS = {
  info: "M12 2a10 10 0 100 20 10 10 0 000-20zm0 5a1.4 1.4 0 110 2.8A1.4 1.4 0 0112 7zm1.5 12h-3v-1.2h.8V12h-.8v-1.2h2.2V17.8h.8V19z",
  target: "M12 3a9 9 0 100 18 9 9 0 000-18zm0 4a5 5 0 100 10 5 5 0 000-10zm0 3a2 2 0 100 4 2 2 0 000-4z",
  work: "M9 3h6l1 2h4v4H4V5h4l1-2zM4 11h16v10H4V11z",
  people: "M16 11a3 3 0 100-6 3 3 0 000 6zm-8 0a3 3 0 100-6 3 3 0 000 6zm0 2c-3 0-6 1.5-6 3.5V19h8v-2.5c0-1 .3-2 .9-2.8A9 9 0 008 13zm8 0a9 9 0 00-1 .1c.6.8.9 1.8.9 2.8V19h7v-2.5c0-2-3-3.5-6.9-3.5z",
  card: "M3 6h18v12H3V6zm0 4h18M7 15h4",
  eye: "M12 5c-5 0-9 4.5-10 7 1 2.5 5 7 10 7s9-4.5 10-7c-1-2.5-5-7-10-7zm0 3a4 4 0 110 8 4 4 0 010-8z",
  check: "M20 7L10 17l-5-5",
  heart: "M12 20s-7-4.4-9.5-8.4C1.5 9 2.7 6 6 6c2 0 3.3 1 4 2.2C10.7 7 12 6 14 6c3.3 0 4.5 3 3.5 5.6C17 15.6 12 20 12 20z"
};

function Icon({ d, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

const SECTIONS = [
  { id: "about", label: "About AEWA", icon: ICONS.info },
  { id: "mission", label: "Our Mission", icon: ICONS.target },
  { id: "what", label: "What We Do", icon: ICONS.work },
  { id: "who", label: "Who We Support", icon: ICONS.people },
  { id: "membership", label: "Membership", icon: ICONS.card },
  { id: "vision", label: "Our Vision", icon: ICONS.eye }
];

const SERVICES = [
  {
    title: "Employee Welfare",
    desc: "We work towards improving the overall welfare and social security of employees working in the agriculture and allied industries."
  },
  {
    title: "Accidental Protection",
    desc: "Eligible members can benefit from accidental insurance and accidental hospitalization support, helping provide financial assistance during unforeseen situations."
  },
  {
    title: "Emergency Support",
    desc: "Life can bring unexpected challenges. AEWA aims to stand with its members and their families during difficult circumstances through welfare and support initiatives."
  },
  {
    title: "Professional Networking",
    desc: "We bring together agriculture professionals from different organizations, roles, and regions to encourage communication, collaboration, and a stronger professional community."
  },
  {
    title: "Social Recognition",
    desc: "AEWA believes that the contribution of agriculture-sector employees deserves recognition. We work to build a community where members feel valued, respected, and connected."
  }
];

const AUDIENCE = [
  "Field Assistants (FAs)",
  "Market Development Officers (MDOs)",
  "Sales and Marketing Professionals",
  "Agriculture-sector Employees",
  "Seed Industry Professionals",
  "Fertilizer Industry Professionals",
  "Pesticide and Crop Protection Professionals",
  "Other eligible professionals working in allied agricultural sectors"
];

const PRINCIPLES = [
  { title: "Support", desc: "Being there for members during challenging times." },
  { title: "Security", desc: "Promoting financial and accidental protection for eligible members." },
  { title: "Connection", desc: "Building relationships among agriculture professionals across different regions." },
  {
    title: "Recognition",
    desc: "Respecting and recognizing the contribution of employees who strengthen India's agricultural ecosystem."
  }
];

function P({ children }) {
  return <p className="mt-4 max-w-3xl leading-relaxed text-navy/75">{children}</p>;
}

function SectionTitle({ children }) {
  return <h2 className="font-serif text-2xl font-bold text-navy sm:text-3xl">{children}</h2>;
}

export default function AboutPage() {
  const { t, lang } = useLanguage();
  const [activeId, setActiveId] = useState("about");

  const FALLBACK_GLIMPSES = [
    { src: "/img/community-hands.jpg", cap: lang === "hi" ? "समुदाय के साथ" : "With the community" },
    { src: "/img/hero-children.jpg", cap: lang === "hi" ? "बच्चों की शिक्षा" : "Children's education" },
    { src: "/img/sudden-death-assistance.png", cap: lang === "hi" ? "परिवार को सहायता" : "Support to families" },
    { src: "/img/kanyadan-yojana.png", cap: lang === "hi" ? "कन्यादान योजना" : "Kanyadan scheme" },
    { src: "/img/medical-assistance.png", cap: lang === "hi" ? "मेडिकल सहायता" : "Medical assistance" },
    { src: "/img/we-believe.png", cap: lang === "hi" ? "टीम की भावना" : "The team spirit" }
  ];

  const [glimpses, setGlimpses] = useState(null);
  useEffect(() => {
    apiFetch("/api/gallery?category=about&limit=100")
      .then((d) => {
        const items = d.items || [];
        setGlimpses(
          items.length
            ? items.map((it) => ({ src: assetUrl(it.imageUrl), cap: it.title || it.publication || "" }))
            : FALLBACK_GLIMPSES
        );
      })
      .catch(() => setGlimpses(FALLBACK_GLIMPSES));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  // Highlight the sidebar link for whichever section is currently in view.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActiveId(visible.target.id);
      },
      { rootMargin: "-120px 0px -60% 0px" }
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  return (
    <div>
      {/* Hero banner + breadcrumb */}
      <section className="relative">
        <img src="/img/hero-banner.png" alt="" className="h-52 w-full object-cover sm:h-72" />
        <div className="absolute inset-0 bg-navy/60" />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex items-center gap-2 bg-white/15 p-1.5 backdrop-blur">
            <Link href="/" className="flex items-center gap-1.5 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-white/20">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 3l9 8h-3v10h-4v-6h-4v6H6V11H3l9-8z" />
              </svg>
              {lang === "hi" ? "होम" : "Home"}
            </Link>
            <span className="bg-white px-4 py-1.5 text-sm font-semibold text-rust">{t("about.title")}</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
          {/* Sidebar — jumps to sections on this page */}
          <aside>
            <div className="bg-rust p-5 text-white shadow-sm lg:sticky lg:top-24">
              <p className="text-center text-lg font-bold uppercase tracking-widest">
                {lang === "hi" ? "हमारे बारे में" : "About Us"}
              </p>
              <div className="my-4 h-px bg-white/30" />
              <nav className="space-y-2.5">
                {SECTIONS.map((s) => {
                  const active = activeId === s.id;
                  return (
                    <a
                      key={s.id}
                      href={`#${s.id}`}
                      className={`flex items-center justify-between gap-2 px-4 py-3 text-sm font-semibold transition ${
                        active ? "bg-white text-rust" : "bg-white/10 text-white hover:bg-white/20"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon d={s.icon} />
                        {s.label}
                      </span>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 6l6 6-6 6" />
                      </svg>
                    </a>
                  );
                })}
              </nav>
              <div className="my-4 h-px bg-white/30" />
              <Link
                href="/register"
                className="block bg-navy px-4 py-3 text-center text-sm font-bold text-white transition hover:brightness-110"
              >
                {t("nav.register")}
              </Link>
            </div>
          </aside>

          {/* Full content — all sections visible */}
          <div className="min-w-0 space-y-14">
            <div id="about" className="scroll-mt-28">
              <SectionTitle>About AEWA</SectionTitle>
              <P>
                The Agriculture Employee Welfare Association (AEWA) is a welfare-oriented organization dedicated to
                supporting professionals working across India&apos;s agriculture, seed, fertilizer, pesticide, and
                allied sectors.
              </P>
              <P>
                We believe that the people who contribute every day to the growth of India&apos;s agricultural
                ecosystem also deserve recognition, support, security, and a strong community behind them. AEWA works
                with this vision by bringing agriculture professionals together and creating meaningful welfare
                initiatives that provide assistance during important and difficult moments of life.
              </P>
              <div className="mt-6 inline-block bg-rust/10 px-4 py-2 text-sm font-semibold text-rust">
                {lang === "hi" ? "पंजीकरण संख्या" : "Registration No."}: 130/2025
              </div>
            </div>

            <div id="mission" className="scroll-mt-28">
              <SectionTitle>Our Mission</SectionTitle>
              <P>
                Our mission is to create a supportive and connected community for agriculture-sector employees by
                promoting employee welfare, social recognition, professional networking, financial protection, and
                emergency assistance.
              </P>
              <P>
                Through our initiatives, we aim to ensure that our members and their families have access to meaningful
                support when they need it most.
              </P>
            </div>

            <div id="what" className="scroll-mt-28">
              <SectionTitle>What We Do</SectionTitle>
              <P>
                AEWA focuses on practical welfare initiatives that can make a difference in the lives of agriculture
                professionals.
              </P>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                {SERVICES.map((s) => (
                  <div key={s.title} className="border border-navy/10 bg-white p-6 shadow-sm">
                    <div className="mb-3 flex h-10 w-10 items-center justify-center bg-rust/10 text-rust">
                      <Icon d={ICONS.heart} />
                    </div>
                    <h3 className="font-bold text-navy">{s.title}</h3>
                    <p className="mt-2 text-sm text-navy/65">{s.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div id="who" className="scroll-mt-28">
              <SectionTitle>Who We Support</SectionTitle>
              <P>
                AEWA&apos;s welfare initiatives are focused on professionals associated with India&apos;s agriculture
                and allied sectors, including:
              </P>
              <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
                {AUDIENCE.map((a) => (
                  <li key={a} className="flex items-start gap-2.5 border border-navy/10 bg-white px-4 py-3 text-sm text-navy/80">
                    <span className="mt-0.5 text-rust">
                      <Icon d={ICONS.check} size={16} />
                    </span>
                    {a}
                  </li>
                ))}
              </ul>

              <h3 className="font-serif mt-10 text-xl font-bold text-navy">Our Welfare Approach</h3>
              <P>
                At AEWA, welfare is more than financial assistance. It is about creating a community of people who
                support one another. Our approach is built around four core principles:
              </P>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {PRINCIPLES.map((p, i) => (
                  <div key={p.title} className="bg-cream p-5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center bg-rust text-xs font-bold text-white">
                        {i + 1}
                      </span>
                      <h4 className="font-bold text-navy">{p.title}</h4>
                    </div>
                    <p className="mt-2 text-sm text-navy/65">{p.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div id="membership" className="scroll-mt-28">
              <SectionTitle>Membership</SectionTitle>
              <P>
                AEWA provides membership opportunities for eligible professionals associated with the agriculture and
                allied industries.
              </P>
              <P>
                Membership is designed to connect professionals with the AEWA community while providing access to
                applicable welfare initiatives and benefits. Membership categories and applicable benefits may vary
                according to the member&apos;s employment level and eligibility.
              </P>
              <Link
                href="/register"
                className="mt-6 inline-block bg-rust px-6 py-3 text-sm font-bold text-white transition hover:brightness-95"
              >
                {t("nav.register")} →
              </Link>
            </div>

            <div id="vision" className="scroll-mt-28">
              <SectionTitle>Our Vision</SectionTitle>
              <p className="mt-3 text-lg font-semibold text-rust">
                A Stronger Agriculture Workforce Through Unity and Welfare
              </p>
              <P>
                Our vision is to build a nationwide community where agriculture professionals can come together, support
                each other, and access meaningful welfare opportunities.
              </P>
              <P>
                We aspire to make AEWA a trusted platform for employee welfare, professional unity, social recognition,
                and community support across India&apos;s agriculture sector.
              </P>

              <h3 className="font-serif mt-10 text-xl font-bold text-navy">Together for a Better Tomorrow</h3>
              <P>
                India&apos;s agricultural progress depends not only on farmers and technology, but also on the thousands
                of professionals who work across the agriculture, seed, fertilizer, pesticide, and allied industries.
              </P>
              <P>
                AEWA is committed to standing with these professionals and their families by creating a culture of
                unity, care, security, and mutual support.
              </P>
            </div>
          </div>
        </div>
      </section>

      {/* Glimpses — admin-managed photos (category "about") */}
      <section className="bg-cream py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-sm font-bold uppercase tracking-wide text-green">
            {lang === "hi" ? "झलकियाँ" : "Glimpses"}
          </p>
          <h2 className="font-serif mt-2 text-3xl font-bold text-navy sm:text-4xl">
            {lang === "hi" ? "काम की कुछ तस्वीरें" : "Our Work in Pictures"}
          </h2>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {(glimpses || FALLBACK_GLIMPSES).map((g, i) => (
              <figure key={g.src + i} className="group relative overflow-hidden">
                <img
                  src={g.src}
                  alt={g.cap || "About photo"}
                  loading="lazy"
                  className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105"
                />
                {g.cap && (
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy/80 to-transparent p-2 text-[11px] font-semibold text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    {g.cap}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
