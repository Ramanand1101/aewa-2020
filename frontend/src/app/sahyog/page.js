"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

const GROUPS = [
  { key: "death", label: "sahyogList.groupDeath" },
  { key: "medical", label: "sahyogList.groupMedical" },
  { key: "other", label: "sahyogList.groupOther" },
  { key: "kanyadan", label: "sahyogList.groupKanyadan" },
  { key: "education", label: "sahyogList.groupEducation" }
];

const KIND_LABEL = {
  gift_marriage: "sahyogList.kindGiftMarriage",
  accident: "sahyogList.kindAccident",
  insurance: "sahyogList.kindInsurance",
  medical: "sahyogList.kindMedical",
  death: "sahyogList.kindDeath",
  other: "sahyogList.kindOther"
};

// Which register columns to show (accident aid only needs name/hq/company).
const FULL_COLS = ["date", "mode", "name", "hq", "company", "givenBy", "amount"];

export default function SahyogListPage() {
  const { t, lang } = useLanguage();
  const [data, setData] = useState({ cases: [], totalDisbursed: 0 });
  const [registers, setRegisters] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch("/api/sahyog").catch(() => ({ cases: [], totalDisbursed: 0 })),
      apiFetch("/api/sahyog-registers").catch(() => ({ registers: [] }))
    ])
      .then(([s, r]) => {
        setData(s);
        setRegisters(r.registers || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const byReason = GROUPS.map((g) => ({
    ...g,
    rows: data.cases
      .filter((c) => c.reason === g.key)
      .sort((a, b) => (a.alertNumber || 0) - (b.alertNumber || 0))
  })).filter((g) => g.rows.length > 0);

  const regRows = (r) => (Array.isArray(r.rows) ? r.rows : []);
  const rowAmt = (r, row) => Number(row.amount) || Number(r.flatAmount) || 0;
  const regTotal = (r) => regRows(r).reduce((s, row) => s + rowAmt(r, row), 0);

  const grandTotal = (data.totalDisbursed || 0) + registers.reduce((s, r) => s + regTotal(r), 0);
  const grandCount = data.cases.length + registers.reduce((s, r) => s + regRows(r).length, 0);

  return (
    <div className="section">
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">{t("sahyogList.title")}</h1>
      <p className="font-hi mt-3 max-w-2xl text-sm text-navy/70 sm:text-base">{t("sahyogList.subtitle")}</p>

      <div className="round-lg mt-6 border border-navy/10 bg-green/[0.07] px-5 py-4 sm:mt-8 sm:inline-block sm:px-6">
        <span className="block text-xs font-semibold uppercase tracking-wide text-navy/50">
          {t("sahyogList.totalDisbursed")}
        </span>
        <span className="mt-1 block text-2xl font-extrabold text-green sm:text-3xl">{inr(grandTotal)}</span>
        <span className="mt-1 block text-xs text-navy/45">
          {grandCount} {t("sahyogList.count")}
        </span>
      </div>

      {loading && <p className="mt-8 text-navy/50">{t("sahyogList.loading")}</p>}

      <div className="mt-8 space-y-10 sm:mt-10 sm:space-y-12">
        {byReason.map((g) => {
          const subtotal = g.rows.reduce((s, c) => s + (c.amountCollected || 0), 0);
          return (
            <section key={g.key}>
              <h2 className="font-hi text-lg font-bold text-navy sm:text-xl">
                {t(g.label)} <span className="text-navy/40">({g.rows.length})</span>
              </h2>

              {/* Desktop table */}
              <div className="mt-3 hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[560px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 border-navy/15 text-left text-xs font-bold uppercase tracking-wide text-navy/55">
                      <th className="w-8 py-2 pr-2">#</th>
                      <th className="py-2 pr-3">{t("sahyogList.colName")}</th>
                      <th className="py-2 pr-3">{t("sahyogList.colDistrict")}</th>
                      <th className="py-2 pr-3">{t("sahyogList.colDetail")}</th>
                      <th className="py-2 pr-3 text-right">{t("sahyogList.colAmount")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.rows.map((c, i) => (
                      <tr key={c._id} className="border-b border-navy/10 align-top">
                        <td className="py-2 pr-2 text-navy/40">{i + 1}</td>
                        <td className="font-hi py-2 pr-3 font-semibold text-navy">{c.memberName}</td>
                        <td className="py-2 pr-3 text-navy/70">{c.district || "—"}</td>
                        <td className="font-hi py-2 pr-3 text-navy/60">{c.remarks || "—"}</td>
                        <td className="py-2 pr-3 text-right font-bold text-saffron">
                          {c.amountCollected > 0 ? inr(c.amountCollected) : "—"}
                        </td>
                      </tr>
                    ))}
                    {subtotal > 0 && (
                      <tr className="text-sm font-bold text-navy">
                        <td colSpan={4} className="py-2 pr-3 text-right uppercase tracking-wide text-navy/55">
                          {t("sahyogList.groupTotal")}
                        </td>
                        <td className="py-2 pr-3 text-right text-green">{inr(subtotal)}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile stacked cards */}
              <div className="mt-3 divide-y divide-navy/10 border-y border-navy/10 sm:hidden">
                {g.rows.map((c, i) => (
                  <div key={c._id} className="py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="min-w-0">
                        <span className="mr-2 text-sm text-navy/40">{i + 1}.</span>
                        <span className="font-hi font-semibold text-navy">{c.memberName}</span>
                      </p>
                      <p className="shrink-0 whitespace-nowrap font-bold text-saffron">
                        {c.amountCollected > 0 ? inr(c.amountCollected) : "—"}
                      </p>
                    </div>
                    <p className="font-hi mt-1 pl-5 text-sm text-navy/55">
                      {c.district || "—"}
                      {c.remarks ? ` · ${c.remarks}` : ""}
                    </p>
                  </div>
                ))}
                {subtotal > 0 && (
                  <div className="flex items-baseline justify-between gap-4 py-3 text-sm font-bold">
                    <span className="uppercase tracking-wide text-navy/55">{t("sahyogList.groupTotal")}</span>
                    <span className="text-green">{inr(subtotal)}</span>
                  </div>
                )}
              </div>
            </section>
          );
        })}

        {registers.map((r) => {
          const rows = regRows(r);
          const period = (lang === "hi" ? r.periodHi : r.periodEn) || r.periodHi || r.periodEn;
          const heading = (lang === "hi" ? r.titleHi : r.titleEn) || t(KIND_LABEL[r.kind] || "sahyogList.kindOther");
          const note = (lang === "hi" ? r.noteHi : r.noteEn) || r.noteHi || r.noteEn;
          const hasDetail = rows.some((x) => x.date || x.mode || x.givenBy);
          const cols = hasDetail ? FULL_COLS : ["name", "hq", "company", "amount"];
          return (
            <section key={r._id}>
              <h2 className="font-hi text-lg font-bold text-navy sm:text-xl">
                {heading} <span className="text-navy/40">({rows.length})</span>
              </h2>
              {period && <p className="font-hi mt-1 text-sm font-semibold text-green">{period}</p>}
              {note && <p className="font-hi mt-2 max-w-3xl text-sm leading-relaxed text-navy/70">{note}</p>}

              {/* Desktop table */}
              <div className="mt-3 hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 border-navy/15 text-left text-xs font-bold uppercase tracking-wide text-navy/55">
                      <th className="w-8 py-2 pr-2">#</th>
                      {cols.map((c) => (
                        <th key={c} className={`py-2 pr-3 ${c === "amount" ? "text-right" : ""}`}>{t(`sahyogList.col_${c}`)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, i) => (
                      <tr key={i} className="border-b border-navy/10 align-top">
                        <td className="py-2 pr-2 text-navy/40">{i + 1}</td>
                        {cols.map((c) => (
                          <td key={c} className={`font-hi py-2 pr-3 ${c === "amount" ? "text-right font-bold text-saffron" : "text-navy/75"}`}>
                            {c === "amount" ? inr(rowAmt(r, row)) : row[c] || "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                    <tr className="text-sm font-bold text-navy">
                      <td colSpan={cols.length} className="py-2 pr-3 text-right uppercase tracking-wide text-navy/55">
                        {t("sahyogList.groupTotal")}
                      </td>
                      <td className="py-2 pr-3 text-right text-green">{inr(regTotal(r))}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Mobile stacked cards */}
              <div className="mt-3 divide-y divide-navy/10 border-y border-navy/10 sm:hidden">
                {rows.map((row, i) => (
                  <div key={i} className="py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-hi min-w-0">
                        <span className="mr-2 text-sm text-navy/40">{i + 1}.</span>
                        <span className="font-semibold text-navy">{row.name || "—"}</span>
                      </p>
                      <p className="shrink-0 font-bold text-saffron">{inr(rowAmt(r, row))}</p>
                    </div>
                    <p className="font-hi mt-1 pl-5 text-sm text-navy/55">
                      {[row.date, row.hq, row.company, row.givenBy && `${t("sahyogList.col_givenBy")}: ${row.givenBy}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                ))}
                <div className="flex items-baseline justify-between gap-4 py-3 text-sm font-bold">
                  <span className="uppercase tracking-wide text-navy/55">{t("sahyogList.groupTotal")}</span>
                  <span className="text-green">{inr(regTotal(r))}</span>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
