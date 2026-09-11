"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import { PageHeading, Badge, Toolbar, SelectField, TableShell, Th, Td, EmptyRow, fmtDate, fmtINR } from "@/components/admin/ui";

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
        <div className="border border-ink/10 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">
            {listType || status ? "Total (filtered)" : t("sahyogList.totalDisbursed")}
          </p>
          <p className="mt-1 text-3xl font-extrabold text-green">
            {fmtINR(listType || status ? filteredTotal : data.totalDisbursed)}
          </p>
        </div>
        <div className="border border-ink/10 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">Cases</p>
          <p className="mt-1 text-3xl font-extrabold text-ink">{data.cases.length}</p>
        </div>
      </div>

      <div className="mt-8">
        <TableShell
          head={
            <>
              <Th>Alert #</Th>
              <Th>Member</Th>
              <Th>District</Th>
              <Th>Category</Th>
              <Th>Reason</Th>
              <Th>Amount</Th>
              <Th>Date</Th>
              <Th>Status</Th>
              <Th>Remarks</Th>
            </>
          }
        >
          {loading ? (
            <EmptyRow colSpan={9}>{t("sahyogList.loading")}</EmptyRow>
          ) : data.cases.length === 0 ? (
            <EmptyRow colSpan={9}>{t("sahyogList.none")}</EmptyRow>
          ) : (
            data.cases.map((c) => (
              <tr key={c._id} className="hover:bg-navy/[0.02]">
                <Td className="font-mono text-xs">{c.alertNumber}</Td>
                <Td className="font-medium text-ink">{c.memberName}</Td>
                <Td>{c.district}</Td>
                <Td>{c.category || "—"}</Td>
                <Td className="capitalize">{c.reason}</Td>
                <Td className="font-semibold text-saffron">{fmtINR(c.amountCollected)}</Td>
                <Td className="text-xs text-ink/60">{fmtDate(c.date)}</Td>
                <Td>
                  <Badge>{c.status === "completed" ? "completed" : "ongoing"}</Badge>
                </Td>
                <Td className="max-w-xs text-ink/60">{c.remarks || "—"}</Td>
              </tr>
            ))
          )}
        </TableShell>
      </div>
    </div>
  );
}
