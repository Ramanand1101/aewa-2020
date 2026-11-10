"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import { gatewayEnabled, payOnline } from "@/lib/cashfree";

// Donations are paid only through Cashfree (no QR/screenshot): the member
// picks an amount and pays on Cashfree's page; the donation is recorded
// once Cashfree confirms (/payment/status).
export default function DonationUploadPage() {
  const { t } = useLanguage();
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [cfg, setCfg] = useState(null);

  useEffect(() => {
    apiFetch("/api/payment-config")
      .then((d) => setCfg(d.config))
      .catch(() => {});
  }, []);

  const online = gatewayEnabled(cfg);
  const gatewayDown = cfg !== null && !online;

  async function payNow(e) {
    e.preventDefault();
    if (!online) {
      setErr(t("pay.unavailable"));
      return;
    }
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
        {gatewayDown && <p className="round-lg bg-saffron/10 px-3 py-2 text-sm font-semibold text-ink/80">{t("pay.unavailable")}</p>}
        {err && <p className="text-sm font-semibold text-red-600">{err}</p>}
        <button
          type="submit"
          disabled={busy || !online}
          className="round-full bg-green px-6 py-2.5 text-sm font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? t("pay.starting") : t("pay.online")}
        </button>
      </form>
    </div>
  );
}
