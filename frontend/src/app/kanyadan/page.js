"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

/* --- small inline icon set (stroke = currentColor) --- */
const I = {
  rings: (
    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="9" cy="15" r="6" />
      <circle cx="15" cy="15" r="6" />
      <path d="M9 4l3 3 3-3M12 7V2" />
    </svg>
  ),
  hand: (
    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 13c0-5 4-9 8-9s8 4 8 9M6 13a2 2 0 1 1 4 0v2m4-2a2 2 0 1 1 4 0M3 15h18l-2 5H5l-2-5Z" />
    </svg>
  ),
  handsHeart: (
    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M12 8.5l-1-1a2.2 2.2 0 0 0-3.2 3L12 15l4.2-4.4a2.2 2.2 0 0 0-3.2-3l-1 1Z" />
      <path d="M3 15l4 4h10l4-4M3 15v-3M21 15v-3" />
    </svg>
  ),
  userCheck: (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="9" cy="8" r="3.5" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 12l2 2 4-4" />
    </svg>
  ),
  doc: (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M6 2h8l4 4v16H6V2Z" /><path d="M14 2v4h4M9 12h6M9 16h6" />
    </svg>
  ),
  shield: (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5l8-3Z" /><path d="m8.5 12 2.5 2.5 4.5-5" />
    </svg>
  ),
  gift: (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 9h16v11H4V9ZM2 9h20M12 9v11M12 9S9 3 6.5 5 12 9 12 9Zm0 0s3-6 5.5-4S12 9 12 9Z" />
    </svg>
  ),
  q: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.8.4-1.4 1-1.4 1.9M12 17h.01" />
    </svg>
  ),
  chevron: (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-saffron transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
};

