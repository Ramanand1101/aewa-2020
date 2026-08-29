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

/* ------------------------------------------------------------------ */
/*  Bilingual content — { en, hi }                                     */
/* ------------------------------------------------------------------ */

const SECTIONS = [
  { id: "about", label: { en: "About AEWA", hi: "AEWA के बारे में" }, icon: ICONS.info },
  { id: "mission", label: { en: "Our Mission", hi: "हमारा उद्देश्य" }, icon: ICONS.target },
  { id: "what", label: { en: "What We Do", hi: "हम क्या करते हैं" }, icon: ICONS.work },
  { id: "who", label: { en: "Who We Support", hi: "हम किनका सहयोग करते हैं" }, icon: ICONS.people },
  { id: "membership", label: { en: "Membership", hi: "सदस्यता" }, icon: ICONS.card },
  { id: "vision", label: { en: "Our Vision", hi: "हमारा विज़न" }, icon: ICONS.eye }
];

const T = {
  tagline: {
    en: "Empowering agriculture professionals, supporting their families, building a stronger community.",
    hi: "कृषि पेशेवरों को सशक्त बनाना, उनके परिवारों का सहयोग करना, एक मज़बूत समुदाय बनाना।"
  },
  aboutTitle: { en: "About AEWA", hi: "AEWA के बारे में" },
  aboutP1: {
    en: "The Agriculture Employee Welfare Association (AEWA) is a welfare-oriented organization dedicated to supporting professionals working across India's agriculture, seed, fertilizer, pesticide, and allied sectors.",
    hi: "एग्रीकल्चर एम्प्लॉई वेलफेयर एसोसिएशन (AEWA) एक कल्याण-उन्मुख संगठन है, जो भारत के कृषि, बीज, उर्वरक, कीटनाशक और संबद्ध क्षेत्रों में कार्यरत पेशेवरों के सहयोग के लिए समर्पित है।"
  },
  aboutP2: {
    en: "We believe that the people who contribute every day to the growth of India's agricultural ecosystem also deserve recognition, support, security, and a strong community behind them. AEWA works with this vision by bringing agriculture professionals together and creating meaningful welfare initiatives that provide assistance during important and difficult moments of life.",
    hi: "हमारा मानना है कि जो लोग हर दिन भारत के कृषि तंत्र की प्रगति में योगदान देते हैं, वे भी सम्मान, सहयोग, सुरक्षा और एक मज़बूत समुदाय के हक़दार हैं। AEWA इसी सोच के साथ कृषि पेशेवरों को एक मंच पर लाकर ऐसी सार्थक कल्याण योजनाएँ बनाता है, जो जीवन के महत्वपूर्ण और कठिन क्षणों में सहायता प्रदान करती हैं।"
  },
  regNo: { en: "Registration No.", hi: "पंजीकरण संख्या" },

  missionTitle: { en: "Our Mission", hi: "हमारा उद्देश्य" },
  missionP1: {
    en: "Our mission is to create a supportive and connected community for agriculture-sector employees by promoting employee welfare, social recognition, professional networking, financial protection, and emergency assistance.",
    hi: "हमारा उद्देश्य कर्मचारी कल्याण, सामाजिक सम्मान, पेशेवर नेटवर्किंग, आर्थिक सुरक्षा और आपातकालीन सहायता को बढ़ावा देकर कृषि क्षेत्र के कर्मचारियों के लिए एक सहयोगी और जुड़ा हुआ समुदाय बनाना है।"
  },
  missionP2: {
    en: "Through our initiatives, we aim to ensure that our members and their families have access to meaningful support when they need it most.",
    hi: "अपनी योजनाओं के माध्यम से हम यह सुनिश्चित करना चाहते हैं कि ज़रूरत के समय हमारे सदस्यों और उनके परिवारों को सार्थक सहायता मिल सके।"
  },

  whatTitle: { en: "What We Do", hi: "हम क्या करते हैं" },
  whatIntro: {
    en: "AEWA focuses on practical welfare initiatives that can make a difference in the lives of agriculture professionals.",
    hi: "AEWA ऐसी व्यावहारिक कल्याण योजनाओं पर ध्यान देता है जो कृषि पेशेवरों के जीवन में वास्तविक बदलाव ला सकें।"
  },

  whoTitle: { en: "Who We Support", hi: "हम किनका सहयोग करते हैं" },
  whoIntro: {
    en: "AEWA's welfare initiatives are focused on professionals associated with India's agriculture and allied sectors, including:",
    hi: "AEWA की कल्याण योजनाएँ भारत के कृषि एवं संबद्ध क्षेत्रों से जुड़े पेशेवरों पर केंद्रित हैं, जिनमें शामिल हैं:"
  },
  approachTitle: { en: "Our Welfare Approach", hi: "हमारा कल्याण दृष्टिकोण" },
  approachIntro: {
    en: "At AEWA, welfare is more than financial assistance. It is about creating a community of people who support one another. Our approach is built around four core principles:",
    hi: "AEWA में कल्याण सिर्फ़ आर्थिक सहायता तक सीमित नहीं है। यह एक ऐसा समुदाय बनाने के बारे में है जहाँ लोग एक-दूसरे का सहारा बनें। हमारा दृष्टिकोण चार मूल सिद्धांतों पर आधारित है:"
  },

  membershipTitle: { en: "Membership", hi: "सदस्यता" },
  membershipP1: {
    en: "AEWA provides membership opportunities for eligible professionals associated with the agriculture and allied industries.",
    hi: "AEWA कृषि एवं संबद्ध उद्योगों से जुड़े पात्र पेशेवरों को सदस्यता का अवसर प्रदान करता है।"
  },
  membershipP2: {
    en: "Membership is designed to connect professionals with the AEWA community while providing access to applicable welfare initiatives and benefits. Membership categories and applicable benefits may vary according to the member's employment level and eligibility.",
    hi: "सदस्यता का उद्देश्य पेशेवरों को AEWA समुदाय से जोड़ना और उन्हें लागू कल्याण योजनाओं एवं लाभों तक पहुँच देना है। सदस्यता की श्रेणियाँ और लागू लाभ सदस्य के रोज़गार स्तर और पात्रता के अनुसार अलग-अलग हो सकते हैं।"
  },

  visionTitle: { en: "Our Vision", hi: "हमारा विज़न" },
  visionHeadline: {
    en: "A stronger agriculture workforce through unity and welfare",
    hi: "एकता और कल्याण के ज़रिए एक मज़बूत कृषि कार्यबल"
  },
  visionP1: {
    en: "Our vision is to build a nationwide community where agriculture professionals can come together, support each other, and access meaningful welfare opportunities.",
    hi: "हमारा विज़न एक राष्ट्रव्यापी समुदाय बनाना है जहाँ कृषि पेशेवर एक साथ आ सकें, एक-दूसरे का सहयोग करें और सार्थक कल्याण अवसरों तक पहुँच सकें।"
  },
  visionP2: {
    en: "We aspire to make AEWA a trusted platform for employee welfare, professional unity, social recognition, and community support across India's agriculture sector.",
    hi: "हम AEWA को भारत के कृषि क्षेत्र में कर्मचारी कल्याण, पेशेवर एकता, सामाजिक सम्मान और सामुदायिक सहयोग का एक भरोसेमंद मंच बनाना चाहते हैं।"
  },
  tomorrowTitle: { en: "Together for a Better Tomorrow", hi: "बेहतर कल के लिए एक साथ" },
  tomorrowP1: {
    en: "India's agricultural progress depends not only on farmers and technology, but also on the thousands of professionals who work across the agriculture, seed, fertilizer, pesticide, and allied industries.",
    hi: "भारत की कृषि प्रगति सिर्फ़ किसानों और तकनीक पर नहीं, बल्कि उन हज़ारों पेशेवरों पर भी निर्भर करती है जो कृषि, बीज, उर्वरक, कीटनाशक और संबद्ध उद्योगों में कार्यरत हैं।"
  },
  tomorrowP2: {
    en: "AEWA is committed to standing with these professionals and their families by creating a culture of unity, care, security, and mutual support.",
    hi: "AEWA एकता, देखभाल, सुरक्षा और आपसी सहयोग की संस्कृति बनाकर इन पेशेवरों और उनके परिवारों के साथ खड़े रहने के लिए प्रतिबद्ध है।"
  },

  aboutUs: { en: "About Us", hi: "हमारे बारे में" },
  home: { en: "Home", hi: "होम" },
  glimpses: { en: "Glimpses", hi: "झलकियाँ" },
  glimpsesTitle: { en: "Our Work in Pictures", hi: "काम की कुछ तस्वीरें" }
};

