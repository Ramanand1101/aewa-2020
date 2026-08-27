"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

export default function HeroCampaignCard() {
  const { t } = useLanguage();
  const [totalDisbursed, setTotalDisbursed] = useState(null);
  const [latestCase, setLatestCase] = useState(null);

  useEffect(() => {
    apiFetch("/api/sahyog")
      .then((d) => {
        setTotalDisbursed(d.totalDisbursed || 0);
        setLatestCase((d.cases || [])[0] || null);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="card bg-white/95">
      <p className="font-hi text-xs font-semibold uppercase tracking-wide text-saffron">{t("heroCard.label")}</p>
      {latestCase && (
        <p className="font-hi mt-1 text-sm text-navy/70">
          {t("heroCard.latestAlert")} #{latestCase.alertNumber} — {latestCase.memberName}
        </p>
      )}
      <p className="mt-3 text-2xl font-extrabold text-navy">
        ₹{totalDisbursed !== null ? totalDisbursed.toLocaleString("en-IN") : "…"}
        <span className="ml-1 text-xs font-medium text-navy/50">{t("heroCard.totalDisbursed")}</span>
      </p>
      <div className="mt-4">
        <Link href="/vyawastha-shulk" className="btn-primary block px-3 py-2 text-center text-sm">{t("heroCard.payShulk")}</Link>
      </div>
    </div>
  );
}
