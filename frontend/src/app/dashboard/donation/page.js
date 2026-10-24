"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { useMember } from "../layout";
import { useLanguage } from "@/lib/LanguageContext";
import PaymentProofUpload from "@/components/PaymentProofUpload";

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
