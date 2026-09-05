"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { apiFetch, assetUrl } from "@/lib/api";
import { upiLink } from "@/components/JoiningFeeInfo";
import PaymentProofUpload from "@/components/PaymentProofUpload";
import { useMember } from "../../layout";
import { useLanguage } from "@/lib/LanguageContext";

const today = () => new Date().toISOString().slice(0, 10);

const CAT_LABEL = {
  A: { en: "Category A", hi: "श्रेणी A" },
  B: { en: "Category B", hi: "श्रेणी B" },
  C: { en: "Category C", hi: "श्रेणी C" },
  D: { en: "Category D", hi: "श्रेणी D" }
};

export default function AddVyawasthaPage() {
  const { t, lang } = useLanguage();
  const { user, setUser } = useMember();
  const router = useRouter();
  const [cfg, setCfg] = useState(null);

  const [date, setDate] = useState(today());
  const [txn, setTxn] = useState("");
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [amount, setAmount] = useState("");
  const [ocrVerified, setOcrVerified] = useState(false);
  const [dup, setDup] = useState(false);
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

  async function submit(e) {
    e.preventDefault();
    if (dup) {
      setErr(t("register.txnDuplicate"));
      return;
    }
    if (!screenshotUrl || !amount || !date || !txn.trim()) {
      setErr(t("dash.vyawastha.needAll"));
      return;
    }
    setBusy(true);
    setErr("");
    try {
      await apiFetch(`/api/users/${user._id}`, {
        method: "PATCH",
        body: JSON.stringify({
          paymentScreenshotUrl: screenshotUrl,
          paymentTransactionId: txn.trim(),
          paymentAmount: Number(amount),
          paymentOcrVerified: ocrVerified,
          lastContributionAt: new Date(date).toISOString()
        })
      });
      const me = await apiFetch("/api/auth/me");
      setUser(me.user);
      router.push("/dashboard/vyawastha");
    } catch (e2) {
      setErr(e2.message || "Upload failed");
      setBusy(false);
    }
  }

  const bank = cfg
    ? [
        [t("vyawastha.accountHolder"), cfg.accountHolder || cfg.upiPayeeName],
        [t("vyawastha.accountNumber"), cfg.accountNumber],
        [t("vyawastha.ifsc"), cfg.ifsc],
        [t("vyawastha.branch"), cfg.branch],
        [t("vyawastha.bank"), cfg.bank],
        ["UPI", cfg.upiId]
      ].filter(([, v]) => v)
    : [];

  const inputCls =
    "w-full rounded-lg border border-navy/20 px-3 py-2 text-navy focus:border-saffron focus:outline-none focus:ring-1 focus:ring-saffron";

  return (
    <div>
      <Link href="/dashboard/vyawastha" className="text-sm font-semibold text-navy/50 hover:text-navy">
        {t("dash.vyawastha.backToList")}
      </Link>
      <h1 className="mb-4 mt-2 text-xl font-bold text-navy sm:text-2xl">{t("dash.vyawastha.formTitle")}</h1>

      <div className="round-lg border border-navy/10 bg-white p-5 sm:p-7">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
          <dl className="space-y-3 text-sm">
            {userType && (
              <div>
                <dt className="font-semibold text-navy/55">{L(CAT_LABEL[userType])}</dt>
                <dd className="text-2xl font-extrabold text-saffron">
                  {expectedAmount ? "₹" + Number(expectedAmount).toLocaleString("en-IN") : "—"}
                </dd>
              </div>
            )}
            {bank.map(([k, v]) => (
              <div key={k} className="flex flex-wrap gap-x-2">
                <dt className="font-semibold text-navy/55">{k}:</dt>
                <dd className="break-anywhere font-bold text-navy">{v}</dd>
              </div>
            ))}
          </dl>

          {link ? (
            <div className="flex flex-col items-center gap-2">
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-navy/50">{t("dash.vyawastha.scanPay")}</p>
              <div className="bg-white p-2">
                <QRCodeSVG value={link} size={148} level="M" />
              </div>
              <p className="text-center text-[11px] font-semibold text-green">
                {lang === "hi"
                  ? `स्कैन करें — ₹${expectedAmount} अपने आप भर जाएगा`
                  : `Scan — ₹${expectedAmount} auto-fills`}
              </p>
              <a href={link} className="bg-green px-4 py-2 text-center text-sm font-bold text-white transition hover:brightness-95">
                {lang === "hi" ? `₹${expectedAmount} भुगतान करें` : `Pay ₹${expectedAmount}`}
              </a>
            </div>
          ) : cfg?.qrImageUrl ? (
            <div className="text-center">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-navy/50">{t("dash.vyawastha.scanPay")}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetUrl(cfg.qrImageUrl)}
                alt="Payment QR"
                className="mx-auto h-52 w-52 border border-navy/10 bg-white object-contain p-2"
              />
            </div>
          ) : null}
        </div>

        <form onSubmit={submit} className="mt-6 space-y-4 border-t border-navy/10 pt-6">
          {cfg && (
            <PaymentProofUpload
              userType={userType}
              expectedAmount={expectedAmount}
              transactionId={txn}
              onTransactionIdChange={setTxn}
              onScreenshotUploaded={setScreenshotUrl}
              onOcrVerifiedChange={setOcrVerified}
              onDuplicateChange={setDup}
              paidAmount={amount}
              onPaidAmountChange={setAmount}
            />
          )}

          <label className="block text-sm">
            <span className="mb-1 block font-semibold text-navy/70">{t("dash.vyawastha.date")} *</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </label>

          {err && <p className="text-sm font-semibold text-red-600">{err}</p>}

          <button
            type="submit"
            disabled={busy}
            className="round-lg w-full bg-green px-6 py-3 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-60"
          >
            {busy ? t("dash.saving") : t("dash.vyawastha.send")}
          </button>
        </form>
      </div>
    </div>
  );
}
