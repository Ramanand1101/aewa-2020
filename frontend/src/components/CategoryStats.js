"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

// Agriculture-themed line icons (24×24, stroke = currentColor).
const ICONS = {
  wheat:
    "M12 22V8 M12 8c-2.4 0-4-1.8-4-4.5 2.4 0 4 1.8 4 4.5Z M12 8c2.4 0 4-1.8 4-4.5-2.4 0-4 1.8-4 4.5Z M12 13c-2.4 0-4-1.8-4-4.5 2.4 0 4 1.8 4 4.5Z M12 13c2.4 0 4-1.8 4-4.5-2.4 0-4 1.8-4 4.5Z M12 18c-2.4 0-4-1.8-4-4.5 2.4 0 4 1.8 4 4.5Z M12 18c2.4 0 4-1.8 4-4.5-2.4 0-4 1.8-4 4.5Z",
  sprout:
    "M7 20h10 M12 20c0-5 .5-7 3.5-9 M12 20c0-4-1.5-6-4.5-7.5 M12 11C8.7 11 7 8.8 7 5.5c3.3 0 5 2.2 5 5.5Z M12 11c3.3 0 5-2.2 5-5.5-3.3 0-5 2.2-5 5.5Z",
  tractor:
    "M7 18a3.5 3.5 0 100-7 3.5 3.5 0 000 7Z M18.5 19a2.5 2.5 0 100-5 2.5 2.5 0 000 5Z M7 11V5h4l2.6 6H19v4 M7 6H3",
  sun:
    "M12 7.5a4.5 4.5 0 100 9 4.5 4.5 0 000-9Z M12 2v2.5 M12 19.5V22 M4.5 12H2 M22 12h-2.5 M5 5l1.7 1.7 M17.3 17.3 19 19 M19 5l-1.7 1.7 M6.7 17.3 5 19"
};

// Three hues across the four cards: deep forest (navy), leaf green, turmeric gold,
// then a pale-green tint for the fourth.
const CATS = {
  A: { key: "categoryStats.a.title", icon: ICONS.wheat, card: "bg-navy text-cream", sub: "text-cream/70", pill: "border-cream/60 text-cream hover:bg-cream hover:text-navy" },
  B: { key: "categoryStats.b.title", icon: ICONS.sprout, card: "bg-green text-navy", sub: "text-navy/70", pill: "border-navy text-navy hover:bg-navy hover:text-cream" },
  C: { key: "categoryStats.c.title", icon: ICONS.tractor, card: "bg-gold text-navy", sub: "text-navy/70", pill: "border-navy text-navy hover:bg-navy hover:text-cream" },
  D: { key: "categoryStats.d.title", icon: ICONS.sun, card: "bg-green/[0.14] text-navy", sub: "text-navy/60", pill: "border-navy text-navy hover:bg-navy hover:text-cream" }
};

export default function CategoryStats() {
  const { t, lang } = useLanguage();
  const [counts, setCounts] = useState(null);
  const [total, setTotal] = useState(null);
  const [fees, setFees] = useState(null);

  useEffect(() => {
    apiFetch("/api/stats")
      .then((d) => {
        setCounts(d.counts);
        setTotal(d.total);
      })
      .catch(() => {});
    apiFetch("/api/payment-config")
      .then((d) => setFees(d.config?.joiningFees || null))
      .catch(() => {});
  }, []);

  return (
    <div>
      <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(CATS).map(([key, c]) => (
          <div
            key={key}
            className={`round-xl flex flex-col justify-between p-6 shadow-[9px_9px_0_0_#1b2c21] transition-transform duration-200 hover:-translate-y-1 sm:p-7 ${c.card}`}
          >
            <div>
              <div className="flex items-start justify-between">
                <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={c.icon} />
                </svg>
                <span className="round-full border border-current px-2.5 py-0.5 text-xs font-bold opacity-80">{key}</span>
              </div>

              <div className="mt-6 text-5xl font-extrabold leading-none tracking-tight sm:text-6xl">
                {counts ? (counts[key] ?? 0).toLocaleString("en-IN") : "…"}
              </div>
              <p className={`mt-2 text-[11px] font-bold uppercase tracking-widest ${c.sub}`}>{t("categoryStats.total")}</p>

              <h3 className="font-hi mt-4 text-lg font-bold">{t(c.key)}</h3>
              {fees && fees[key] > 0 && (
                <p className={`mt-1 text-sm font-semibold ${c.sub}`}>
                  {lang === "hi" ? "जॉइनिंग शुल्क: ₹" : "Joining fee: ₹"}
                  {Number(fees[key]).toLocaleString("en-IN")}
                </p>
              )}
            </div>

            <Link
              href="/register"
              className={`round-full mt-7 inline-flex items-center gap-2 self-start border-2 px-4 py-2 text-[11px] font-bold uppercase tracking-widest transition ${c.pill}`}
            >
              {t("nav.register")} <span aria-hidden>→</span>
            </Link>
          </div>
        ))}
      </div>
      <p className="mt-8 text-center text-sm font-semibold text-navy/70">
        {t("categoryStats.totalUsers")} <span className="text-green">{total !== null ? total.toLocaleString("en-IN") : "…"}</span>
      </p>
    </div>
  );
}
