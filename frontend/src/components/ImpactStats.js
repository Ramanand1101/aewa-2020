"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

export default function ImpactStats() {
  const { t } = useLanguage();
  const [members, setMembers] = useState(null);
  const [completedCases, setCompletedCases] = useState(null);
  const [totalDisbursed, setTotalDisbursed] = useState(null);

  useEffect(() => {
    apiFetch("/api/stats")
      .then((d) => setMembers(d.total))
      .catch(() => {});
    apiFetch("/api/sahyog")
      .then((d) => {
        setTotalDisbursed(d.totalDisbursed || 0);
        setCompletedCases((d.cases || []).filter((c) => c.status === "completed").length);
      })
      .catch(() => {});
  }, []);

  const stats = [
    { label: t("home.impact.members"), value: members, box: "border-t-green bg-green/[0.06]", num: "text-green" },
    { label: t("home.impact.completedCases"), value: completedCases, box: "border-t-saffron bg-saffron/[0.06]", num: "text-saffron" },
    { label: t("home.impact.totalDisbursed"), value: totalDisbursed, prefix: "₹", box: "border-t-gold bg-gold/[0.08]", num: "text-gold" }
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {stats.map((s) => (
        <div key={s.label} className={`card border-t-4 text-center ${s.box}`}>
          <div className={`text-3xl font-extrabold ${s.num}`}>
            {s.value !== null && s.value !== undefined ? `${s.prefix || ""}${s.value.toLocaleString("en-IN")}` : "…"}
          </div>
          <p className="font-hi mt-1 text-sm text-navy/60">{s.label}</p>
        </div>
      ))}
    </div>
  );
}
