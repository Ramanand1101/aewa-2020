"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { apiFetch, assetUrl, getToken } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import PaymentProofUpload from "@/components/PaymentProofUpload";
import LeafLoader from "@/components/LeafLoader";
import { gatewayEnabled, payOnline } from "@/lib/cashfree";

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
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [imageOpen, setImageOpen] = useState(false);
  const [txnCandidates, setTxnCandidates] = useState([]);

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

  const online = gatewayEnabled(cfg);

  async function submit(e) {
    e.preventDefault();
    if (online) {
      if (!(Number(amount) >= 1)) {
        setErr(t("donate.needAll"));
        return;
      }
      if (!loggedIn && (!guestName.trim() || !guestPhone.trim() || !guestEmail.trim())) {
        setErr(t("donate.guestNeedAll"));
        return;
      }
      setBusy(true);
      setErr("");
      try {
        // Recorded once Cashfree confirms the payment (/payment/status).
        if (loggedIn) {
          await payOnline("/api/pg/orders", { purpose: "campaign", campaignId: id, amount: Number(amount) });
        } else {
          await payOnline("/api/pg/orders/guest", {
            campaignId: id,
            amount: Number(amount),
            guestName: guestName.trim(),
            guestPhone: guestPhone.trim(),
            guestEmail: guestEmail.trim()
          });
        }
      } catch (e2) {
        setErr(e2.message || "Failed");
        setBusy(false);
      }
      return;
    }
    if (dup) {
      setErr(t("register.txnDuplicate"));
      return;
    }
    if (!screenshotUrl || !amount || !txn.trim()) {
      setErr(t("donate.needAll"));
      return;
    }
    if (!loggedIn && (!guestName.trim() || !guestPhone.trim() || !guestEmail.trim())) {
      setErr(t("donate.guestNeedAll"));
      return;
    }
    setBusy(true);
    setErr("");
    try {
      if (loggedIn) {
        await apiFetch("/api/payments", {
          method: "POST",
          body: JSON.stringify({
            purpose: "campaign",
            campaignId: id,
            screenshotUrl,
            transactionId: txn.trim(),
            transactionIdCandidates: txnCandidates,
            amount: Number(amount),
            ocrVerified
          })
        });
      } else {
        await apiFetch("/api/payments/guest", {
          method: "POST",
          body: JSON.stringify({
            campaignId: id,
            screenshotUrl,
            transactionId: txn.trim(),
            transactionIdCandidates: txnCandidates,
            amount: Number(amount),
            ocrVerified,
            guestName: guestName.trim(),
            guestPhone: guestPhone.trim(),
            guestEmail: guestEmail.trim()
          })
        });
      }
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
    return <LeafLoader />;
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
        <p className="mt-2 text-ink/60">{loggedIn ? t("donate.successHint") : t("donate.successHintGuest")}</p>
        {loggedIn ? (
          <Link href="/dashboard" className="btn-primary mt-6 inline-block px-6 py-2.5">
            {t("donate.viewDashboard")}
          </Link>
        ) : (
          <Link href="/" className="btn-primary mt-6 inline-block px-6 py-2.5">
            {t("donate.backHome")}
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      {campaign.imageUrl && (
        <button
          type="button"
          onClick={() => setImageOpen(true)}
          className="mb-6 block w-full cursor-zoom-in"
          aria-label={t("donate.viewFullImage")}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={assetUrl(campaign.imageUrl)}
            alt=""
            className="h-56 w-full rounded-xl bg-mist object-contain sm:h-72"
          />
        </button>
      )}

      {imageOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/80 p-4"
          onClick={() => setImageOpen(false)}
        >
          <div className="max-h-[90vh] max-w-4xl overflow-auto rounded-xl bg-white p-3" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={assetUrl(campaign.imageUrl)} alt="" className="mx-auto max-h-[80vh] w-auto rounded-lg" />
            <div className="flex justify-end pt-3">
              <button
                onClick={() => setImageOpen(false)}
                className="rounded-md border border-ink/20 px-3 py-1 text-sm font-semibold text-ink"
              >
                {t("donate.closeImage")}
              </button>
            </div>
          </div>
        </div>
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

      {loggedIn !== null && (
        <div className={`mt-8 grid gap-6 lg:items-start ${online ? "max-w-xl" : "lg:grid-cols-[1fr_1.25fr]"}`}>
          {!online && (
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
          )}

          <div className="round-xl border border-ink/10 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="font-bold text-ink">{t("donate.formTitle")}</h2>
            {loggedIn === false && (
              <p className="font-hi mt-1 text-xs text-ink/60">
                {t("donate.guestHint")}{" "}
                <Link href="/login" className="font-semibold text-saffron underline">
                  {t("donate.login")}
                </Link>
              </p>
            )}
            <form onSubmit={submit} className="mt-4 space-y-4">
              {loggedIn === false && (
                <>
                  <div>
                    <label className="label">{t("donate.guestName")}</label>
                    <input required className="input" value={guestName} onChange={(e) => setGuestName(e.target.value)} />
                  </div>
                  <div>
                    <label className="label">{t("donate.guestPhone")}</label>
                    <input
                      required
                      type="tel"
                      className="input"
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">{t("donate.guestEmail")}</label>
                    <input
                      required
                      type="email"
                      className="input"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                    />
                  </div>
                </>
              )}
              {online ? (
                <div>
                  <label className="label">{t("pay.amount")}</label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    className="input"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                  <p className="mt-2 text-xs text-ink/60">{t("pay.methods")}</p>
                </div>
              ) : (
                <PaymentProofUpload
                  transactionId={txn}
                  onTransactionIdChange={setTxn}
                  onIdCandidatesChange={setTxnCandidates}
                  onScreenshotUploaded={setScreenshotUrl}
                  onOcrVerifiedChange={setOcrVerified}
                  onDuplicateChange={setDup}
                  paidAmount={amount}
                  onPaidAmountChange={setAmount}
                />
              )}
              {err && <p className="text-sm font-semibold text-red-600">{err}</p>}
              <button type="submit" disabled={busy} className="btn-primary w-full py-2.5">
                {busy ? (online ? t("pay.starting") : t("donate.sending")) : online ? t("pay.online") : t("donate.submit")}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
