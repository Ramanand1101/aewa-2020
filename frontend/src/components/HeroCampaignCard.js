"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

export default function HeroCampaignCard() {
  const { t } = useLanguage();
  const [latestCase, setLatestCase] = useState(null);

  useEffect(() => {
    apiFetch("/api/sahyog")
      .then((d) => {
        setLatestCase((d.cases || [])[0] || null);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="card card-hover relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-saffron/10 blur-2xl" />
      <span className="eyebrow relative text-saffron">{t("heroCard.label")}</span>
      {latestCase && (
        <p className="font-hi relative mt-2 text-sm text-ink/70">
          {t("heroCard.latestAlert")} #{latestCase.alertNumber} — {latestCase.memberName}
        </p>
      )}
      <div className="relative mt-5">
        <Link href="/vyawastha-shulk" className="btn-primary px-6 py-2.5 text-sm">{t("heroCard.payShulk")}</Link>
      </div>
    </div>
  );
}
