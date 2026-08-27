"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { apiFetch, assetUrl } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const CAT_LABEL = {
  A: { en: "Type A — DRM, RM & Above", hi: "टाइप A — DRM, RM व ऊपर" },
  B: { en: "Type B — TSM, TE, AM, ASM", hi: "टाइप B — TSM, TE, AM, ASM" },
  C: { en: "Type C — ST, SR, SO, SSO, SE", hi: "टाइप C — ST, SR, SO, SSO, SE" },
  D: { en: "Type D — MDO, FA etc (Non Confirm Employee)", hi: "टाइप D — MDO, FA आदि (Non Confirm Employee)" }
};

/** Build a UPI deep link that pre-fills the amount in any UPI app. */
export function upiLink({ upiId, payeeName, amount, note }) {
  if (!upiId || !amount) return null;
  const p = new URLSearchParams({
    pa: upiId,
    pn: payeeName || "AEWA",
    am: Number(amount).toFixed(2),
    cu: "INR"
  });
  if (note) p.set("tn", note);
  return `upi://pay?${p.toString()}`;
}

function AmountQr({ cfg, userType, fee, lang }) {
  const note =
    (lang === "hi" ? "जॉइनिंग शुल्क " : "Joining fee ") + (CAT_LABEL[userType]?.en || userType || "");
  const link = upiLink({ upiId: cfg.upiId, payeeName: cfg.upiPayeeName || cfg.accountHolder, amount: fee, note });

  if (link) {
    return (
      <div className="flex flex-col items-center gap-2">
        <div className="bg-white p-2">
          <QRCodeSVG value={link} size={148} level="M" />
        </div>
        <p className="text-center text-[11px] font-semibold text-green">
          {lang === "hi" ? `स्कैन करें — ₹${fee} अपने आप भर जाएगा` : `Scan — ₹${fee} auto-fills`}
        </p>
        <a
          href={link}
          className="bg-green px-4 py-2 text-center text-sm font-bold text-white transition hover:brightness-95"
        >
          {lang === "hi" ? `₹${fee} भुगतान करें` : `Pay ₹${fee}`}
        </a>
      </div>
    );
  }

  // No UPI ID configured — fall back to the static uploaded QR (no amount).
  if (cfg.qrImageUrl) {
    return (
      <div className="flex flex-col items-center gap-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={assetUrl(cfg.qrImageUrl)}
          alt="Payment QR"
          className="h-36 w-36 border border-navy/10 bg-white object-contain p-1"
        />
        <p className="text-center text-[11px] text-navy/50">
          {lang === "hi" ? `राशि दर्ज करें: ₹${fee}` : `Enter amount: ₹${fee}`}
        </p>
      </div>
    );
  }
  return null;
}

/**
 * Shows the joining fee for the selected category + a QR that pre-fills that
 * exact amount in the payer's UPI app. Pass `userType` ("A".."D").
 * `showAll` lists every category (used on the fee page).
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

  const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
  const L = (o) => (o && (o[lang] || o.en)) || "";

  return (
    <div className="border border-saffron/30 bg-saffron/5 p-4 sm:p-5">
      {showAll ? (
        <>
          <h3 className="font-bold text-navy">
            {lang === "hi" ? "श्रेणी अनुसार जॉइनिंग शुल्क" : "Joining fee by category"}
          </h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {["A", "B", "C", "D"].map((k) => (
              <div key={k} className="flex items-center justify-between gap-3 border border-navy/10 bg-white p-3">
                <div>
                  <p className="text-sm font-semibold text-navy">{L(CAT_LABEL[k])}</p>
                  <p className="text-xl font-extrabold text-saffron">{inr(cfg.joiningFees?.[k])}</p>
                  {upiLink({ upiId: cfg.upiId, amount: cfg.joiningFees?.[k] }) && (
                    <a
                      href={upiLink({
                        upiId: cfg.upiId,
                        payeeName: cfg.upiPayeeName || cfg.accountHolder,
                        amount: cfg.joiningFees?.[k],
                        note: "Joining fee " + k
                      })}
                      className="mt-1 inline-block bg-green px-3 py-1 text-xs font-bold text-white"
                    >
                      {lang === "hi" ? "भुगतान करें" : "Pay"}
                    </a>
                  )}
                </div>
                {upiLink({ upiId: cfg.upiId, amount: cfg.joiningFees?.[k] }) && (
                  <div className="bg-white p-1">
                    <QRCodeSVG
                      value={upiLink({
                        upiId: cfg.upiId,
                        payeeName: cfg.upiPayeeName || cfg.accountHolder,
                        amount: cfg.joiningFees?.[k],
                        note: "Joining fee " + k
                      })}
                      size={92}
                      level="M"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <div className="flex items-baseline justify-between gap-3 sm:justify-start">
              <span className="text-sm font-semibold text-navy/70">
                {lang === "hi" ? `${L(CAT_LABEL[userType])} जॉइनिंग शुल्क` : `${L(CAT_LABEL[userType])} joining fee`}
              </span>
              <span className="text-2xl font-extrabold text-saffron">{inr(cfg.joiningFees?.[userType])}</span>
            </div>
            <dl className="mt-3 space-y-1 text-sm">
              {(cfg.upiPayeeName || cfg.accountHolder) && (
                <Row
                  k={lang === "hi" ? "प्राप्तकर्ता" : "Pay to"}
                  v={cfg.upiPayeeName || cfg.accountHolder}
                />
              )}
              {cfg.accountNumber && <Row k={lang === "hi" ? "खाता संख्या" : "Account No."} v={cfg.accountNumber} />}
              {cfg.ifsc && <Row k="IFSC" v={cfg.ifsc} />}
              {cfg.bank && (
                <Row k={lang === "hi" ? "बैंक" : "Bank"} v={`${cfg.bank}${cfg.branch ? ", " + cfg.branch : ""}`} />
              )}
            </dl>
          </div>
          <AmountQr cfg={cfg} userType={userType} fee={cfg.joiningFees?.[userType]} lang={lang} />
        </div>
      )}

      <p className="mt-3 text-xs font-semibold text-rust">
        {cfg.note ||
          (lang === "hi"
            ? "भुगतान के बाद स्क्रीनशॉट डैशबोर्ड में अपलोड करना अनिवार्य है — इसके बिना सदस्यता approve नहीं होगी।"
            : "After paying, uploading the payment screenshot in your dashboard is mandatory — membership will not be approved without it.")}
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
