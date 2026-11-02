"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useMember } from "../layout";
import { useLanguage } from "@/lib/LanguageContext";
import PaymentProofUpload from "@/components/PaymentProofUpload";
import { gatewayEnabled, payOnline } from "@/lib/cashfree";

export default function DonationUploadPage() {
  const { user, setUser } = useMember();
  const { t } = useLanguage();
  const [txn, setTxn] = useState("");
  const [txnCandidates, setTxnCandidates] = useState([]);
  const [amount, setAmount] = useState("");
  const [shotUrl, setShotUrl] = useState("");
  const [ocrVerified, setOcrVerified] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const [tooLow, setTooLow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");
  const [cfg, setCfg] = useState(null);

  useEffect(() => {
    apiFetch("/api/payment-config")
      .then((d) => setCfg(d.config))
      .catch(() => {});
  }, []);

  // Online gateway: the member picks an amount and pays on Cashfree's page;
  // the donation is recorded once Cashfree confirms (/payment/status).
  async function payNow(e) {
    e.preventDefault();
    if (!(Number(amount) >= 1)) {
      setErr(t("dash.donation.need"));
      return;
    }
    setBusy(true);
    setErr("");
    try {
      await payOnline("/api/pg/orders", { purpose: "donation", amount: Number(amount) });
    } catch (e2) {
      setErr(e2.message || "Payment failed");
      setBusy(false);
    }
  }

  const blocked = duplicate || tooLow || !shotUrl || !txn.trim();

  async function submit(e) {
    e.preventDefault();
    if (!shotUrl || !txn.trim()) {
      setErr(t("dash.donation.need"));
      return;
    }
    if (duplicate) {
      setErr(t("register.txnDuplicate"));
      return;
    }
    setBusy(true);
    setErr("");
    setDone(false);
    try {
      // Same rigour as registration: OCR-checked screenshot + transaction ID,
      // amount locked to the screenshot. Its own Payment row (purpose:
      // "donation") — NOT a User.payment* write — so this can never clobber
      // this member's registration payment proof (see schema.prisma's Payment
      // model comment for why that used to happen).
      await apiFetch("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          purpose: "donation",
          screenshotUrl: shotUrl,
          transactionId: txn.trim(),
          transactionIdCandidates: txnCandidates,
          amount: amount ? Number(amount) : undefined,
          ocrVerified
        })
      });
      const me = await apiFetch("/api/auth/me");
      setUser(me.user);
      setDone(true);
      setTxn("");
      setTxnCandidates([]);
      setAmount("");
      setShotUrl("");
      setOcrVerified(false);
    } catch (e2) {
      setErr(e2.message || "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  if (gatewayEnabled(cfg)) {
    return (
      <div>
        <h1 className="mb-4 text-xl font-bold text-ink sm:text-2xl">{t("dash.nav.donation")}</h1>
        <form onSubmit={payNow} className="round-xl max-w-lg space-y-4 border border-ink/10 bg-white p-5 shadow-card sm:p-7">
          <label className="block">
            <span className="label">{t("pay.amount")}</span>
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
          </label>
          <p className="text-xs text-ink/60">{t("pay.methods")}</p>
          {err && <p className="text-sm font-semibold text-red-600">{err}</p>}
          <button
            type="submit"
            disabled={busy}
            className="round-full bg-green px-6 py-2.5 text-sm font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? t("pay.starting") : t("pay.online")}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-ink sm:text-2xl">{t("dash.nav.donation")}</h1>
      <form onSubmit={submit} className="round-xl max-w-lg space-y-4 border border-ink/10 bg-white p-5 shadow-card sm:p-7">
        <p className="font-hi text-sm text-ink/60">{t("dash.donation.help")}</p>

        <PaymentProofUpload
          userType={user.userType}
          transactionId={txn}
          onTransactionIdChange={setTxn}
          onIdCandidatesChange={setTxnCandidates}
          paidAmount={amount}
          onPaidAmountChange={setAmount}
          onScreenshotUploaded={setShotUrl}
          onOcrVerifiedChange={setOcrVerified}
          onDuplicateChange={setDuplicate}
          onAmountTooLowChange={setTooLow}
        />

        {err && <p className="text-sm font-semibold text-red-600">{err}</p>}
        {done && <p className="font-hi text-sm font-semibold text-green">{t("dash.donation.done")}</p>}
        <button
          type="submit"
          disabled={busy || blocked}
          className="round-full bg-green px-6 py-2.5 text-sm font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? t("dash.saving") : t("dash.donation.submit")}
        </button>
      </form>
    </div>
  );
}
