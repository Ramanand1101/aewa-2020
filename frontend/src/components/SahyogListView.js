"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import LeafLoader from "@/components/LeafLoader";
import { KANYADAN_ENABLED } from "@/lib/features";

const GROUPS = [
  { key: "death", label: "sahyogList.groupDeath" },
  { key: "medical", label: "sahyogList.groupMedical" },
  { key: "other", label: "sahyogList.groupOther" },
  ...(KANYADAN_ENABLED ? [{ key: "kanyadan", label: "sahyogList.groupKanyadan" }] : []),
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

const FULL_COLS = ["date", "mode", "name", "hq", "company", "givenBy", "amount"];

export default function SahyogListView({ showIntro = true }) {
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
  const grandCount = data.cases.length + registers.reduce((s, r) => s + regRows(r).length, 0);

  return (
    <div>
      {showIntro && (
        <>
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">{t("sahyogList.title")}</h1>
          <p className="font-hi mt-3 max-w-2xl text-sm text-ink/70 sm:text-base">{t("sahyogList.subtitle")}</p>
        </>
      )}

      <div className="round-lg mt-6 border border-ink/10 bg-green/[0.07] px-5 py-4 sm:inline-block sm:px-6">
        <span className="block text-xs font-semibold uppercase tracking-wide text-ink/50">
          {t("sahyogList.totalCases")}
        </span>
        <span className="mt-1 block text-2xl font-extrabold text-green sm:text-3xl">
          {grandCount} {t("sahyogList.count")}
        </span>
      </div>

      {loading && <LeafLoader label={t("sahyogList.loading")} />}

      <div className="mt-8 space-y-10 sm:mt-10 sm:space-y-12">
        {byReason.map((g) => {
          return (
            <section key={g.key}>
              <h2 className="font-hi text-lg font-bold text-ink sm:text-xl">
                {t(g.label)} <span className="text-ink/40">({g.rows.length})</span>
              </h2>

              <div className="mt-3 hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[560px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 border-ink/15 text-left text-xs font-bold uppercase tracking-wide text-ink/55">
                      <th className="w-8 py-2 pr-2">#</th>
                      <th className="py-2 pr-3">{t("sahyogList.colName")}</th>
                      <th className="py-2 pr-3">{t("sahyogList.colDistrict")}</th>
                      <th className="py-2 pr-3">{t("sahyogList.colDetail")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.rows.map((c, i) => (
                      <tr key={c._id} className="border-b border-ink/10 align-top">
                        <td className="py-2 pr-2 text-ink/40">{i + 1}</td>
                        <td className="font-hi py-2 pr-3 font-semibold text-ink">{c.memberName}</td>
                        <td className="py-2 pr-3 text-ink/70">{c.district || "—"}</td>
                        <td className="font-hi py-2 pr-3 text-ink/60">{c.remarks || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 divide-y divide-ink/10 border-y border-ink/10 sm:hidden">
                {g.rows.map((c, i) => (
                  <div key={c._id} className="py-3">
                    <p className="min-w-0">
                      <span className="mr-2 text-sm text-ink/40">{i + 1}.</span>
                      <span className="font-hi font-semibold text-ink">{c.memberName}</span>
                    </p>
                    <p className="font-hi mt-1 pl-5 text-sm text-ink/55">
                      {c.district || "—"}
                      {c.remarks ? ` · ${c.remarks}` : ""}
                    </p>
                  </div>
                ))}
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
          const cols = (hasDetail ? FULL_COLS : ["name", "hq", "company", "amount"]).filter((c) => c !== "amount");
          return (
            <section key={r._id}>
              <h2 className="font-hi text-lg font-bold text-ink sm:text-xl">
                {heading} <span className="text-ink/40">({rows.length})</span>
              </h2>
              {period && <p className="font-hi mt-1 text-sm font-semibold text-green">{period}</p>}
              {note && <p className="font-hi mt-2 max-w-3xl text-sm leading-relaxed text-ink/70">{note}</p>}

              <div className="mt-3 hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 border-ink/15 text-left text-xs font-bold uppercase tracking-wide text-ink/55">
                      <th className="w-8 py-2 pr-2">#</th>
                      {cols.map((c) => (
                        <th key={c} className="py-2 pr-3">{t(`sahyogList.col_${c}`)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, i) => (
                      <tr key={i} className="border-b border-ink/10 align-top">
                        <td className="py-2 pr-2 text-ink/40">{i + 1}</td>
                        {cols.map((c) => (
                          <td key={c} className="font-hi py-2 pr-3 text-ink/75">
                            {row[c] || "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 divide-y divide-ink/10 border-y border-ink/10 sm:hidden">
                {rows.map((row, i) => (
                  <div key={i} className="py-3">
                    <p className="font-hi min-w-0">
                      <span className="mr-2 text-sm text-ink/40">{i + 1}.</span>
                      <span className="font-semibold text-ink">{row.name || "—"}</span>
                    </p>
                    <p className="font-hi mt-1 pl-5 text-sm text-ink/55">
                      {[row.date, row.hq, row.company, row.givenBy && `${t("sahyogList.col_givenBy")}: ${row.givenBy}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
