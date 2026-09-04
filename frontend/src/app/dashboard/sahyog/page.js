"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

export default function DashSahyogPage() {
  const { t } = useLanguage();
  const [s, setS] = useState({ cases: [], totalDisbursed: 0 });
  const [regs, setRegs] = useState([]);

  useEffect(() => {
    apiFetch("/api/sahyog").then(setS).catch(() => {});
    apiFetch("/api/sahyog-registers").then((d) => setRegs(d.registers || [])).catch(() => {});
  }, []);

  const regRows = (r) => (Array.isArray(r.rows) ? r.rows : []);
  const regTotal = (r) => regRows(r).reduce((x, row) => x + (Number(row.amount) || Number(r.flatAmount) || 0), 0);
  const total = (s.totalDisbursed || 0) + regs.reduce((x, r) => x + regTotal(r), 0);
  const count = s.cases.length + regs.reduce((x, r) => x + regRows(r).length, 0);

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-navy sm:text-2xl">{t("dash.nav.viewSahyog")}</h1>

      <div className="round-lg grid gap-4 border border-navy/10 bg-white p-5 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-navy/50">{t("sahyogList.totalDisbursed")}</p>
          <p className="mt-1 text-3xl font-extrabold text-green">{inr(total)}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-navy/50">{t("sahyogList.count")}</p>
          <p className="mt-1 text-3xl font-extrabold text-navy">{count}</p>
        </div>
      </div>

      <Link
        href="/sahyog"
        className="round-lg mt-5 inline-block border border-green px-6 py-2.5 text-sm font-semibold text-green transition hover:bg-green hover:text-white"
      >
        {t("dash.sahyog.viewFull")} →
      </Link>
    </div>
  );
}
