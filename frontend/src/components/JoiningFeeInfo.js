"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { apiFetch, assetUrl } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const CAT_LABEL = {
  A: { en: "Category A", hi: "श्रेणी A" },
  B: { en: "Category B", hi: "श्रेणी B" },
  C: { en: "Category C", hi: "श्रेणी C" },
  D: { en: "Category D", hi: "श्रेणी D" }
};

/** Build a UPI deep link that pre-fills the amount in any UPI app. */
export function upiLink({ upiId, payeeName, amount, note }) {
  if (!upiId || !amount) return null;
  // Percent-encode (not URLSearchParams' application/x-www-form-urlencoded
  // "+" for spaces) — some UPI apps show the payee name/note straight from
  // the URI without decoding "+" back to a space, so a "+" would display
  // literally (e.g. "AGRICULTURE+EMPLOYEE+ASSOCIATION").
  const params = {
    pa: upiId,
    pn: payeeName || "AEWA",
    // The bank's own signed QR for this VPA includes mc (Merchant Category
    // Code, blank but present) — some UPI apps/banks treat a merchant-type
    // VPA's intent link as invalid without this field at all, even as "0000".
    mc: "0000",
    am: Number(amount).toFixed(2),
    cu: "INR",
    ...(note ? { tn: note } : {})
  };
  const qs = Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  return `upi://pay?${qs}`;
}

function AmountQr({ cfg, userType, fee, lang }) {
  const note =
    (lang === "hi" ? "जॉइनिंग शुल्क " : "Joining fee ") + (CAT_LABEL[userType]?.en || userType || "");
  const link = upiLink({ upiId: cfg.upiId, payeeName: cfg.upiPayeeName || cfg.accountHolder, amount: fee, note });

  // The bank's own signed QR is the reliable path — this merchant VPA has
  // rejected our own amount-prefilled upi://pay link on more than one UPI
  // app ("receiver not accepting on this UPI ID" / "VPA not available"),
  // most likely because it needs the bank's signature to be trusted as a
  // real merchant transaction. Lead with the bank QR (amount typed in by
  // hand) and offer the auto-fill link only as a secondary try, for
  // whichever apps do accept it.
  if (cfg.qrImageUrl) {
    return (
      <div className="flex flex-col items-center gap-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={assetUrl(cfg.qrImageUrl)}
          alt="Payment QR"
          className="h-36 w-36 border border-ink/10 bg-white object-contain p-1"
        />
        <p className="text-center text-[11px] text-ink/50">
          {lang === "hi" ? `राशि दर्ज करें: ₹${fee}` : `Enter amount: ₹${fee}`}
        </p>
        {link && (
          <a href={link} className="mt-1 text-center text-[11px] font-semibold text-green underline">
            {lang === "hi" ? `या: ₹${fee} ऑटो-फिल भुगतान आज़माएँ` : `Or try auto-fill pay ₹${fee}`}
          </a>
        )}
      </div>
    );
  }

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
  return null;
}

/**
 * Shows the joining fee for the selected category + a QR that pre-fills that
 * exact amount in the payer's UPI app. Pass `userType` ("A".."D").
 * `showAll` lists every category (used on the fee page).
 */
export default function JoiningFeeInfo({
  userType,
  showAll = false,
  paymentProvided = false,
  screenshotUploaded = false,
  // Pins this instance to one language regardless of the site-wide toggle
  // (the Register page renders entirely in English) — omit to follow
  // useLanguage() as normal (the Vyawastha Shulk fee page).
  langOverride
}) {
  const { lang: ctxLang } = useLanguage();
  const lang = langOverride || ctxLang;
  const [cfg, setCfg] = useState(null);
  const [designationsByCategory, setDesignationsByCategory] = useState({});

  useEffect(() => {
    apiFetch("/api/payment-config")
      .then((d) => setCfg(d.config))
      .catch(() => setCfg(null));
  }, []);

  useEffect(() => {
    if (!showAll) return;
    apiFetch("/api/designations")
      .then((d) => {
        const grouped = {};
        for (const des of d.designations || []) {
          (grouped[des.category] ||= []).push(des.shortForm);
        }
        setDesignationsByCategory(grouped);
      })
      .catch(() => {});
  }, [showAll]);

  if (!cfg) return null;
  if (!showAll && !userType) return null;

  const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
  const L = (o) => (o && (o[lang] || o.en)) || "";

  return (
    <div className="border border-saffron/30 bg-saffron/5 p-4 sm:p-5">
      {showAll ? (
        <>
          <h3 className="font-bold text-ink">
            {lang === "hi" ? "श्रेणी अनुसार जॉइनिंग शुल्क" : "Joining fee by category"}
          </h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {["A", "B", "C", "D"].map((k) => (
              <div key={k} className="border border-ink/10 bg-white p-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">{L(CAT_LABEL[k])}</p>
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
                <p className="mt-3 border-t border-ink/10 pt-2 text-xs leading-relaxed text-ink/55">
                  {(designationsByCategory[k] || []).join(" / ")}
                </p>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <div className="flex items-baseline justify-between gap-3 sm:justify-start">
              <span className="text-sm font-semibold text-ink/70">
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
          {screenshotUploaded ? (
            <p className="text-center text-xs font-semibold text-green sm:text-left">
              {lang === "hi" ? "✓ भुगतान स्क्रीनशॉट अपलोड हो गया" : "✓ Payment screenshot uploaded"}
            </p>
          ) : (
            <AmountQr cfg={cfg} userType={userType} fee={cfg.joiningFees?.[userType]} lang={lang} />
          )}
        </div>
      )}

      {!paymentProvided && (
        <p className="mt-3 text-xs font-semibold text-saffron">
          {cfg.note ||
            (lang === "hi"
              ? "भुगतान के बाद नीचे स्क्रीनशॉट अपलोड करें और ट्रांजेक्शन आईडी भरें — इसके बिना रजिस्ट्रेशन पूरा नहीं होगा।"
              : "After paying, upload the screenshot and enter the transaction ID below — registration can't be completed without it.")}
        </p>
      )}
    </div>
  );
}

function Row({ k, v }) {
  return (
    <div className="flex items-baseline gap-2 border-b border-ink/10 pb-1">
      <dt className="shrink-0 text-ink/55">{k}:</dt>
      <dd className="break-anywhere font-semibold text-ink">{v}</dd>
    </div>
  );
}