const SERVICES = [
  {
    title: { en: "Employee Welfare", hi: "कर्मचारी कल्याण" },
    desc: {
      en: "We work towards improving the overall welfare and social security of employees working in the agriculture and allied industries.",
      hi: "हम कृषि एवं संबद्ध उद्योगों में कार्यरत कर्मचारियों के समग्र कल्याण और सामाजिक सुरक्षा को बेहतर बनाने की दिशा में कार्य करते हैं।"
    }
  },
  {
    title: { en: "Accidental Protection", hi: "दुर्घटना सुरक्षा" },
    desc: {
      en: "Eligible members can benefit from accidental insurance and accidental hospitalization support, helping provide financial assistance during unforeseen situations.",
      hi: "पात्र सदस्य दुर्घटना बीमा और दुर्घटना अस्पताल-भर्ती सहायता का लाभ ले सकते हैं, जो अप्रत्याशित परिस्थितियों में आर्थिक मदद देती है।"
    }
  },
  {
    title: { en: "Emergency Support", hi: "आपातकालीन सहायता" },
    desc: {
      en: "Life can bring unexpected challenges. AEWA aims to stand with its members and their families during difficult circumstances through welfare and support initiatives.",
      hi: "जीवन में कभी भी अप्रत्याशित मुश्किलें आ सकती हैं। AEWA कल्याण एवं सहायता पहलों के ज़रिए अपने सदस्यों और उनके परिवारों के साथ खड़ा रहने का प्रयास करता है।"
    }
  },
  {
    title: { en: "Professional Networking", hi: "पेशेवर नेटवर्किंग" },
    desc: {
      en: "We bring together agriculture professionals from different organizations, roles, and regions to encourage communication, collaboration, and a stronger professional community.",
      hi: "हम अलग-अलग संगठनों, भूमिकाओं और क्षेत्रों के कृषि पेशेवरों को एक साथ लाते हैं ताकि संवाद, सहयोग और एक मज़बूत पेशेवर समुदाय को बढ़ावा मिले।"
    }
  },
  {
    title: { en: "Social Recognition", hi: "सामाजिक सम्मान" },
    desc: {
      en: "AEWA believes that the contribution of agriculture-sector employees deserves recognition. We work to build a community where members feel valued, respected, and connected.",
      hi: "AEWA मानता है कि कृषि क्षेत्र के कर्मचारियों का योगदान सम्मान का हक़दार है। हम एक ऐसा समुदाय बनाते हैं जहाँ सदस्य ख़ुद को महत्वपूर्ण, सम्मानित और जुड़ा हुआ महसूस करें।"
    }
  }
];

