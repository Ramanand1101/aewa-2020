"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const USER_TYPE_META = {
  A: { titleKey: "categoryStats.a.title", subtitleKey: "categoryStats.a.subtitle", color: "bg-navy text-cream", box: "border-t-navy bg-navy/[0.04]" },
  B: { titleKey: "categoryStats.b.title", subtitleKey: "categoryStats.b.subtitle", color: "bg-green text-cream", box: "border-t-green bg-green/[0.08]" },
  C: { titleKey: "categoryStats.c.title", subtitleKey: "categoryStats.c.subtitle", color: "bg-saffron text-navy", box: "border-t-saffron bg-saffron/[0.08]" },
  D: { titleKey: "categoryStats.d.title", subtitleKey: "categoryStats.d.subtitle", color: "bg-gold text-navy", box: "border-t-gold bg-gold/[0.1]" }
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
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
        {Object.entries(USER_TYPE_META).map(([key, meta]) => (
          <div key={key} className={`card card-hover flex min-h-[240px] flex-col justify-between border-t-4 ${meta.box}`}>
            <div>
              <span className={`round-2xl inline-flex h-14 w-14 items-center justify-center text-xl font-bold shadow-sm ${meta.color}`}>
                {key}
              </span>
              <h3 className="font-hi mt-4 text-xl font-bold text-navy">{t(meta.titleKey)}</h3>
            </div>
            <div className="mt-6">
              <div className="text-4xl font-extrabold tracking-tight text-saffron">
                {counts ? counts[key]?.toLocaleString("en-IN") : "…"}
                <span className="ml-1.5 text-xs font-medium text-navy/50">{t("categoryStats.total")}</span>
              </div>
              {fees && fees[key] > 0 && (
                <div className="mt-2 text-sm font-semibold text-navy/70">
                  {lang === "hi" ? "जॉइनिंग शुल्क: " : "Joining fee: "}
                  <span className="text-navy">₹{Number(fees[key]).toLocaleString("en-IN")}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-8 text-center text-sm font-semibold text-navy/70">
        {t("categoryStats.totalUsers")} <span className="text-green">{total !== null ? total.toLocaleString("en-IN") : "…"}</span>
      </p>
    </div>
  );
}
