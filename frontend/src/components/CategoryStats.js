"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const USER_TYPE_META = {
  A: { titleKey: "categoryStats.a.title", subtitleKey: "categoryStats.a.subtitle", color: "bg-navy" },
  B: { titleKey: "categoryStats.b.title", subtitleKey: "categoryStats.b.subtitle", color: "bg-green" },
  C: { titleKey: "categoryStats.c.title", subtitleKey: "categoryStats.c.subtitle", color: "bg-saffron" },
  D: { titleKey: "categoryStats.d.title", subtitleKey: "categoryStats.d.subtitle", color: "bg-navy/70" }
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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(USER_TYPE_META).map(([key, meta]) => (
          <div key={key} className="card flex flex-col justify-between">
            <div>
              <span className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white ${meta.color}`}>
                {key}
              </span>
              <h3 className="font-hi mt-3 text-lg font-bold text-navy">{t(meta.titleKey)}</h3>
              <p className="font-hi text-sm text-navy/60">{t(meta.subtitleKey)}</p>
            </div>
            <div className="mt-4">
              <div className="text-2xl font-extrabold text-saffron">
                {counts ? counts[key]?.toLocaleString("en-IN") : "…"}
                <span className="ml-1 text-xs font-medium text-navy/50">{t("categoryStats.total")}</span>
              </div>
              {fees && fees[key] > 0 && (
                <div className="mt-1 text-sm font-semibold text-navy/70">
                  {lang === "hi" ? "जॉइनिंग शुल्क: " : "Joining fee: "}
                  <span className="text-navy">₹{Number(fees[key]).toLocaleString("en-IN")}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-6 text-center text-sm font-semibold text-navy/70">
        {t("categoryStats.totalUsers")} <span className="text-green">{total !== null ? total.toLocaleString("en-IN") : "…"}</span>
      </p>
    </div>
  );
}
