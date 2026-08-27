"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import { PageHeading, Badge, Toolbar, SelectField, fmtDate, fmtINR } from "@/components/admin/ui";

const LIST_TYPES = [
  { value: "death", label: "Deceased Person (दिवंगत व्यक्ति सहयोग सूची)" },
  { value: "medical", label: "Medical" },
  { value: "kanyadan", label: "Kanyadan" },
  { value: "education", label: "Education" },
  { value: "other", label: "Other" }
];

const STATUS_TYPES = [
  { value: "ongoing", label: "Ongoing" },
  { value: "completed", label: "Completed" }
];

export default function AdminSahyogListPage() {
  const { t } = useLanguage();
  const [listType, setListType] = useState("");
  const [status, setStatus] = useState("");
  const [data, setData] = useState({ cases: [], totalDisbursed: 0 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (listType) params.set("reason", listType);
    if (status) params.set("status", status);
    apiFetch(`/api/sahyog?${params}`)
      .then(setData)
      .catch(() => setData({ cases: [], totalDisbursed: 0 }))
      .finally(() => setLoading(false));
  }, [listType, status]);

  useEffect(load, [load]);

  const filteredTotal = data.cases.reduce((sum, c) => sum + (c.amountCollected || 0), 0);

  return (
    <div>
      <PageHeading title={t("sahyogList.title")} subtitle={t("sahyogList.subtitle")} />

      <Toolbar>
        <SelectField
          label="Sahyog List"
          value={listType}
          onChange={setListType}
          allLabel="All Sahyog (सहयोग सूची)"
          options={LIST_TYPES}
        />
        <SelectField label="Status" value={status} onChange={setStatus} allLabel="All statuses" options={STATUS_TYPES} />
      </Toolbar>

      <div className="mt-6 flex flex-wrap gap-4">
        <div className="border border-navy/10 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-navy/50">
            {listType || status ? "Total (filtered)" : t("sahyogList.totalDisbursed")}
          </p>
          <p className="mt-1 text-3xl font-extrabold text-green">
            {fmtINR(listType || status ? filteredTotal : data.totalDisbursed)}
          </p>
        </div>
        <div className="border border-navy/10 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-navy/50">Cases</p>
          <p className="mt-1 text-3xl font-extrabold text-navy">{data.cases.length}</p>
        </div>
      </div>

      <div className="mt-8 space-y-4">
        {loading && <p className="text-navy/50">{t("sahyogList.loading")}</p>}
        {!loading && data.cases.length === 0 && <p className="text-navy/50">{t("sahyogList.none")}</p>}
        {data.cases.map((c) => (
          <div key={c._id} className="flex flex-col justify-between gap-2 border border-navy/10 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
            <div>
              <p className="font-bold text-navy">
                {t("sahyogList.alertPrefix")}{c.alertNumber} — {c.memberName}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-navy/60">
                <span>{t("sahyogList.district")} {c.district}</span>
                <span>· {t("sahyogList.userType")} {c.category}</span>
                <span className="capitalize">· {c.reason}</span>
                <Badge>{c.status === "completed" ? "completed" : "ongoing"}</Badge>
              </p>
              {c.remarks && <p className="mt-1 text-sm text-navy/50">{c.remarks}</p>}
            </div>
            <div className="text-right">
              <p className="text-xl font-extrabold text-saffron">{fmtINR(c.amountCollected)}</p>
              <p className="text-xs text-navy/40">{fmtDate(c.date)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
