"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import JoiningFeeInfo from "@/components/JoiningFeeInfo";

export default function VyawasthaShulkPage() {
  const { t } = useLanguage();
  const [cfg, setCfg] = useState(null);

  useEffect(() => {
    apiFetch("/api/payment-config")
      .then((d) => setCfg(d.config))
      .catch(() => setCfg(null));
  }, []);

  return (
    <div className="section">
      <h1 className="text-3xl font-bold text-navy">{t("vyawastha.title")}</h1>
      <p className="font-hi mt-3 max-w-2xl text-navy/70">{t("vyawastha.intro")}</p>

      {/* Per-category joining fees with dynamic QR */}
      <div className="mt-8">
        <JoiningFeeInfo showAll />
      </div>

      <div className="mt-10 card">
        <h3 className="font-hi font-bold text-navy">{t("vyawastha.noteTitle")}</h3>
        <p className="font-hi mt-2 text-sm text-navy/65">{cfg?.note || t("vyawastha.noteText")}</p>
      </div>
    </div>
  );
}