export default function KanyadanPage() {
  const { t } = useLanguage();

  const [form, setForm] = useState({
    applicantName: "",
    membershipId: "",
    daughterName: "",
    district: "",
    marriageDate: ""
  });
  const [status, setStatus] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [districts, setDistricts] = useState([]);

  useEffect(() => {
    apiFetch("/api/locations/districts")
      .then((d) => setDistricts(d.districts || []))
      .catch(() => setDistricts([]));
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus("loading");
    try {
      await apiFetch("/api/kanyadan", { method: "POST", body: JSON.stringify(form) });
      setStatus("success");
      setForm({ applicantName: "", membershipId: "", daughterName: "", district: "", marriageDate: "" });
    } catch (err) {
      setErrorMsg(err.status === 401 ? t("kanyadan.loginRequired") : err.message);
      setStatus("error");
    }
  }

  const FEATURES = [
    { icon: I.rings, title: t("kanyadan.f1.title"), desc: t("kanyadan.f1.desc") },
    { icon: I.hand, title: t("kanyadan.f2.title"), desc: t("kanyadan.f2.desc") },
    { icon: I.handsHeart, title: t("kanyadan.f3.title"), desc: t("kanyadan.f3.desc") }
  ];

  const STEPS = [
    { n: "01", icon: I.userCheck, title: t("kanyadan.s1.title"), desc: t("kanyadan.s1.desc") },
    { n: "02", icon: I.doc, title: t("kanyadan.s2.title"), desc: t("kanyadan.s2.desc") },
    { n: "03", icon: I.shield, title: t("kanyadan.s3.title"), desc: t("kanyadan.s3.desc") },
    { n: "04", icon: I.gift, title: t("kanyadan.s4.title"), desc: t("kanyadan.s4.desc") }
  ];

  const FAQS = [
    { q: t("kanyadan.q1"), a: t("kanyadan.a1") },
    { q: t("kanyadan.q2"), a: t("kanyadan.a2") },
    { q: t("kanyadan.q3"), a: t("kanyadan.a3") },
    { q: t("kanyadan.q4"), a: t("kanyadan.a4") }
  ];

  return (
    <div>
      {/* ---------------- HERO ---------------- */}
      <section
        className="relative flex min-h-[440px] items-center border-b border-navy/5 bg-cream bg-cover bg-[position:78%_center] bg-no-repeat sm:min-h-[520px] sm:bg-right"
        style={{ backgroundImage: "url('/img/kanyadan-hero.png')" }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-cream via-cream/90 to-cream/20 sm:via-cream/75 sm:to-transparent" />
        <div className="relative mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-xl">
            <p className="font-hi text-xs font-bold uppercase tracking-widest text-saffron">{t("kanyadan.heroKicker")}</p>
            <h1 className="font-hi mt-3 text-3xl font-bold leading-tight text-navy sm:text-4xl lg:text-5xl">
              {t("kanyadan.heroTitleA")} <span className="text-saffron">{t("kanyadan.heroTitleB")}</span>
            </h1>
            <p className="font-hi mt-4 text-lg text-navy/75">{t("kanyadan.heroTagline")}</p>
            <p className="font-hi mt-4 max-w-md leading-relaxed text-navy/60">{t("kanyadan.intro")}</p>
            <a href="#apply" className="btn-primary mt-7">
              <span className="inline-flex items-center gap-2">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M12 21s-7-4.5-9.5-9A5 5 0 0 1 12 6a5 5 0 0 1 9.5 6C19 16.5 12 21 12 21Z" />
                </svg>
                {t("kanyadan.heroCta")}
              </span>
            </a>
          </div>
        </div>
      </section>

      {/* ---------------- BODY ---------------- */}
      <div className="section grid gap-8 lg:grid-cols-[1.55fr_1fr] lg:items-start lg:gap-10">
        <div className="space-y-12">
          {/* feature cards */}
          <div className="grid gap-5 sm:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex h-full flex-col rounded-xl border border-navy/10 bg-white p-5 shadow-sm">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-saffron/10 text-saffron">
                  {f.icon}
                </div>
                <h3 className="font-hi mt-3 min-h-[2.75rem] text-[15px] font-bold leading-snug text-navy">{f.title}</h3>
                <p className="font-hi mt-1 text-sm leading-relaxed text-navy/60">{f.desc}</p>
              </div>
            ))}
          </div>

          {/* process */}
          <div>
            <h2 className="font-hi text-xl font-bold text-navy sm:text-2xl">{t("kanyadan.processTitle")}</h2>
            <div className="relative mt-8 grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              <div className="absolute left-[12%] right-[12%] top-8 hidden border-t-2 border-dashed border-saffron/40 lg:block" />
              {STEPS.map((s) => (
                <div key={s.n} className="relative flex flex-col items-center text-center">
                  <div className="relative">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-saffron/15 text-saffron ring-4 ring-cream">
                      {s.icon}
                    </div>
                    <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-navy text-[11px] font-bold text-white ring-2 ring-cream">
                      {s.n}
                    </span>
                  </div>
                  <h3 className="font-hi mt-3 text-sm font-bold text-navy">{s.title}</h3>
                  <p className="font-hi mt-1 text-xs leading-relaxed text-navy/55">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* faq */}
          <div>
            <h2 className="font-hi text-xl font-bold text-navy sm:text-2xl">{t("kanyadan.faqTitle")}</h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {FAQS.map((f) => (
                <details
                  key={f.q}
                  className="group h-fit rounded-xl border border-navy/10 bg-white p-4 shadow-sm transition-colors open:border-saffron/30 open:bg-saffron/5 [&::-webkit-details-marker]:hidden"
                >
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-3">
                    <span className="flex items-start gap-2 font-hi text-sm font-semibold text-navy">
                      <span className="mt-0.5 shrink-0 text-saffron">{I.q}</span>
                      {f.q}
                    </span>
                    {I.chevron}
                  </summary>
                  <p className="font-hi mt-2 pl-6 text-sm leading-relaxed text-navy/60">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>

        {/* application form (wrapper is the grid cell; form stays content-height & sticky) */}
        <div className="scroll-mt-24" id="apply">
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-navy/10 bg-white p-6 shadow-sm lg:sticky lg:top-24"
        >
          <div>
            <h2 className="font-hi text-xl font-bold text-navy">{t("kanyadan.formTitle")}</h2>
            <p className="font-hi mt-1 text-sm text-navy/55">{t("kanyadan.formSubtitle")}</p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="label">{t("kanyadan.applicantName")} *</label>
              <input
                required
                className="input"
                placeholder={t("kanyadan.applicantPlaceholder")}
                value={form.applicantName}
                onChange={set("applicantName")}
              />
            </div>
            <div>
              <label className="label">{t("kanyadan.membershipId")} *</label>
              <input
                required
                className="input"
                placeholder="AEWA-A-000123"
                value={form.membershipId}
                onChange={set("membershipId")}
              />
            </div>
            <div>
              <label className="label">{t("kanyadan.daughterName")} *</label>
              <input
                required
                className="input"
                placeholder={t("kanyadan.daughterPlaceholder")}
                value={form.daughterName}
                onChange={set("daughterName")}
              />
            </div>
            <div>
              <label className="label">{t("kanyadan.district")} *</label>
              {districts.length > 0 ? (
                <select required className="input" value={form.district} onChange={set("district")}>
                  <option value="">{t("kanyadan.selectDistrict")}</option>
                  {districts.map((d) => (
                    <option key={d._id || d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input required className="input" value={form.district} onChange={set("district")} />
              )}
            </div>
            <div>
              <label className="label">{t("kanyadan.marriageDate")} *</label>
              <input type="date" required className="input" value={form.marriageDate} onChange={set("marriageDate")} />
            </div>
          </div>

          <button type="submit" className="btn-primary w-full" disabled={status === "loading"}>
            <span className="flex items-center justify-center gap-2">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z" />
              </svg>
              {status === "loading" ? t("kanyadan.sending") : t("kanyadan.submit")}
            </span>
          </button>

          {status === "success" && <p className="text-sm font-semibold text-green">{t("kanyadan.success")}</p>}
          {status === "error" && <p className="text-sm font-semibold text-red-600">{errorMsg}</p>}

          <div className="flex gap-2 rounded-lg bg-saffron/10 p-3 text-xs leading-relaxed text-navy/70">
            <span className="mt-0.5 shrink-0 text-saffron">{I.q}</span>
            <span>
              <b className="text-navy">{t("kanyadan.noteLabel")}</b> {t("kanyadan.noteText")}
            </span>
          </div>
        </form>
        </div>
      </div>
    </div>
  );
}
