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
    { label: t("home.impact.members"), value: members },
    { label: t("home.impact.completedCases"), value: completedCases },
    { label: t("home.impact.totalDisbursed"), value: totalDisbursed, prefix: "₹" }
  ];

  return (
    <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
      {stats.map((s) => (
        <div key={s.label} className="text-center sm:text-left">
          <div className="text-4xl font-extrabold leading-none text-green sm:text-5xl">
            {s.value !== null && s.value !== undefined
              ? `${s.prefix || ""}${s.value.toLocaleString("en-IN")}`
              : "…"}
          </div>
          <p className="font-hi mt-3 text-sm font-semibold text-navy/70">{s.label}</p>
        </div>
      ))}
    </div>
  );
}
