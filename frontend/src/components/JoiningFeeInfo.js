"use client";

import { useEffect, useState } from "react";
import { apiFetch, assetUrl } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const CAT_LABEL = {
  A: { en: "Type A", hi: "टाइप A" },
  B: { en: "Type B", hi: "टाइप B" },
  C: { en: "Type C", hi: "टाइप C" },
  D: { en: "Type D", hi: "टाइप D" }
};

/**
 * Shows the joining fee for the selected category + the payment QR / bank
 * details. Pass `userType` ("A".."D"); renders nothing until a category is
 * chosen. Set `showAll` to list every category's fee (used on the fee page).
 */
export default function JoiningFeeInfo({ userType, showAll = false }) {
  const { lang } = useLanguage();
  const [cfg, setCfg] = useState(null);

  useEffect(() => {
    apiFetch("/api/payment-config")
      .then((d) => setCfg(d.config))
      .catch(() => setCfg(null));
  }, []);

  if (!cfg) return null;
  if (!showAll && !userType) return null;

  const fee = userType ? cfg.joiningFees?.[userType] ?? 0 : null;
  const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
  const L = (o) => (o && (o[lang] || o.en)) || "";

  return (
    <div className="border border-saffron/30 bg-saffron/5 p-4 sm:p-5">
      {showAll ? (
        <>
          <h3 className="font-bold text-navy">{lang === "hi" ? "श्रेणी अनुसार जॉइनिंग शुल्क" : "Joining fee by category"}</h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {["A", "B", "C", "D"].map((k) => (
              <li key={k} className="flex items-center justify-between border-b border-navy/10 pb-1.5 text-sm">
                <span className="text-navy/70">{L(CAT_LABEL[k])}</span>
                <span className="font-bold text-navy">{inr(cfg.joiningFees?.[k])}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-semibold text-navy/70">
            {lang === "hi"
              ? `${L(CAT_LABEL[userType])} के लिए जॉइनिंग शुल्क`
              : `Joining fee for ${L(CAT_LABEL[userType])}`}
          </span>
          <span className="text-2xl font-extrabold text-saffron">{inr(fee)}</span>
        </div>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-[auto_1fr]">
        {cfg.qrImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={assetUrl(cfg.qrImageUrl)}
            alt="Payment QR"
            className="h-36 w-36 shrink-0 border border-navy/10 bg-white object-contain p-1"
          />
        )}
        <dl className="space-y-1 text-sm">
          {cfg.upiId && <Row k="UPI ID" v={cfg.upiId} />}
          {cfg.accountHolder && <Row k={lang === "hi" ? "खाताधारक" : "Account Holder"} v={cfg.accountHolder} />}
          {cfg.accountNumber && <Row k={lang === "hi" ? "खाता संख्या" : "Account No."} v={cfg.accountNumber} />}
          {cfg.ifsc && <Row k="IFSC" v={cfg.ifsc} />}
          {cfg.bank && <Row k={lang === "hi" ? "बैंक" : "Bank"} v={`${cfg.bank}${cfg.branch ? ", " + cfg.branch : ""}`} />}
        </dl>
      </div>

      <p className="mt-3 text-xs text-navy/55">
        {cfg.note ||
          (lang === "hi"
            ? "भुगतान करके स्क्रीनशॉट अपनी जिला टीम को भेजें / डैशबोर्ड में अपलोड करें।"
            : "Pay and send the screenshot to your district team, or upload it in your dashboard.")}
      </p>
    </div>
  );
}

function Row({ k, v }) {
  return (
    <div className="flex justify-between gap-3 border-b border-navy/10 pb-1">
      <dt className="text-navy/55">{k}</dt>
      <dd className="break-anywhere font-semibold text-navy">{v}</dd>
    </div>
  );
}
