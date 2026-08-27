"use client";

import { useEffect, useState } from "react";
import { apiFetch, assetUrl } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

export default function VyawasthaShulkPage() {
  const { t, lang } = useLanguage();
  const [cfg, setCfg] = useState(null);

  useEffect(() => {
    apiFetch("/api/payment-config")
      .then((d) => setCfg(d.config))
      .catch(() => setCfg(null));
  }, []);

  const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
  const CAT = {
    A: lang === "hi" ? "टाइप A — सरकारी व संविदाकर्मी" : "Type A — Government & Contract",
    B: lang === "hi" ? "टाइप B — प्राइवेट कर्मी" : "Type B — Private Employees",
    C: lang === "hi" ? "टाइप C — प्रोफेशनल" : "Type C — Professionals",
    D: lang === "hi" ? "टाइप D — अन्य" : "Type D — Others"
  };

  return (
    <div className="section">
      <h1 className="text-3xl font-bold text-navy">{t("vyawastha.title")}</h1>
      <p className="font-hi mt-3 max-w-2xl text-navy/70">{t("vyawastha.intro")}</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        {/* Fees */}
        <div className="card">
          <h2 className="font-hi text-lg font-bold text-navy">
            {lang === "hi" ? "शुल्क विवरण" : "Fee Details"}
          </h2>
          <dl className="mt-4 space-y-2 text-sm">
            {["A", "B", "C", "D"].map((k) => (
              <div key={k} className="flex justify-between border-b border-navy/10 pb-2">
                <dt className="text-navy/60">{CAT[k]}</dt>
                <dd className="font-semibold">{cfg ? inr(cfg.joiningFees?.[k]) : "…"}</dd>
              </div>
            ))}
            <div className="flex justify-between pt-1">
              <dt className="font-semibold text-navy">
                {lang === "hi" ? "व्यवस्था (नवीनीकरण) शुल्क" : "Vyawastha (renewal) fee"}
              </dt>
              <dd className="font-semibold text-saffron">{cfg ? inr(cfg.vyawasthaFee) : "…"}</dd>
            </div>
          </dl>

          {(cfg?.upiId || cfg?.accountNumber) && (
            <dl className="mt-5 space-y-2 border-t border-navy/10 pt-4 text-sm">
              {cfg.upiId && <Row k="UPI ID" v={cfg.upiId} />}
              {cfg.accountHolder && <Row k={t("vyawastha.accountHolder")} v={cfg.accountHolder} />}
              {cfg.accountNumber && <Row k={t("vyawastha.accountNumber")} v={cfg.accountNumber} />}
              {cfg.ifsc && <Row k={t("vyawastha.ifsc")} v={cfg.ifsc} />}
              {cfg.branch && <Row k={t("vyawastha.branch")} v={cfg.branch} />}
              {cfg.bank && <Row k={t("vyawastha.bank")} v={cfg.bank} />}
            </dl>
          )}
        </div>

        {/* QR */}
        <div className="card flex flex-col items-center justify-center text-center">
          <h2 className="font-hi text-lg font-bold text-navy">{t("vyawastha.qrTitle")}</h2>
          {cfg?.qrImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={assetUrl(cfg.qrImageUrl)}
              alt="Payment QR"
              className="mt-4 h-56 w-56 border border-navy/10 bg-white object-contain p-2"
            />
          ) : (
            <div className="mt-4 flex h-48 w-48 items-center justify-center border border-dashed border-navy/20 bg-navy/5 text-xs text-navy/40">
              {t("vyawastha.qrPlaceholder")}
            </div>
          )}
          <p className="mt-4 text-xs text-navy/50">{t("vyawastha.screenshotNote")}</p>
        </div>
      </div>

      <div className="mt-10 card">
        <h3 className="font-hi font-bold text-navy">{t("vyawastha.noteTitle")}</h3>
        <p className="font-hi mt-2 text-sm text-navy/65">{cfg?.note || t("vyawastha.noteText")}</p>
      </div>
    </div>
  );
}

function Row({ k, v }) {
  return (
    <div className="flex justify-between gap-3 border-b border-navy/10 pb-2 last:border-0">
      <dt className="text-navy/60">{k}</dt>
      <dd className="break-anywhere font-semibold">{v}</dd>
    </div>
  );
}
