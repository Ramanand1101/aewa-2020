"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { apiFetch, assetUrl, getToken } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import PaymentProofUpload from "@/components/PaymentProofUpload";

const fmtINR = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

export default function DonateCampaignPage() {
  const { id } = useParams();
  const { t, lang } = useLanguage();
  const [campaign, setCampaign] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [cfg, setCfg] = useState(null);
  const [loggedIn, setLoggedIn] = useState(null); // null = not checked yet

  const [amount, setAmount] = useState("");
  const [txn, setTxn] = useState("");
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [ocrVerified, setOcrVerified] = useState(false);
  const [dup, setDup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    setLoggedIn(Boolean(getToken()));
  }, []);

  useEffect(() => {
    if (!id) return;
    apiFetch(`/api/campaigns/${id}`)
      .then((d) => setCampaign(d.campaign))
      .catch(() => setNotFound(true));
    apiFetch("/api/payment-config")
      .then((d) => setCfg(d.config))
      .catch(() => {});
  }, [id]);

  async function submit(e) {
    e.preventDefault();
    if (dup) {
      setErr(t("register.txnDuplicate"));
      return;
    }
    if (!screenshotUrl || !amount || !txn.trim()) {
      setErr(t("donate.needAll"));
      return;
    }
    setBusy(true);
    setErr("");
    try {
      await apiFetch("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          purpose: "campaign",
          campaignId: id,
          screenshotUrl,
          transactionId: txn.trim(),
          amount: Number(amount),
          ocrVerified
        })
      });
      setDone(true);
    } catch (e2) {
      setErr(e2.message || "Failed");
    } finally {
      setBusy(false);
    }
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-lg font-bold text-ink">{t("donate.notFound")}</p>
        <Link href="/" className="mt-4 inline-block font-semibold text-saffron underline">
          {t("donate.backHome")}
        </Link>
      </div>
    );
  }

  if (!campaign) {
    return <div className="mx-auto max-w-lg px-4 py-16 text-center text-ink/50">…</div>;
  }

  if (campaign.status !== "active") {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-lg font-bold text-ink">{campaign.title}</p>
        <p className="mt-2 text-ink/60">{t("donate.closed")}</p>
        <Link href="/" className="mt-4 inline-block font-semibold text-saffron underline">
          {t("donate.backHome")}
        </Link>
      </div>
    );
  }

  const pct = campaign.targetAmount
    ? Math.min(100, Math.round((campaign.raisedAmount / campaign.targetAmount) * 100))
    : null;

  if (done) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="round-full mx-auto flex h-16 w-16 items-center justify-center bg-green/15 text-green">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </div>
        <p className="mt-4 text-xl font-bold text-ink">{t("donate.successTitle")}</p>
        <p className="mt-2 text-ink/60">{t("donate.successHint")}</p>
        <Link href="/dashboard" className="btn-primary mt-6 inline-block px-6 py-2.5">
          {t("donate.viewDashboard")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      {campaign.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={assetUrl(campaign.imageUrl)} alt="" className="mb-6 h-56 w-full rounded-xl object-cover sm:h-72" />
      )}
      <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">{campaign.title}</h1>
      <p className="mt-3 whitespace-pre-line text-ink/70">{campaign.description}</p>

      <div className="mt-5 round-xl border border-ink/10 bg-cream/70 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/45">{t("campaigns.raised")}</p>
            <p className="text-2xl font-extrabold text-saffron">{fmtINR(campaign.raisedAmount)}</p>
          </div>
          {campaign.targetAmount && (
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/45">{t("campaigns.goal")}</p>
              <p className="text-lg font-bold text-ink">{fmtINR(campaign.targetAmount)}</p>
            </div>
          )}
        </div>
        {pct !== null && (
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/10">
            <div className="h-full rounded-full bg-green" style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>

      {loggedIn === false ? (
        <div className="mt-8 round-xl border border-ink/10 bg-white p-6 text-center shadow-sm">
          <p className="font-bold text-ink">{t("donate.loginRequiredTitle")}</p>
          <p className="mt-1 text-sm text-ink/60">{t("donate.loginRequiredHint")}</p>
          <div className="mt-4 flex justify-center gap-3">
            <Link href="/login" className="btn-primary px-5 py-2 text-sm">
              {t("donate.login")}
            </Link>
            <Link href="/register" className="btn-outline px-5 py-2 text-sm">
              {t("donate.register")}
            </Link>
          </div>
        </div>
      ) : loggedIn ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-start">
          <div className="round-xl border border-ink/10 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="font-bold text-ink">{t("donate.formTitle")}</h2>
            <form onSubmit={submit} className="mt-4 space-y-4">
              <PaymentProofUpload
                transactionId={txn}
                onTransactionIdChange={setTxn}
                onScreenshotUploaded={setScreenshotUrl}
                onOcrVerifiedChange={setOcrVerified}
                onDuplicateChange={setDup}
                paidAmount={amount}
                onPaidAmountChange={setAmount}
              />
              {err && <p className="text-sm font-semibold text-red-600">{err}</p>}
              <button type="submit" disabled={busy} className="btn-primary w-full py-2.5">
                {busy ? t("donate.sending") : t("donate.submit")}
              </button>
            </form>
          </div>

          <div className="round-xl border border-ink/10 bg-white p-5 text-center shadow-sm sm:p-6">
            <h2 className="font-bold text-ink">{t("donate.scanPay")}</h2>
            <p className="mt-1 text-xs text-ink/50">{t("donate.scanPayHint")}</p>
            {cfg?.qrImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={assetUrl(cfg.qrImageUrl)}
                alt="Payment QR"
                className="round-lg mx-auto mt-4 h-52 w-52 border border-ink/10 bg-white object-contain p-2"
              />
            ) : cfg?.upiId ? (
              <div className="round-lg mx-auto mt-4 inline-block bg-white p-3 shadow-sm ring-1 ring-ink/10">
                <QRCodeSVG value={`upi://pay?pa=${cfg.upiId}&pn=${encodeURIComponent(cfg.upiPayeeName || "AEWA")}`} size={168} level="M" />
              </div>
            ) : null}
            {cfg?.upiId && (
              <div className="round-lg mt-4 flex items-center justify-center gap-1.5 bg-cream/70 px-4 py-2.5 font-mono text-sm font-semibold text-ink">
                {cfg.upiId}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
