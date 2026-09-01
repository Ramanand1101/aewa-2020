"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

// Order + labels for the reason groups.
const GROUPS = [
  { key: "death", label: "sahyogList.groupDeath" },
  { key: "medical", label: "sahyogList.groupMedical" },
  { key: "other", label: "sahyogList.groupOther" },
  { key: "kanyadan", label: "sahyogList.groupKanyadan" },
  { key: "education", label: "sahyogList.groupEducation" }
];

export default function SahyogListPage() {
  const { t } = useLanguage();
  const [data, setData] = useState({ cases: [], totalDisbursed: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/api/sahyog")
      .then(setData)
      .catch(() => setData({ cases: [], totalDisbursed: 0 }))
      .finally(() => setLoading(false));
  }, []);

  const byReason = GROUPS.map((g) => ({
    ...g,
    rows: data.cases
      .filter((c) => c.reason === g.key)
      .sort((a, b) => (a.alertNumber || 0) - (b.alertNumber || 0))
  })).filter((g) => g.rows.length > 0);

  return (
    <div className="section">
      <h1 className="text-3xl font-bold text-navy">{t("sahyogList.title")}</h1>
      <p className="font-hi mt-3 max-w-2xl text-navy/70">{t("sahyogList.subtitle")}</p>

      <div className="round-lg mt-8 inline-flex flex-col border border-navy/10 bg-green/[0.07] px-6 py-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-navy/50">
          {t("sahyogList.totalDisbursed")}
        </span>
        <span className="mt-1 text-3xl font-extrabold text-green">{inr(data.totalDisbursed)}</span>
        <span className="mt-1 text-xs text-navy/45">
          {data.cases.length} {t("sahyogList.count")}
        </span>
      </div>

      {loading && <p className="mt-8 text-navy/50">{t("sahyogList.loading")}</p>}
      {!loading && byReason.length === 0 && <p className="mt-8 text-navy/50">{t("sahyogList.none")}</p>}

      <div className="mt-10 space-y-12">
        {byReason.map((g) => {
          const subtotal = g.rows.reduce((s, c) => s + (c.amountCollected || 0), 0);
          return (
            <section key={g.key}>
              <h2 className="font-hi text-xl font-bold text-navy">
                {t(g.label)} <span className="text-navy/40">({g.rows.length})</span>
              </h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 border-navy/15 text-left text-xs font-bold uppercase tracking-wide text-navy/55">
                      <th className="w-10 py-2 pr-2">#</th>
                      <th className="py-2 pr-3">{t("sahyogList.colName")}</th>
                      <th className="py-2 pr-3">{t("sahyogList.colDistrict")}</th>
                      <th className="py-2 pr-3">{t("sahyogList.colDetail")}</th>
                      <th className="py-2 pl-3 text-right">{t("sahyogList.colAmount")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.rows.map((c, i) => (
                      <tr key={c._id} className="border-b border-navy/10 align-top">
                        <td className="py-2.5 pr-2 text-navy/45">{i + 1}</td>
                        <td className="font-hi py-2.5 pr-3 font-semibold text-navy">{c.memberName}</td>
                        <td className="py-2.5 pr-3 text-navy/70">{c.district || "—"}</td>
                        <td className="font-hi py-2.5 pr-3 text-navy/60">{c.remarks || "—"}</td>
                        <td className="py-2.5 pl-3 text-right font-bold text-saffron">
                          {c.amountCollected > 0 ? inr(c.amountCollected) : "—"}
                        </td>
                      </tr>
                    ))}
                    {subtotal > 0 && (
                      <tr className="text-sm font-bold text-navy">
                        <td colSpan={4} className="py-2.5 pr-3 text-right uppercase tracking-wide text-navy/55">
                          {t("sahyogList.groupTotal")}
                        </td>
                        <td className="py-2.5 pl-3 text-right text-green">{inr(subtotal)}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
