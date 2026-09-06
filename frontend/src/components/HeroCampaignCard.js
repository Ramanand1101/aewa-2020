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
    <div className="card card-hover relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-saffron/10 blur-2xl" />
      <span className="eyebrow relative text-saffron">{t("heroCard.label")}</span>
      {latestCase && (
        <p className="font-hi relative mt-2 text-sm text-navy/70">
          {t("heroCard.latestAlert")} #{latestCase.alertNumber} — {latestCase.memberName}
        </p>
      )}
      <p className="relative mt-3 text-3xl font-extrabold tracking-tight text-navy">
        ₹{totalDisbursed !== null ? totalDisbursed.toLocaleString("en-IN") : "…"}
        <span className="ml-1.5 text-xs font-medium text-navy/50">{t("heroCard.totalDisbursed")}</span>
      </p>
      <div className="relative mt-5">
        <Link href="/vyawastha-shulk" className="btn-primary px-6 py-2.5 text-sm">{t("heroCard.payShulk")}</Link>
      </div>
    </div>
  );
}
