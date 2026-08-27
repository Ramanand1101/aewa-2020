"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

export default function SahyogHighlights() {
  const { t } = useLanguage();
  const [cases, setCases] = useState(null);

  useEffect(() => {
    apiFetch("/api/sahyog")
      .then((d) => setCases((d.cases || []).slice(0, 6)))
      .catch(() => setCases([]));
  }, []);

  if (cases && cases.length === 0) return null;

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {(cases || Array.from({ length: 6 })).map((c, i) => (
        <div key={c?._id || i} className="card flex flex-col justify-between">
          {c ? (
            <>
              <div>
                <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${c.status === "completed" ? "bg-green/10 text-green" : "bg-saffron/10 text-saffron"}`}>
                  {c.status === "completed" ? t("home.sahyog.completed") : t("home.sahyog.ongoing")}
                </span>
                <h3 className="font-hi mt-3 font-bold text-navy">
                  {t("home.sahyog.alertLabel")} #{c.alertNumber} — {c.memberName}
                </h3>
                <p className="font-hi mt-1 text-sm text-navy/60">{t("home.sahyog.districtLabel")} {c.district}</p>
              </div>
              <div className="mt-4">
                <p className="text-xl font-extrabold text-saffron">₹{c.amountCollected.toLocaleString("en-IN")}</p>
              </div>
            </>
          ) : (
            <div className="h-24 animate-pulse rounded-lg bg-navy/5" />
          )}
        </div>
      ))}
    </div>
  );
}
