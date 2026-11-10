"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { gatewayEnabled, payOnline } from "@/lib/cashfree";
import { useMember } from "../../layout";
import { useLanguage } from "@/lib/LanguageContext";

const CAT_LABEL = {
  A: { en: "Category A", hi: "श्रेणी A" },
  B: { en: "Category B", hi: "श्रेणी B" },
  C: { en: "Category C", hi: "श्रेणी C" },
  D: { en: "Category D", hi: "श्रेणी D" }
};

export default function AddVyawasthaPage() {
  const { t, lang } = useLanguage();
  const { user } = useMember();
  const [cfg, setCfg] = useState(null);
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
  // Paid only through Cashfree (no QR/screenshot). Until payment-config has
  // loaded the button just waits; if the gateway is off, say so.
  const online = gatewayEnabled(cfg);
  const gatewayDown = cfg !== null && !online;

  // The fee is fixed by the server and paid on Cashfree's page; the renewal
  // is recorded once Cashfree confirms (/payment/status).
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

      <div className="round-xl mt-5 max-w-lg border border-ink/10 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/45">{t("dash.f.category")}</p>
        <p className="font-bold text-ink">{L(CAT_LABEL[userType]) || userType || "—"}</p>
        <p className="mt-1 text-3xl font-extrabold text-saffron">
          {expectedAmount ? "₹" + Number(expectedAmount).toLocaleString("en-IN") : "—"}
        </p>
        <p className="mt-3 text-sm text-ink/60">{t("pay.methods")}</p>
        {gatewayDown && <p className="round-lg mt-3 bg-saffron/10 px-3 py-2 text-sm font-semibold text-ink/80">{t("pay.unavailable")}</p>}
        {err && <p className="mt-3 text-sm font-semibold text-red-600">{err}</p>}
        <button
          type="button"
          onClick={payNow}
          disabled={busy || !online || !expectedAmount}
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
    </div>
  );
}
