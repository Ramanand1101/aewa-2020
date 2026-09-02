"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const USER_TYPE_META = {
  A: { titleKey: "categoryStats.a.title", ring: "text-navy" },
  B: { titleKey: "categoryStats.b.title", ring: "text-green" },
  C: { titleKey: "categoryStats.c.title", ring: "text-saffron" },
  D: { titleKey: "categoryStats.d.title", ring: "text-gold" }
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
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(USER_TYPE_META).map(([key, meta]) => (
          <div key={key} className="flex flex-col items-center text-center">
            <div className={`round-full flex h-24 w-24 items-center justify-center border-[5px] border-gold bg-white ${meta.ring}`}>
              <span className="text-3xl font-extrabold">{key}</span>
            </div>
            <h3 className="font-hi mt-4 text-lg font-bold">{t(meta.titleKey)}</h3>
            <p className="mt-1 text-sm text-white/85">
              <span className="text-xl font-extrabold">{counts ? counts[key]?.toLocaleString("en-IN") : "…"}</span>{" "}
              {t("categoryStats.total")}
            </p>
            {fees && fees[key] > 0 && (
              <p className="mt-1 text-sm font-semibold text-white/90">
                {lang === "hi" ? "जॉइनिंग शुल्क: " : "Joining fee: "}₹{Number(fees[key]).toLocaleString("en-IN")}
              </p>
            )}
          </div>
        ))}
      </div>
      <p className="mt-10 text-center text-sm font-semibold text-white/90">
        {t("categoryStats.totalUsers")}{" "}
        <span className="text-lg font-extrabold">{total !== null ? total.toLocaleString("en-IN") : "…"}</span>
      </p>
    </div>
  );
}
