"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/LanguageContext";

/* ------------------------------------------------------------------ */
/*  Flat single-colour crowd silhouette — a "seva" scene: giving a     */
/*  donation box, serving meals from a van, children eating, and a     */
/*  graduate celebrating.  Pure SVG, one colour like charity footers.  */
/* ------------------------------------------------------------------ */
function FooterCrowd() {
  const C = "#3f6ea5"; // silhouette colour
  const B = "#E8E1D3"; // footer background (warm sand), used for cut-outs

  const Limb = ({ w = 12, ...props }) => <line strokeLinecap="round" strokeWidth={w} {...props} />;
  const Head = ({ cx = 0, cy = -118, r = 12 }) => <circle cx={cx} cy={cy} r={r} />;
  const Torso = () => <path d="M-15 -114 Q 0 -119 15 -114 L 13 -66 Q 0 -60 -13 -66 Z" />;

  const POSES = {
    stand: (
      <>
        <Head />
        <Torso />
        <Limb x1={-7} y1={-66} x2={-10} y2={0} />
        <Limb x1={7} y1={-66} x2={11} y2={0} />
        <Limb x1={-13} y1={-110} x2={-16} y2={-58} />
        <Limb x1={13} y1={-110} x2={16} y2={-58} />
      </>
    ),
    cheer: (
      <>
        <Head />
        <Torso />
        <Limb x1={-7} y1={-66} x2={-10} y2={0} />
        <Limb x1={7} y1={-66} x2={11} y2={0} />
        <Limb x1={-13} y1={-110} x2={-30} y2={-146} />
        <Limb x1={13} y1={-110} x2={30} y2={-146} />
      </>
    ),
    reach: (
      <>
        <Head cx={4} />
        <Torso />
        <Limb x1={-7} y1={-66} x2={-10} y2={0} />
        <Limb x1={7} y1={-66} x2={12} y2={0} />
        <Limb x1={-12} y1={-108} x2={12} y2={-88} />
        <Limb x1={12} y1={-88} x2={36} y2={-80} />
        <Limb x1={-10} y1={-100} x2={12} y2={-82} w={10} />
        <Limb x1={12} y1={-82} x2={34} y2={-74} />
      </>
    ),
    give: (
      <>
        <Head cx={2} />
        <Torso />
        <Limb x1={-7} y1={-66} x2={-12} y2={0} />
        <Limb x1={7} y1={-66} x2={12} y2={0} />
        <Limb x1={-12} y1={-108} x2={10} y2={-88} />
        <Limb x1={10} y1={-88} x2={30} y2={-82} />
        <Limb x1={-10} y1={-100} x2={12} y2={-80} />
        <Limb x1={12} y1={-80} x2={30} y2={-74} />
        {/* donation box with ₹ cut-out */}
        <rect x={26} y={-96} width={32} height={28} rx={2} />
        <text x={42} y={-75} textAnchor="middle" fontSize="17" fontWeight="700" fill={B} stroke="none">
          ₹
        </text>
      </>
    ),
    sit: (
      <>
        <Head cy={-86} r={11} />
        <path d="M-12 -78 Q 0 -83 12 -78 L 11 -32 Q 0 -28 -11 -32 Z" />
        <Limb x1={0} y1={-30} x2={30} y2={-28} w={13} />
        <Limb x1={30} y1={-28} x2={31} y2={0} />
        <Limb x1={0} y1={-30} x2={24} y2={-22} />
        <Limb x1={24} y1={-22} x2={19} y2={0} />
        <Limb x1={6} y1={-72} x2={20} y2={-64} />
        <Limb x1={20} y1={-64} x2={9} y2={-82} />
        <ellipse cx={24} cy={-38} rx={12} ry={4} />
      </>
    ),
    kneel: (
      <>
        <g transform="rotate(-9)">
          <Head />
          <Torso />
        </g>
        <Limb x1={2} y1={-62} x2={22} y2={-38} />
        <Limb x1={22} y1={-38} x2={24} y2={0} />
        <Limb x1={-4} y1={-62} x2={-20} y2={-22} />
        <Limb x1={-20} y1={-22} x2={-42} y2={-4} />
        <Limb x1={-4} y1={-106} x2={18} y2={-92} />
        <Limb x1={18} y1={-92} x2={42} y2={-84} />
        <ellipse cx={46} cy={-82} rx={13} ry={4} />
      </>
    ),
    walk: (
      <>
        <Head cx={3} />
        <Torso />
        <Limb x1={0} y1={-66} x2={18} y2={0} />
        <Limb x1={0} y1={-66} x2={-16} y2={0} />
        <Limb x1={-12} y1={-108} x2={10} y2={-94} />
        <Limb x1={10} y1={-94} x2={30} y2={-90} />
        <Limb x1={12} y1={-106} x2={30} y2={-94} w={10} />
        <rect x={26} y={-100} width={36} height={8} rx={4} />
      </>
    ),
    jump: (
      <g transform="translate(0 -20)">
        <Head />
        <Torso />
        <Limb x1={-6} y1={-62} x2={-20} y2={-38} />
        <Limb x1={-20} y1={-38} x2={-2} y2={-24} />
        <Limb x1={6} y1={-62} x2={22} y2={-42} />
        <Limb x1={22} y1={-42} x2={8} y2={-22} />
        <Limb x1={-12} y1={-110} x2={-26} y2={-144} />
        <Limb x1={12} y1={-110} x2={26} y2={-144} />
      </g>
    ),
    grad: (
      <>
        <Head />
        <g stroke="none">
          <rect x={-17} y={-146} width={34} height={7} rx={1} transform="rotate(-6)" />
          <rect x={-3} y={-142} width={6} height={7} />
          <line x1={15} y1={-142} x2={21} y2={-127} stroke={C} strokeWidth={2.5} />
          <circle cx={21} cy={-126} r={3.2} />
        </g>
        <Torso />
        <Limb x1={-7} y1={-66} x2={-10} y2={0} />
        <Limb x1={7} y1={-66} x2={11} y2={0} />
        <Limb x1={-13} y1={-110} x2={-28} y2={-146} />
        <Limb x1={13} y1={-110} x2={28} y2={-146} />
      </>
    )
  };

  const P = ({ x, s = 1, pose = "stand", flip = false, fill = C }) => (
    <g transform={`translate(${x} 200) scale(${flip ? -s : s} ${s})`} fill={fill} stroke={fill}>
      {POSES[pose]}
    </g>
  );

  return (
    <svg
      className="block h-44 w-full sm:h-64"
      viewBox="0 0 1440 285"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      {/* faint back row for depth */}
      <g opacity="0.35">
        <P x={120} s={0.9} fill="#6f93bd" />
        <P x={470} s={0.95} pose="walk" flip fill="#6f93bd" />
        <P x={980} s={0.9} fill="#6f93bd" />
        <P x={1180} s={0.95} pose="stand" flip fill="#6f93bd" />
      </g>

      {/* left — handing over a donation box */}
      <P x={60} s={1} pose="give" />
      <P x={190} s={1} pose="reach" flip />

      {/* seated meal cluster + server */}
      <P x={260} s={1} pose="sit" />
      <P x={312} s={0.62} pose="sit" />
      <P x={360} s={0.95} pose="sit" flip />
      <P x={404} s={0.55} pose="sit" />
      <P x={452} s={1} pose="kneel" />

      {/* delivery van */}
      <g fill={C} stroke={C}>
        <rect x={545} y={60} width={215} height={120} rx={10} />
        <path d="M760 88 h44 q14 0 22 12 l14 28 v40 q0 12 -12 12 h-68 Z" />
        <rect x={520} y={168} width={330} height={22} rx={6} />
        <circle cx={612} cy={192} r={24} />
        <circle cx={790} cy={192} r={24} />
        <circle cx={612} cy={192} r={9} fill={B} />
        <circle cx={790} cy={192} r={9} fill={B} />
        {/* light logo panel */}
        <rect x={572} y={80} width={150} height={70} rx={8} fill={B} stroke="none" />
        <circle cx={598} cy={115} r={15} fill={C} />
        <text x={624} y={110} fontSize="20" fontWeight="800" fill={C} stroke="none">AEWA</text>
        <text x={624} y={132} fontSize="12" fill={C} stroke="none">सहयोग टीम</text>
      </g>
      <P x={520} s={1} pose="kneel" flip />

      {/* right of van — serving line */}
      <P x={905} s={1} pose="walk" />
      <P x={968} s={0.95} pose="reach" flip />
      <P x={1024} s={1} pose="kneel" />
      <P x={1070} s={0.6} pose="sit" />
      <P x={1120} s={1} pose="stand" flip />
      <P x={1170} s={0.95} pose="walk" />

      {/* right — celebration */}
      <P x={1250} s={0.72} pose="jump" />
      <circle cx={1288} cy={38} r={11} fill={C} />
      <P x={1312} s={0.78} pose="jump" flip />
      <P x={1372} s={1} pose="grad" />
      <P x={1420} s={0.9} pose="cheer" flip />

      {/* van + feet shadow on the ground */}
      <ellipse cx={700} cy={203} rx={185} ry={9} fill="#2f6b45" opacity="0.25" />

      {/* grassy ground + layered green waves */}
      <path d="M0 200 Q 360 193 720 199 T 1440 199 V 285 H 0 Z" fill="#8FBF9C" />
      <path d="M0 224 C 240 208 480 240 720 230 S 1200 214 1440 233 V 285 H 0 Z" fill="#63A87A" />
      <path d="M0 251 C 300 237 620 267 960 253 S 1320 250 1440 255 V 285 H 0 Z" fill="#3E8E5A" />

      {/* shrubs at the edges */}
      <g fill="#63A87A">
        <ellipse cx={24} cy={198} rx={32} ry={22} />
        <ellipse cx={54} cy={201} rx={22} ry={15} />
        <ellipse cx={1418} cy={197} rx={34} ry={24} />
        <ellipse cx={1386} cy={201} rx={21} ry={15} />
      </g>

      {/* grass tufts along the ground */}
      <g stroke="#5FA974" strokeWidth={2.6} strokeLinecap="round" fill="none">
        {Array.from({ length: 46 }).map((_, i) => {
          const x = 14 + i * 31 + (i % 3) * 5;
          const h = 9 + (i % 4) * 3;
          return (
            <path
              key={i}
              d={`M${x} 202 q -3 -${h} -6 -${h + 2} M${x} 202 q 0 -${h + 3} 1 -${h + 5} M${x} 202 q 3 -${h} 6 -${h + 2}`}
            />
          );
        })}
      </g>
    </svg>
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
  },
  {
    label: "Instagram",
    href: "#",
    path: "M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38a3.7 3.7 0 0 1-1.38.9c-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38a3.7 3.7 0 0 1 1.38-.9c.42-.16 1.06-.36 2.23-.41C8.42 2.17 8.8 2.16 12 2.16Zm0 3.68a6.16 6.16 0 1 0 0 12.32 6.16 6.16 0 0 0 0-12.32Zm0 10.16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.4-10.4a1.44 1.44 0 1 1-2.88 0 1.44 1.44 0 0 1 2.88 0Z"
  },
  {
    label: "Twitter / X",
    href: "#",
    path: "M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.22-6.82-5.96 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.01 4.13H5.05l12.03 15.64Z"
  },
  {
    label: "YouTube",
    href: "#",
    path: "M23.5 6.5a3 3 0 0 0-2.1-2.1C19.5 3.9 12 3.9 12 3.9s-7.5 0-9.4.5A3 3 0 0 0 .5 6.5 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.5 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.5ZM9.6 15.5v-7l6.3 3.5-6.3 3.5Z"
  },
  {
    label: "LinkedIn",
    href: "#",
    path: "M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.42v1.56h.05c.48-.9 1.63-1.85 3.36-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29ZM5.34 7.43a2.07 2.07 0 1 1 0-4.13 2.07 2.07 0 0 1 0 4.13ZM7.12 20.45H3.55V9h3.57v11.45ZM22.22 0H1.77C.8 0 0 .78 0 1.75v20.5C0 23.22.8 24 1.77 24h20.45c.98 0 1.78-.78 1.78-1.75V1.75C24 .78 23.2 0 22.22 0Z"
  }
];