const AUDIENCE = [
  { en: "Field Assistants (FAs)", hi: "फ़ील्ड असिस्टेंट (FA)" },
  { en: "Market Development Officers (MDOs)", hi: "मार्केट डेवलपमेंट ऑफिसर (MDO)" },
  { en: "Sales and Marketing Professionals", hi: "सेल्स एवं मार्केटिंग पेशेवर" },
  { en: "Agriculture-sector Employees", hi: "कृषि क्षेत्र के कर्मचारी" },
  { en: "Seed Industry Professionals", hi: "बीज उद्योग के पेशेवर" },
  { en: "Fertilizer Industry Professionals", hi: "उर्वरक उद्योग के पेशेवर" },
  { en: "Pesticide and Crop Protection Professionals", hi: "कीटनाशक एवं फ़सल सुरक्षा पेशेवर" },
  { en: "Other eligible professionals working in allied agricultural sectors", hi: "संबद्ध कृषि क्षेत्रों में कार्यरत अन्य पात्र पेशेवर" }
];

const PRINCIPLES = [
  { title: { en: "Support", hi: "सहयोग" }, desc: { en: "Being there for members during challenging times.", hi: "कठिन समय में सदस्यों के साथ खड़े रहना।" } },
  { title: { en: "Security", hi: "सुरक्षा" }, desc: { en: "Promoting financial and accidental protection for eligible members.", hi: "पात्र सदस्यों के लिए आर्थिक एवं दुर्घटना सुरक्षा को बढ़ावा देना।" } },
  { title: { en: "Connection", hi: "जुड़ाव" }, desc: { en: "Building relationships among agriculture professionals across different regions.", hi: "अलग-अलग क्षेत्रों के कृषि पेशेवरों के बीच संबंध बनाना।" } },
  { title: { en: "Recognition", hi: "सम्मान" }, desc: { en: "Respecting and recognizing the contribution of employees who strengthen India's agricultural ecosystem.", hi: "भारत के कृषि तंत्र को मज़बूत करने वाले कर्मचारियों के योगदान का सम्मान करना।" } }
];

