"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { apiFetch } from "@/lib/api";
import { upiLink, BankQr } from "@/components/JoiningFeeInfo";
import PaymentProofUpload from "@/components/PaymentProofUpload";
import { gatewayEnabled, payOnline } from "@/lib/cashfree";
import { useMember } from "../../layout";
import { useLanguage } from "@/lib/LanguageContext";

const today = () => new Date().toISOString().slice(0, 10);

const CAT_LABEL = {
  A: { en: "Category A", hi: "श्रेणी A" },
  B: { en: "Category B", hi: "श्रेणी B" },
  C: { en: "Category C", hi: "श्रेणी C" },
  D: { en: "Category D", hi: "श्रेणी D" }
};

function CopyField({ label, value }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/45">{label}</p>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard?.writeText(value).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          });
        }}
        className="mt-0.5 flex items-center gap-1.5 font-mono text-sm font-semibold text-ink hover:text-saffron"
        title="Copy"
      >
        <span className="break-anywhere">{value}</span>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
          <rect x="9" y="9" width="12" height="12" rx="2" />
          <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
        </svg>
        {copied && <span className="text-[10px] font-bold text-green">Copied!</span>}
      </button>
    </div>
  );
}

export default function AddVyawasthaPage() {
  const { t, lang } = useLanguage();
  const { user, setUser } = useMember();
  const router = useRouter();
  const [cfg, setCfg] = useState(null);

  const [date, setDate] = useState(today());
  const [txn, setTxn] = useState("");
  const [txnCandidates, setTxnCandidates] = useState([]);
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [amount, setAmount] = useState("");
  const [ocrVerified, setOcrVerified] = useState(false);
  const [dup, setDup] = useState(false);
  const [amountTooLow, setAmountTooLow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    apiFetch("/api/payment-config")
      .then((d) => setCfg(d.config))
      .catch(() => {});
  }, []);

  const userType = user?.userType;
  const expectedAmount = cfg?.vyawasthaFees?.[userType];
  const L = (o) => (o && (o[lang] || o.en)) || "";

  const note = (lang === "hi" ? "व्यवस्था शुल्क " : "Vyawastha shulk ") + (userType || "");
  const link = expectedAmount
    ? upiLink({ upiId: cfg?.upiId, payeeName: cfg?.upiPayeeName || cfg?.accountHolder, amount: expectedAmount, note })
    : null;

  // Online gateway: the fee is fixed by the server and paid on Cashfree's
  // page; the renewal is recorded once Cashfree confirms (/payment/status).
  async function payNow() {
    setBusy(true);
    setErr("");
    try {
      await payOnline("/api/pg/orders", { purpose: "vyawastha" });
    } catch (e2) {
      setErr(e2.message || "Payment failed");
      setBusy(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (dup) {
      setErr(t("register.txnDuplicate"));
      return;
    }
    if (amountTooLow) {
      setErr(t("register.paidAmountTooLowGeneric"));
      return;
    }
    if (!screenshotUrl || !amount || !date || !txn.trim()) {
      setErr(t("dash.vyawastha.needAll"));
      return;
    }
    setBusy(true);
    setErr("");
    try {
      // Its own Payment row (purpose: "vyawastha") — NOT a User.payment*
      // write — so this can never clobber this member's registration payment
      // proof (see schema.prisma's Payment model comment for why that used
      // to happen).
      await apiFetch("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          purpose: "vyawastha",
          screenshotUrl,
          transactionId: txn.trim(),
          transactionIdCandidates: txnCandidates,
          amount: Number(amount),
          ocrVerified,
          paidOn: date
        })
      });
      // Submitting doesn't renew anything by itself — the membership turns
      // active only once the bank credit is matched or an admin approves it.
      const me = await apiFetch("/api/auth/me");
      setUser(me.user);
      router.push("/dashboard/vyawastha?submitted=1");
    } catch (e2) {
      setErr(e2.message || "Upload failed");
      setBusy(false);
    }
  }

  const inputCls =
    "w-full rounded-lg border border-ink/20 px-3 py-2 text-ink focus:border-saffron focus:outline-none focus:ring-1 focus:ring-saffron";

  return (
    <div>
      <div className="mb-1 flex items-center gap-1.5 text-xs text-ink/40">
        <Link href="/dashboard/vyawastha" className="font-semibold hover:text-ink">
          {t("dash.nav.vyawastha")}
        </Link>
        <span>›</span>
        <span>{t("dash.vyawastha.formTitle")}</span>
      </div>
      <h1 className="text-xl font-bold text-ink sm:text-2xl">{t("dash.vyawastha.formTitle")}</h1>
      <p className="mt-1 text-sm text-ink/55">{t("dash.vyawastha.help")}</p>

      {gatewayEnabled(cfg) ? (
        <div className="round-xl mt-5 max-w-lg border border-ink/10 bg-white p-5 shadow-sm sm:p-6">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/45">{t("dash.f.category")}</p>
          <p className="font-bold text-ink">{L(CAT_LABEL[userType]) || userType || "—"}</p>
          <p className="mt-1 text-3xl font-extrabold text-saffron">
            {expectedAmount ? "₹" + Number(expectedAmount).toLocaleString("en-IN") : "—"}
          </p>
          <p className="mt-3 text-sm text-ink/60">{t("pay.methods")}</p>
          {err && <p className="mt-3 text-sm font-semibold text-red-600">{err}</p>}
          <button
            type="button"
            onClick={payNow}
            disabled={busy || !expectedAmount}
            className="round-lg mt-4 flex w-full items-center justify-center gap-2 bg-green px-6 py-3 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-60"
          >
            {busy ? t("pay.starting") : `${t("pay.online")}${expectedAmount ? ` — ₹${Number(expectedAmount).toLocaleString("en-IN")}` : ""}`}
          </button>
          <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-ink/50">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-green">
              <path d="M12 2l7 3v6c0 5-3.5 8.5-7 9-3.5-.5-7-4-7-9V5l7-3z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
            {t("dash.vyawastha.secure")}
          </div>
        </div>
      ) : (
        <div className="mt-5 grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-start">
          {/* Donation Details */}
          <div className="round-xl border border-ink/10 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="font-bold text-ink">{t("dash.vyawastha.detailsTitle")}</h2>

            <div className="round-lg mt-4 flex flex-wrap items-start justify-between gap-4 bg-cream/70 p-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/45">{t("dash.f.category")}</p>
                <p className="font-bold text-ink">{L(CAT_LABEL[userType]) || userType || "—"}</p>
                <p className="mt-1 text-2xl font-extrabold text-saffron">
                  {expectedAmount ? "₹" + Number(expectedAmount).toLocaleString("en-IN") : "—"}
                </p>
              </div>
              <div className="space-y-2">
                <CopyField label={t("vyawastha.accountHolder")} value={cfg?.accountHolder || cfg?.upiPayeeName} />
                <CopyField label="UPI ID" value={cfg?.upiId} />
              </div>
            </div>

            <form onSubmit={submit} className="mt-5 space-y-4">
              {cfg && (
                <PaymentProofUpload
                  userType={userType}
                  expectedAmount={expectedAmount}
                  transactionId={txn}
                  onTransactionIdChange={setTxn}
                  onIdCandidatesChange={setTxnCandidates}
                  onScreenshotUploaded={setScreenshotUrl}
                  onOcrVerifiedChange={setOcrVerified}
                  onDuplicateChange={setDup}
                  onAmountTooLowChange={setAmountTooLow}
                  paidAmount={amount}
                  onPaidAmountChange={setAmount}
                />
              )}

              <label className="block text-sm">
                <span className="mb-1 block font-semibold text-ink/70">{t("dash.vyawastha.date")} *</span>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
              </label>

              {err && <p className="text-sm font-semibold text-red-600">{err}</p>}

              <button
                type="submit"
                disabled={busy}
                className="round-lg flex w-full items-center justify-center gap-2 bg-green px-6 py-3 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-60"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="10" rx="2" />
                  <path d="M7 11V7a5 5 0 0110 0v4" />
                </svg>
                {busy ? t("dash.saving") : t("dash.vyawastha.send")}
              </button>
            </form>
          </div>

          {/* Scan & Pay */}
          <div className="round-xl border border-ink/10 bg-white p-5 text-center shadow-sm sm:p-6">
            <h2 className="font-bold text-ink">{t("dash.vyawastha.scanPay")}</h2>
            <p className="mt-1 text-xs text-ink/50">{t("dash.vyawastha.scanPayHint")}</p>

            {cfg?.qrImageUrl ? (
              // The bank's signed QR — apps refuse our own amount link to
              // this merchant UPI ID, so the amount is typed by hand.
              <div className="mt-4">
                <BankQr cfg={cfg} amount={expectedAmount} lang={lang} size="h-52 w-52" />
              </div>
            ) : link ? (
              <>
                <div className="round-lg mx-auto mt-4 inline-block bg-white p-3 shadow-sm ring-1 ring-ink/10">
                  <QRCodeSVG value={link} size={168} level="M" />
                </div>
                <p className="mt-2 text-sm font-bold text-green">
                  {lang === "hi" ? `स्कैन करके ₹${expectedAmount} भुगतान करें` : `Scan to pay ₹${expectedAmount}`}
                </p>
                <a
                  href={link}
                  className="round-lg mt-3 inline-block bg-green px-5 py-2 text-sm font-bold text-white transition hover:brightness-95"
                >
                  {lang === "hi" ? `₹${expectedAmount} भुगतान करें` : `Pay ₹${expectedAmount}`}
                </a>
              </>
            ) : null}

            {link && (
              <div className="mt-4 flex items-center justify-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/img/payment/gpay.png" alt="Google Pay" className="logo-round h-8 w-8 border border-ink/10 object-contain" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/img/payment/phonepe.png" alt="PhonePe" className="logo-round h-8 w-8 border border-ink/10 object-contain" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/img/payment/paytm.png" alt="Paytm" className="logo-round h-8 w-8 border border-ink/10 object-contain" />
              </div>
            )}

            {cfg?.upiId && (
              <>
                <div className="my-4 flex items-center gap-3 text-[11px] font-semibold text-ink/35">
                  <span className="h-px flex-1 bg-navy/10" />
                  {t("dash.vyawastha.or")}
                  <span className="h-px flex-1 bg-navy/10" />
                </div>
                <div className="round-lg flex items-center justify-center gap-1.5 bg-cream/70 px-4 py-2.5 font-mono text-sm font-semibold text-ink">
                  {cfg.upiId}
                </div>
              </>
            )}

            <div className="round-lg mt-4 flex items-start gap-2 bg-saffron/10 p-3 text-left text-xs text-ink/70">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 shrink-0 text-saffron">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 16v-5M12 8h.01" />
              </svg>
              <span>{t("dash.vyawastha.uploadHint")}</span>
            </div>

            <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-ink/50">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-green">
                <path d="M12 2l7 3v6c0 5-3.5 8.5-7 9-3.5-.5-7-4-7-9V5l7-3z" />
                <path d="M9 12l2 2 4-4" />
              </svg>
              {t("dash.vyawastha.secure")}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
