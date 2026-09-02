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

export default function SahyogListPage() {
  const { t, lang } = useLanguage();
  const [data, setData] = useState({ cases: [], totalDisbursed: 0 });
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch("/api/sahyog").catch(() => ({ cases: [], totalDisbursed: 0 })),
      apiFetch("/api/accident-aid").catch(() => ({ batches: [] }))
    ])
      .then(([s, a]) => {
        setData(s);
        setBatches(a.batches || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const byReason = GROUPS.map((g) => ({
    ...g,
    rows: data.cases
      .filter((c) => c.reason === g.key)
      .sort((a, b) => (a.alertNumber || 0) - (b.alertNumber || 0))
  })).filter((g) => g.rows.length > 0);

  const batchList = (m) => (Array.isArray(m) ? m : []);
  const batchTotal = (b) => batchList(b.members).length * (b.perMember || 0);
  const grandTotal = (data.totalDisbursed || 0) + batches.reduce((s, b) => s + batchTotal(b), 0);
  const grandCount = data.cases.length + batches.reduce((s, b) => s + batchList(b.members).length, 0);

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
      {!loading && byReason.length === 0 && <p className="mt-8 text-navy/50">{t("sahyogList.none")}</p>}

      <div className="mt-8 space-y-10 sm:mt-10 sm:space-y-12">
        {byReason.map((g) => {
          const subtotal = g.rows.reduce((s, c) => s + (c.amountCollected || 0), 0);
          return (
            <section key={g.key}>
              <h2 className="font-hi text-lg font-bold text-navy sm:text-xl">
                {t(g.label)} <span className="text-navy/40">({g.rows.length})</span>
              </h2>

              <div className="mt-3 divide-y divide-navy/10 border-y border-navy/10">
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
              </div>

              {subtotal > 0 && (
                <div className="mt-2 flex items-baseline justify-between gap-4 pt-1 text-sm font-bold sm:justify-end">
                  <span className="uppercase tracking-wide text-navy/55">{t("sahyogList.groupTotal")}</span>
                  <span className="text-green">{inr(subtotal)}</span>
                </div>
              )}
            </section>
          );
        })}

        {batches.map((b) => {
          const members = batchList(b.members);
          const period = (lang === "hi" ? b.periodHi : b.periodEn) || b.periodHi || b.periodEn;
          const note = (lang === "hi" ? b.noteHi : b.noteEn) || b.noteHi || b.noteEn;
          return (
            <section key={b._id}>
              <h2 className="font-hi text-lg font-bold text-navy sm:text-xl">
                {t("sahyogList.groupAccidentAid")} <span className="text-navy/40">({members.length})</span>
              </h2>
              {period && <p className="font-hi mt-1 text-sm font-semibold text-green">{period}</p>}
              {note && <p className="font-hi mt-2 max-w-3xl text-sm leading-relaxed text-navy/70">{note}</p>}

              <div className="mt-3 divide-y divide-navy/10 border-y border-navy/10">
                {members.map((m, i) => (
                  <div key={i} className="py-2.5">
                    <p className="font-hi">
                      <span className="mr-2 text-sm text-navy/40">{i + 1}.</span>
                      <span className="font-semibold text-navy">{m.name}</span>
                      {m.detail && <span className="text-navy/55"> — {m.detail}</span>}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pt-1 text-sm font-bold sm:justify-end">
                <span className="text-navy/55">
                  {members.length} {t("sahyogList.membersWord")} × {inr(b.perMember)}
                </span>
                <span className="text-green">{inr(batchTotal(b))}</span>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
