"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { useMember } from "../layout";
import { useLanguage } from "@/lib/LanguageContext";

function toDataUrl(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

export default function DonationUploadPage() {
  const { user, setUser } = useMember();
  const { t } = useLanguage();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [txn, setTxn] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState("");

  function pick(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function submit(e) {
    e.preventDefault();
    if (!file || !txn.trim()) {
      setErr(t("dash.donation.need"));
      return;
    }
    setBusy(true);
    setErr("");
    setMsg(null);
    try {
      const up = await apiFetch("/api/upload", {
        method: "POST",
        body: JSON.stringify({ fileDataUrl: await toDataUrl(file), folder: "donations" })
      });
      await apiFetch(`/api/users/${user._id}`, {
        method: "PATCH",
        body: JSON.stringify({
          paymentScreenshotUrl: up.url,
          paymentTransactionId: txn.trim(),
          paymentAmount: amount ? Number(amount) : undefined
        })
      });
      const me = await apiFetch("/api/auth/me");
      setUser(me.user);
      setMsg(t("dash.donation.done"));
      setFile(null);
      setPreview(null);
      setTxn("");
      setAmount("");
    } catch (e2) {
      setErr(e2.message || "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-navy sm:text-2xl">{t("dash.nav.donation")}</h1>
      <form onSubmit={submit} className="round-xl max-w-lg space-y-4 border border-navy/10 bg-white p-5 shadow-sm sm:p-7">
        <p className="font-hi text-sm text-navy/60">{t("dash.donation.help")}</p>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-navy/70">{t("dash.donation.screenshot")}</span>
          <input type="file" accept="image/*" onChange={pick} className="block w-full text-sm" />
        </label>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="max-h-48 rounded-lg border border-navy/10" />
        )}

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-navy/70">{t("dash.f.txnId")}</span>
          <input value={txn} onChange={(e) => setTxn(e.target.value)} className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-navy/70">{t("dash.f.amountPaid")} (₹)</span>
          <input
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
            className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>

        {err && <p className="text-sm font-semibold text-red-600">{err}</p>}
        {msg && <p className="text-sm font-semibold text-green">{msg}</p>}
        <button type="submit" disabled={busy} className="round-lg bg-green px-6 py-2.5 text-sm font-bold text-white transition hover:brightness-110">
          {busy ? t("dash.saving") : t("dash.donation.submit")}
        </button>
      </form>
    </div>
  );
}
