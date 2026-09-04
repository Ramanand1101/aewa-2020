"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, assetUrl } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

export default function DashVyawasthaPage() {
  const { t } = useLanguage();
  const [cfg, setCfg] = useState(null);

  useEffect(() => {
    apiFetch("/api/payment-config").then((d) => setCfg(d.config)).catch(() => {});
  }, []);

  const bank = cfg
    ? [
        [t("vyawastha.accountNumber"), cfg.accountNumber],
        [t("vyawastha.ifsc"), cfg.ifsc],
        [t("vyawastha.bank"), cfg.bank],
        [t("vyawastha.branch"), cfg.branch],
        ["UPI", cfg.upiId],
        [t("dash.f.nomineeName").replace(":", ""), cfg.accountHolder || cfg.upiPayeeName]
      ].filter(([, v]) => v)
    : [];

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-navy sm:text-2xl">{t("dash.nav.vyawastha")}</h1>

      <div className="round-lg border border-navy/10 bg-white p-5 sm:p-7">
        <p className="text-sm text-navy/60">{t("dash.vyawastha.help")}</p>
        <p className="mt-3 text-3xl font-extrabold text-saffron">{cfg ? inr(cfg.vyawasthaFee) : "…"}</p>

        {bank.length > 0 && (
          <dl className="mt-5 grid gap-2 border-t border-navy/10 pt-4 text-sm sm:grid-cols-2">
            {bank.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-navy/55">{k}</dt>
                <dd className="break-anywhere font-semibold text-navy">{v}</dd>
              </div>
            ))}
          </dl>
        )}

        {cfg?.qrImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={assetUrl(cfg.qrImageUrl)} alt="Payment QR" className="mt-5 h-48 w-48 border border-navy/10 bg-white object-contain p-2" />
        )}

        <Link
          href="/dashboard/donation"
          className="round-lg mt-6 inline-block bg-green px-6 py-2.5 text-sm font-bold text-white transition hover:brightness-110"
        >
          {t("dash.vyawastha.uploadProof")} →
        </Link>
      </div>
    </div>
  );
}