export default function Footer() {
  const { t } = useLanguage();
  const year = new Date().getFullYear();

  const linkCls = "text-navy/70 transition hover:text-saffron";

  return (
    <footer className="bg-[#E8E1D3] text-navy">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.5fr_1fr_1fr] lg:px-8">
        {/* Brand + description + socials */}
        <div>
          <img
            src="/img/logo-aewa.jpg"
            alt={t("nav.orgName")}
            className="logo-round h-16 w-16 rounded-full object-cover ring-1 ring-navy/10"
          />
          <p className="mt-3 text-sm font-semibold text-navy/70">Agriculture Employee Association (AEWA)</p>

          <p className="font-hi mt-2 max-w-md text-sm leading-relaxed text-navy/60">
            एवा (AEWA) का उद्देश्य कृषि व्यापार करने वाली कम्पनियों में कार्यरत सदस्यों के हितों का संरक्षण एवं संवर्धन करना है।
          </p>
          <p className="mt-1 max-w-md text-sm leading-relaxed text-navy/55">
            AEWA works to protect and promote the interests of members employed in agri-business companies.
          </p>

          <div className="mt-5 text-xs font-bold uppercase tracking-widest text-navy/50">
            {t("footer.followUs")}
          </div>
          <div className="mt-3 flex items-center gap-3">
            {SOCIALS.map((s) => (
              <a
                key={s.label}
                href={s.href}
                aria-label={s.label}
                target={s.href.startsWith("http") ? "_blank" : undefined}
                rel={s.href.startsWith("http") ? "noopener noreferrer" : undefined}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-green shadow-sm ring-1 ring-navy/10 transition hover:bg-green hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                  <path d={s.path} />
                </svg>
              </a>
            ))}
          </div>
        </div>

        {/* Quick links */}
        <div>
          <div className="font-serif mb-4 text-xs font-bold uppercase tracking-widest text-navy">
            {t("footer.quickLinks")}
          </div>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/about" className={linkCls}>{t("footer.aboutUs")}</Link></li>
            <li><Link href="/niyamawali" className={linkCls}>{t("footer.niyamawali")}</Link></li>
            <li><Link href="/register" className={linkCls}>{t("footer.register")}</Link></li>
          </ul>
        </div>

        {/* More */}
        <div>
          <div className="font-serif mb-4 text-xs font-bold uppercase tracking-widest text-navy">
            {t("footer.more")}
          </div>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/kanyadan" className={linkCls}>{t("footer.kanyadanYojana")}</Link></li>
            <li><Link href="/vyawastha-shulk" className={linkCls}>{t("footer.vyawasthaShulk")}</Link></li>
            <li><Link href="/login" className={linkCls}>{t("footer.districtLogin")}</Link></li>
          </ul>
        </div>

      </div>

      {/* bottom bar */}
      <div className="border-t border-navy/10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-navy/50 sm:flex-row sm:px-6 lg:px-8">
          <span>{t("footer.charityLine")}</span>
          <span>{t("footer.copyright").replace("{year}", year)}</span>
        </div>
      </div>

      {/* community / donation illustration */}
      <FooterCrowd />
    </footer>
  );
}
