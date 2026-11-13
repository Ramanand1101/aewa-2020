"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/LanguageContext";
import { apiFetch, thumbUrl } from "@/lib/api";
import { KANYADAN_ENABLED } from "@/lib/features";

const ICONS = {
  info: "M12 2a10 10 0 100 20 10 10 0 000-20zm0 5a1.4 1.4 0 110 2.8A1.4 1.4 0 0112 7zm1.5 12h-3v-1.2h.8V12h-.8v-1.2h2.2V17.8h.8V19z",
  target: "M12 3a9 9 0 100 18 9 9 0 000-18zm0 4a5 5 0 100 10 5 5 0 000-10zm0 3a2 2 0 100 4 2 2 0 000-4z",
  work: "M9 3h6l1 2h4v4H4V5h4l1-2zM4 11h16v10H4V11z",
  people: "M16 11a3 3 0 100-6 3 3 0 000 6zm-8 0a3 3 0 100-6 3 3 0 000 6zm0 2c-3 0-6 1.5-6 3.5V19h8v-2.5c0-1 .3-2 .9-2.8A9 9 0 008 13zm8 0a9 9 0 00-1 .1c.6.8.9 1.8.9 2.8V19h7v-2.5c0-2-3-3.5-6.9-3.5z",
  card: "M3 6h18v12H3V6zm0 4h18M7 15h4",
  eye: "M12 5c-5 0-9 4.5-10 7 1 2.5 5 7 10 7s9-4.5 10-7c-1-2.5-5-7-10-7zm0 3a4 4 0 110 8 4 4 0 010-8z",
  heart: "M12 20s-7-4.4-9.5-8.4C1.5 9 2.7 6 6 6c2 0 3.3 1 4 2.2C10.7 7 12 6 14 6c3.3 0 4.5 3 3.5 5.6C17 15.6 12 20 12 20z",
  leaf: "M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"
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

const T = {
  tagline: {
    en: "Empowering agriculture professionals, supporting their families, building a stronger community.",
    hi: "कृषि पेशेवरों को सशक्त बनाना, उनके परिवारों का सहयोग करना, एक मज़बूत समुदाय बनाना।"
  },
  aboutEyebrow: { en: "About AEWA", hi: "AEWA के बारे में" },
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

  envTitle: { en: "Environmental Stewardship", hi: "पर्यावरण संरक्षण" },
  envIntro: {
    en: "Beyond employee welfare, AEWA is committed to sustainable agriculture and environmental responsibility — because a thriving agricultural ecosystem needs healthy soils, smart technology, and a greener planet.",
    hi: "कर्मचारी कल्याण के अलावा, AEWA टिकाऊ कृषि और पर्यावरणीय ज़िम्मेदारी के प्रति भी प्रतिबद्ध है — क्योंकि एक समृद्ध कृषि तंत्र के लिए स्वस्थ मिट्टी, स्मार्ट तकनीक और एक हरित धरती ज़रूरी है।"
  },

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

const ENV_INITIATIVES = [
  {
    title: { en: "Sustainable Agriculture Practices", hi: "टिकाऊ कृषि पद्धतियाँ" },
    desc: {
      en: "Raising awareness among trade professionals and farmers to optimise input use, helping manage and maintain healthy soils.",
      hi: "व्यापार से जुड़े पेशेवरों और किसानों में इनपुट के सही उपयोग को लेकर जागरूकता बढ़ाना, ताकि मिट्टी का स्वास्थ्य बेहतर ढंग से बनाए रखा जा सके।"
    }
  },
  {
    title: { en: "Adoption of Novel Technologies", hi: "नवीन तकनीकों को अपनाना" },
    desc: {
      en: "Promoting the adoption of technologies like Direct Seeded Rice (DSR), Green Manuring, and improved genetics for more efficient, sustainable farming.",
      hi: "डायरेक्ट सीडेड राइस (DSR), हरी खाद (ग्रीन मैन्यूरिंग) और उन्नत जेनेटिक्स जैसी तकनीकों को अपनाने को बढ़ावा देना, ताकि खेती अधिक कुशल और टिकाऊ बन सके।"
    }
  },
  {
    title: { en: "Tree Plantation Drives", hi: "वृक्षारोपण अभियान" },
    desc: {
      en: "Organising tree plantation drives to promote a greener environment and give back to the ecosystem that sustains agriculture.",
      hi: "एक हरित पर्यावरण को बढ़ावा देने और कृषि को सहारा देने वाले पारिस्थितिकी तंत्र को कुछ लौटाने के लिए वृक्षारोपण अभियान आयोजित करना।"
    }
  }
];

const PRINCIPLES = [
  { title: { en: "Support", hi: "सहयोग" }, desc: { en: "Being there for members during challenging times.", hi: "कठिन समय में सदस्यों के साथ खड़े रहना।" } },
  { title: { en: "Security", hi: "सुरक्षा" }, desc: { en: "Promoting financial and accidental protection for eligible members.", hi: "पात्र सदस्यों के लिए आर्थिक एवं दुर्घटना सुरक्षा को बढ़ावा देना।" } },
  { title: { en: "Connection", hi: "जुड़ाव" }, desc: { en: "Building relationships among agriculture professionals across different regions.", hi: "अलग-अलग क्षेत्रों के कृषि पेशेवरों के बीच संबंध बनाना।" } },
  { title: { en: "Recognition", hi: "सम्मान" }, desc: { en: "Respecting and recognizing the contribution of employees who strengthen India's agricultural ecosystem.", hi: "भारत के कृषि तंत्र को मज़बूत करने वाले कर्मचारियों के योगदान का सम्मान करना।" } }
];

// One flowing page, no jump-nav — each block gets an icon + eyebrow label so
// a reader can still tell sections apart while scrolling straight through.
// Alternates a brand-green section with a plain white one.
function SectionBlock({ id, icon, eyebrow, title, tone, children }) {
  const green = tone === "green";
  const bg = green ? "bg-saffron" : "bg-white";
  const eyebrowCls = green ? "text-white" : "text-ink";
  const iconWrap = green ? "bg-white/15 text-white" : "bg-saffron/10 text-saffron";
  const headingCls = green ? "text-white" : "text-ink";
  return (
    <section id={id} className={bg}>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <div className={`flex items-center gap-2.5 ${eyebrowCls}`}>
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center ${iconWrap}`}>
            <Icon d={icon} />
          </span>
          <span className="text-xs font-bold uppercase tracking-widest">{eyebrow}</span>
        </div>
        <h2 className={`font-serif mt-4 text-2xl font-bold sm:text-3xl ${headingCls}`}>{title}</h2>
        <div className="mt-5">{children}</div>
      </div>
    </section>
  );
}

export default function AboutPage() {
  const { t, lang } = useLanguage();
  const L = (o) => (o && (o[lang] || o.en)) || "";

  const FALLBACK_GLIMPSES = [
    { src: "/img/community-hands.jpg", cap: { en: "With the community", hi: "समुदाय के साथ" } },
    { src: "/img/hero-children.jpg", cap: { en: "Children's education", hi: "बच्चों की शिक्षा" } },
    { src: "/img/sudden-death-assistance.png", cap: { en: "Support to families", hi: "परिवार को सहायता" } },
    { src: "/img/kanyadan-yojana.png", cap: { en: "Kanyadan scheme", hi: "कन्यादान योजना" } },
    { src: "/img/medical-assistance.png", cap: { en: "Medical assistance", hi: "मेडिकल सहायता" } },
    { src: "/img/we-believe.png", cap: { en: "The team spirit", hi: "टीम की भावना" } }
  ]
    .filter((g) => KANYADAN_ENABLED || g.src !== "/img/kanyadan-yojana.png")
    .map((g) => ({ src: g.src, cap: L(g.cap) }));

  const [glimpses, setGlimpses] = useState(null);
  useEffect(() => {
    apiFetch("/api/gallery?category=about&limit=100")
      .then((d) => {
        const items = d.items || [];
        setGlimpses(
          items.length
            ? items.map((it) => ({ src: thumbUrl(it.imageUrl, 400), cap: it.title || it.publication || "" }))
            : FALLBACK_GLIMPSES
        );
      })
      .catch(() => setGlimpses(FALLBACK_GLIMPSES));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  // Same group photos as the homepage hero, tiled into a scattered collage
  // behind the "ABOUT US" title instead of one static banner image.
  const [heroSlides, setHeroSlides] = useState([]);
  useEffect(() => {
    apiFetch("/api/site-slides?section=hero")
      .then((d) => setHeroSlides(d.slides || []))
      .catch(() => {});
  }, []);
  const TILE_COUNT = 12;
  const ROTATIONS = [-4, 3, -2, 4, -3, 2, -5, 3, -2, 4, -3, 2];
  const collageTiles = Array.from({ length: TILE_COUNT }, (_, i) =>
    heroSlides.length ? heroSlides[i % heroSlides.length] : null
  );

  const P = ({ children, light }) => (
    <p className={`mt-4 leading-relaxed ${light ? "text-white/85" : "text-ink/75"}`}>{children}</p>
  );

  return (
    <div>
      {/* Hero — scattered photo collage (same group photos as the homepage
          hero) with the page title overlaid, breadcrumb on top */}
      <section className="relative overflow-hidden bg-navy py-14 sm:py-20">
        <div className="mx-auto grid max-w-6xl grid-cols-4 gap-3 px-6 sm:grid-cols-6 sm:gap-4 lg:px-10">
          {collageTiles.map((slide, i) => (
            <div
              key={i}
              className="aspect-square overflow-hidden bg-white p-1 shadow-lifted"
              style={{ transform: `rotate(${ROTATIONS[i % ROTATIONS.length]}deg)` }}
            >
              {slide ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={slide._id ? thumbUrl(slide.imageUrl, 640) : slide.imageUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full bg-ink/10" />
              )}
            </div>
          ))}
        </div>

        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-ink/60 px-4 text-center">
          <div className="flex items-center gap-2 bg-white/15 p-1.5 backdrop-blur">
            <Link href="/" className="flex items-center gap-1.5 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-white/20">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 3l9 8h-3v10h-4v-6h-4v6H6V11H3l9-8z" />
              </svg>
              {L(T.home)}
            </Link>
            <span className="bg-white px-4 py-1.5 text-sm font-semibold text-saffron">{t("about.title")}</span>
          </div>
          <h1 className="font-hero text-4xl font-extrabold uppercase tracking-tight text-white sm:text-6xl">
            {t("about.title")}
          </h1>
          <p className="max-w-2xl text-sm font-medium text-white/90 sm:text-base">{L(T.tagline)}</p>
        </div>
      </section>

      <SectionBlock id="about" icon={ICONS.info} eyebrow={L(T.aboutEyebrow)} title={L(T.aboutTitle)} tone="green">
        <P light>{L(T.aboutP1)}</P>
        <P light>{L(T.aboutP2)}</P>
        <div className="mt-6 inline-block bg-white/20 px-4 py-2 text-sm font-semibold text-white">
          {L(T.regNo)}: FAI/01041/2020-2021
        </div>
      </SectionBlock>

      <SectionBlock id="mission" icon={ICONS.target} eyebrow={L(T.aboutEyebrow)} title={L(T.missionTitle)} tone="gold">
        <P>{L(T.missionP1)}</P>
        <P>{L(T.missionP2)}</P>
      </SectionBlock>

      <SectionBlock id="what" icon={ICONS.work} eyebrow={L(T.aboutEyebrow)} title={L(T.whatTitle)} tone="green">
        <P light>{L(T.whatIntro)}</P>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {SERVICES.map((s) => (
            <div key={s.title.en} className="border border-ink/10 bg-white p-6 shadow-sm">
              <div className="mb-3 flex h-10 w-10 items-center justify-center bg-rust/10 text-saffron">
                <Icon d={ICONS.heart} />
              </div>
              <h3 className="font-bold text-ink">{L(s.title)}</h3>
              <p className="mt-2 text-sm text-ink/65">{L(s.desc)}</p>
            </div>
          ))}
        </div>
      </SectionBlock>

      <SectionBlock id="who" icon={ICONS.people} eyebrow={L(T.aboutEyebrow)} title={L(T.whoTitle)} tone="gold">
        <P>
          {lang === "hi" ? (
            <>
              <strong>कृषि क्षेत्र</strong> में कार्यरत कोई भी व्यक्ति, जो संस्था की सभी पात्रता शर्तों एवं आवश्यकताओं
              को पूरा करता है, और समय पर अपनी सदस्यता का नवीनीकरण सुनिश्चित करता है, संस्था की लागू नीतियों के
              अनुसार <strong>संस्था से सहयोग एवं सहायता</strong> प्राप्त करने का पात्र है।
            </>
          ) : (
            <>
              Any person who is employed in the <strong>agriculture sector</strong>, fulfills all the eligibility
              criteria and requirements of the organization, and ensures timely renewal of their membership is
              eligible to receive <strong>support and assistance from the organization</strong>, as per its
              applicable policies.
            </>
          )}
        </P>

        <h3 className="font-serif mt-10 text-xl font-bold text-ink">{L(T.approachTitle)}</h3>
        <P>{L(T.approachIntro)}</P>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {PRINCIPLES.map((p, i) => (
            <div key={p.title.en} className="border border-ink/10 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center bg-rust text-xs font-bold text-ink">
                  {i + 1}
                </span>
                <h4 className="font-bold text-ink">{L(p.title)}</h4>
              </div>
              <p className="mt-2 text-sm text-ink/65">{L(p.desc)}</p>
            </div>
          ))}
        </div>
      </SectionBlock>

      <SectionBlock id="membership" icon={ICONS.card} eyebrow={L(T.aboutEyebrow)} title={L(T.membershipTitle)} tone="green">
        <P light>{L(T.membershipP1)}</P>
        <P light>{L(T.membershipP2)}</P>
        <Link
          href="/register"
          className="mt-6 inline-block bg-white px-6 py-3 text-sm font-bold text-saffron transition hover:brightness-95"
        >
          {t("nav.register")} →
        </Link>
      </SectionBlock>

      <SectionBlock id="vision" icon={ICONS.eye} eyebrow={L(T.aboutEyebrow)} title={L(T.visionTitle)} tone="gold">
        <p className="text-lg font-semibold text-saffron">{L(T.visionHeadline)}</p>
        <P>{L(T.visionP1)}</P>
        <P>{L(T.visionP2)}</P>

        <h3 className="font-serif mt-10 text-xl font-bold text-ink">{L(T.tomorrowTitle)}</h3>
        <P>{L(T.tomorrowP1)}</P>
        <P>{L(T.tomorrowP2)}</P>
      </SectionBlock>

      <SectionBlock id="environment" icon={ICONS.leaf} eyebrow={L(T.aboutEyebrow)} title={L(T.envTitle)} tone="green">
        <P light>{L(T.envIntro)}</P>
        <div className="mt-5 grid gap-5 sm:grid-cols-3">
          {ENV_INITIATIVES.map((s) => (
            <div key={s.title.en} className="border border-ink/10 bg-white p-6 shadow-sm">
              <div className="mb-3 flex h-10 w-10 items-center justify-center bg-rust/10 text-saffron">
                <Icon d={ICONS.leaf} />
              </div>
              <h3 className="font-bold text-ink">{L(s.title)}</h3>
              <p className="mt-2 text-sm text-ink/65">{L(s.desc)}</p>
            </div>
          ))}
        </div>
      </SectionBlock>

      {/* Glimpses — admin-managed photos (category "about") */}
      <section className="bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-sm font-bold uppercase tracking-wide text-green">{L(T.glimpses)}</p>
          <h2 className="font-serif mt-2 text-3xl font-bold text-ink sm:text-4xl">{L(T.glimpsesTitle)}</h2>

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
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 to-transparent p-2 text-[11px] font-semibold text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100">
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