export default function AboutPage() {
  const { t, lang } = useLanguage();
  const L = (o) => (o && (o[lang] || o.en)) || "";
  const [activeId, setActiveId] = useState("about");

  const FALLBACK_GLIMPSES = [
    { src: "/img/community-hands.jpg", cap: { en: "With the community", hi: "समुदाय के साथ" } },
    { src: "/img/hero-children.jpg", cap: { en: "Children's education", hi: "बच्चों की शिक्षा" } },
    { src: "/img/sudden-death-assistance.png", cap: { en: "Support to families", hi: "परिवार को सहायता" } },
    { src: "/img/kanyadan-yojana.png", cap: { en: "Kanyadan scheme", hi: "कन्यादान योजना" } },
    { src: "/img/medical-assistance.png", cap: { en: "Medical assistance", hi: "मेडिकल सहायता" } },
    { src: "/img/we-believe.png", cap: { en: "The team spirit", hi: "टीम की भावना" } }
  ].map((g) => ({ src: g.src, cap: L(g.cap) }));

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

  const P = ({ children }) => <p className="mt-4 max-w-3xl leading-relaxed text-navy/75">{children}</p>;
  const SectionTitle = ({ children }) => (
    <h2 className="font-serif text-2xl font-bold text-navy sm:text-3xl">{children}</h2>
  );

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
              {L(T.home)}
            </Link>
            <span className="bg-white px-4 py-1.5 text-sm font-semibold text-rust">{t("about.title")}</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <p className="max-w-3xl text-base font-medium text-navy/70 sm:text-lg">{L(T.tagline)}</p>

        {/* Mobile: compact "jump to section" dropdown */}
        <div className="mt-6 flex gap-2 lg:hidden">
          <select
            aria-label={L(T.aboutUs)}
            value={activeId}
            onChange={(e) => document.getElementById(e.target.value)?.scrollIntoView({ behavior: "smooth" })}
            className="min-w-0 flex-1 rounded-lg border border-navy/20 bg-white px-3 py-2.5 text-sm font-semibold text-navy focus:border-rust focus:outline-none"
          >
            {SECTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {L(s.label)}
              </option>
            ))}
          </select>
          <Link href="/register" className="shrink-0 bg-rust px-4 py-2.5 text-sm font-bold text-white">
            {t("nav.register")}
          </Link>
        </div>

        <div className="mt-6 grid gap-8 lg:mt-8 lg:grid-cols-[280px_1fr]">
          {/* Desktop sidebar — sticky jump nav */}
          <aside className="hidden lg:block">
            <div className="bg-rust p-5 text-white shadow-sm lg:sticky lg:top-24">
              <p className="text-center text-lg font-bold uppercase tracking-widest">{L(T.aboutUs)}</p>
              <div className="my-4 h-px bg-white/30" />
              <nav className="flex flex-col gap-2.5">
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
                        {L(s.label)}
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
          <div className="min-w-0 space-y-10 sm:space-y-14">
            <div id="about" className="scroll-mt-28">
              <SectionTitle>{L(T.aboutTitle)}</SectionTitle>
              <P>{L(T.aboutP1)}</P>
              <P>{L(T.aboutP2)}</P>
              <div className="mt-6 inline-block bg-rust/10 px-4 py-2 text-sm font-semibold text-rust">
                {L(T.regNo)}: FAI/01041/2020-2021
              </div>
            </div>

            <div id="mission" className="scroll-mt-28">
              <SectionTitle>{L(T.missionTitle)}</SectionTitle>
              <P>{L(T.missionP1)}</P>
              <P>{L(T.missionP2)}</P>
            </div>

            <div id="what" className="scroll-mt-28">
              <SectionTitle>{L(T.whatTitle)}</SectionTitle>
              <P>{L(T.whatIntro)}</P>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                {SERVICES.map((s) => (
                  <div key={s.title.en} className="border border-navy/10 bg-white p-6 shadow-sm">
                    <div className="mb-3 flex h-10 w-10 items-center justify-center bg-rust/10 text-rust">
                      <Icon d={ICONS.heart} />
                    </div>
                    <h3 className="font-bold text-navy">{L(s.title)}</h3>
                    <p className="mt-2 text-sm text-navy/65">{L(s.desc)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div id="who" className="scroll-mt-28">
              <SectionTitle>{L(T.whoTitle)}</SectionTitle>
              <P>{L(T.whoIntro)}</P>
              <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
                {AUDIENCE.map((a) => (
                  <li key={a.en} className="flex items-start gap-2.5 border border-navy/10 bg-white px-4 py-3 text-sm text-navy/80">
                    <span className="mt-0.5 text-rust">
                      <Icon d={ICONS.check} size={16} />
                    </span>
                    {L(a)}
                  </li>
                ))}
              </ul>

              <h3 className="font-serif mt-10 text-xl font-bold text-navy">{L(T.approachTitle)}</h3>
              <P>{L(T.approachIntro)}</P>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {PRINCIPLES.map((p, i) => (
                  <div key={p.title.en} className="bg-cream p-5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center bg-rust text-xs font-bold text-white">
                        {i + 1}
                      </span>
                      <h4 className="font-bold text-navy">{L(p.title)}</h4>
                    </div>
                    <p className="mt-2 text-sm text-navy/65">{L(p.desc)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div id="membership" className="scroll-mt-28">
              <SectionTitle>{L(T.membershipTitle)}</SectionTitle>
              <P>{L(T.membershipP1)}</P>
              <P>{L(T.membershipP2)}</P>
              <Link
                href="/register"
                className="mt-6 inline-block bg-rust px-6 py-3 text-sm font-bold text-white transition hover:brightness-95"
              >
                {t("nav.register")} →
              </Link>
            </div>

            <div id="vision" className="scroll-mt-28">
              <SectionTitle>{L(T.visionTitle)}</SectionTitle>
              <p className="mt-3 text-lg font-semibold text-rust">{L(T.visionHeadline)}</p>
              <P>{L(T.visionP1)}</P>
              <P>{L(T.visionP2)}</P>

              <h3 className="font-serif mt-10 text-xl font-bold text-navy">{L(T.tomorrowTitle)}</h3>
              <P>{L(T.tomorrowP1)}</P>
              <P>{L(T.tomorrowP2)}</P>
            </div>
          </div>
        </div>
      </section>

      {/* Glimpses — admin-managed photos (category "about") */}
      <section className="bg-cream py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-sm font-bold uppercase tracking-wide text-green">{L(T.glimpses)}</p>
          <h2 className="font-serif mt-2 text-3xl font-bold text-navy sm:text-4xl">{L(T.glimpsesTitle)}</h2>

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
