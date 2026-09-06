"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

// Light green + yellow only. Two green cards, one yellow, one pale-green tint.
const CATS = {
  A: { key: "categoryStats.a.title", card: "bg-saffron text-white", sub: "text-white/75", pill: "border-white/60 text-white hover:bg-white hover:text-ink" },
  B: { key: "categoryStats.b.title", card: "bg-green text-white", sub: "text-white/80", pill: "border-white/60 text-white hover:bg-white hover:text-ink" },
  C: { key: "categoryStats.c.title", card: "bg-gold text-ink", sub: "text-ink/70", pill: "border-ink text-ink hover:bg-ink hover:text-white" },
  D: { key: "categoryStats.d.title", card: "bg-green/[0.14] text-ink", sub: "text-ink/60", pill: "border-ink text-ink hover:bg-ink hover:text-white" }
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
            className={`round-xl flex flex-col justify-between p-6 shadow-card transition duration-200 hover:-translate-y-1 hover:shadow-lifted sm:p-7 ${c.card}`}
          >
            <div>
              <div className="flex justify-end">
                <span className="round-full border border-current px-2.5 py-0.5 text-xs font-bold opacity-80">{key}</span>
              </div>

              <div className="mt-4 text-5xl font-extrabold leading-none tracking-tight sm:text-6xl">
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
      <p className="mt-8 text-center text-sm font-semibold text-ink/70">
        {t("categoryStats.totalUsers")} <span className="text-green">{total !== null ? total.toLocaleString("en-IN") : "…"}</span>
      </p>
    </div>
  );
}
