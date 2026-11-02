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

/**
 * Build a UPI deep link that pre-fills the amount in any UPI app. Only a
 * fallback now: apps refuse such unsigned amount links to AEWA's merchant
 * UPI ID ("unable to make this payment"), so the bank's own signed QR is
 * shown instead whenever one is uploaded (cfg.qrImageUrl).
 * encodeURIComponent, not URLSearchParams — some apps show the "+" it uses
 * for spaces literally ("Joining+fee+Category+D").
 */
export function upiLink({ upiId, payeeName, amount, note }) {
  if (!upiId || !amount) return null;
  const params = { pa: upiId, pn: payeeName || "AEWA", am: Number(amount).toFixed(2), cu: "INR", ...(note ? { tn: note } : {}) };
  return `upi://pay?${Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`;
}

// Fee amount -> a QR image with exactly that amount in it, and the same
// payment as a link for the Pay button (what the QR itself encodes).
const FIXED_AMOUNT_QR = {
  1: {
    image: "/img/payment/aewa-upi-1rs.png",
    link: "upi://pay?pa=agricu9984@barodampay&pn=AGRICULTURE%20EMPLOYEE%20ASSOCIATION&am=1&cu=INR"
  }
};

// What the bank's signed QR encodes, per UPI ID — opening it as a link
// carries the bank's signature, so apps accept it (amount typed by hand).
const BANK_SIGNED_LINK = {
  "agricu9984@barodampay":
    "upi://pay?pa=agricu9984@barodampay&pn=AGRICULTURE%20EMPLOYEE%20ASSOCIATION&mc=&tn=Verified%20Merchant&am=&cu=INR&url=&mode=02&orgid=159012&mid=&msid=&mtid=&sign=MEUCIQDk5rrpF3d6+SXkSZIMNUodZ7rI4/sOBLM5g0WjurVwewIgHK73E9c9sOZLAsQ4SYEqx7m0ZSHizMeCYMlc9AmNsKg="
};

function PayButton({ href, children }) {
  return (
    <a href={href} className="bg-green px-5 py-2 text-center text-sm font-bold text-white transition hover:brightness-95">
      {children}
    </a>
  );
}

/** The bank's signed QR: scan, then type the amount by hand. */
export function BankQr({ cfg, amount, lang, size = "h-44 w-44" }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      {/* Opens full size — on the payer's own phone it can be saved and
          scanned from the gallery in the UPI app. */}
      <a href={assetUrl(cfg.qrImageUrl)} target="_blank" rel="noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={assetUrl(cfg.qrImageUrl)} alt="Payment QR" className={`${size} border border-ink/10 bg-white object-contain p-1`} />
      </a>
      <p className="text-center text-[11px] text-ink/50">
        {lang === "hi" ? "बड़ा देखने / सेव करने के लिए QR पर टैप करें" : "Tap the QR to open it full size / save it"}
      </p>
      {amount != null && (
        <p className="text-center text-sm font-bold text-green">
          {lang === "hi" ? `स्कैन करें, फिर राशि ₹${amount} लिखें` : `Scan, then type the amount ₹${amount}`}
        </p>
      )}
      {BANK_SIGNED_LINK[cfg.upiId] && (
        <PayButton href={BANK_SIGNED_LINK[cfg.upiId]}>
          {lang === "hi" ? "UPI ऐप से भुगतान करें" : "Pay with UPI app"}
        </PayButton>
      )}
      {cfg.upiId && <p className="text-center font-mono text-xs text-ink/60">{cfg.upiId}</p>}
    </div>
  );
}

function AmountQr({ cfg, userType, fee, lang }) {
  const note =
    (lang === "hi" ? "जॉइनिंग शुल्क " : "Joining fee ") + (CAT_LABEL[userType]?.en || userType || "");
  const link = upiLink({ upiId: cfg.upiId, payeeName: cfg.upiPayeeName || cfg.accountHolder, amount: fee, note });

  // A ready-made QR with the amount fixed in it, for a fee that has one
  // (₹1 while Category D is being tested).
  const fixed = FIXED_AMOUNT_QR[Number(fee)];
  if (fixed) {
    return (
      <div className="flex flex-col items-center gap-1.5">
        <a href={fixed.image} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={fixed.image} alt="Payment QR" className="h-52 w-40 border border-ink/10 bg-white object-contain p-1" />
        </a>
        <p className="text-center text-sm font-bold text-green">
          {lang === "hi" ? `स्कैन करें — ₹${fee} अपने आप भर जाएगा` : `Scan — ₹${fee} fills in`}
        </p>
        <PayButton href={fixed.link}>{lang === "hi" ? `₹${fee} भुगतान करें` : `Pay ₹${fee}`}</PayButton>
      </div>
    );
  }

  if (cfg.qrImageUrl) return <BankQr cfg={cfg} amount={fee} lang={lang} />;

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
          className="h-36 w-36 border border-ink/10 bg-white object-contain p-1"
        />
        <p className="text-center text-[11px] text-ink/50">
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
                    {!cfg.qrImageUrl && upiLink({ upiId: cfg.upiId, amount: cfg.joiningFees?.[k] }) && (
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
                  {!cfg.qrImageUrl && upiLink({ upiId: cfg.upiId, amount: cfg.joiningFees?.[k] }) && (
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
          {cfg.qrImageUrl && (
            <div className="mt-4 flex flex-col items-center gap-1">
              <BankQr cfg={cfg} lang={lang} />
              <p className="text-center text-xs text-ink/60">
                {lang === "hi" ? "स्कैन करें, फिर अपनी श्रेणी का शुल्क लिखें" : "Scan, then type your category's fee"}
              </p>
            </div>
          )}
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
