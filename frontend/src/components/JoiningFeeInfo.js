"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const CAT_LABEL = {
  A: { en: "Category A", hi: "श्रेणी A" },
  B: { en: "Category B", hi: "श्रेणी B" },
  C: { en: "Category C", hi: "श्रेणी C" },
  D: { en: "Category D", hi: "श्रेणी D" }
};

/**
 * Shows the joining fee for the selected category (`userType`, "A".."D"),
 * or, with `showAll`, every category's fee (the fee page). Fees are paid
 * only online through Cashfree, from the registration form or the
 * dashboard — no QR, UPI ID or bank details are shown.
 */
export default function JoiningFeeInfo({
  userType,
  showAll = false,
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
                <p className="text-sm font-semibold text-ink">{L(CAT_LABEL[k])}</p>
                <p className="text-xl font-extrabold text-saffron">{inr(cfg.joiningFees?.[k])}</p>
                <p className="mt-3 border-t border-ink/10 pt-2 text-xs leading-relaxed text-ink/55">
                  {(designationsByCategory[k] || []).join(" / ")}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-xs font-semibold text-ink/60">
            {lang === "hi"
              ? "शुल्क रजिस्ट्रेशन फ़ॉर्म / डैशबोर्ड से ऑनलाइन जमा होता है — UPI, कार्ड या नेट बैंकिंग।"
              : "Fees are paid online from the registration form / your dashboard — UPI, card or net banking."}
          </p>
        </>
      ) : (
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="flex items-baseline justify-between gap-3 sm:justify-start">
            <span className="text-sm font-semibold text-ink/70">
              {lang === "hi" ? `${L(CAT_LABEL[userType])} जॉइनिंग शुल्क` : `${L(CAT_LABEL[userType])} joining fee`}
            </span>
            <span className="text-2xl font-extrabold text-saffron">{inr(cfg.joiningFees?.[userType])}</span>
          </div>
          <p className="text-xs text-ink/60 sm:max-w-[14rem]">
            {lang === "hi"
              ? "फ़ॉर्म भरने के बाद नीचे बटन से ऑनलाइन भुगतान करें — UPI QR, कार्ड या नेट बैंकिंग।"
              : "After filling the form, pay online with the button below — UPI QR, card or net banking."}
          </p>
        </div>
      )}
    </div>
  );
}
