"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { apiFetch, assetUrl, getToken } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import LeafLoader from "@/components/LeafLoader";
import { gatewayEnabled, payOnline } from "@/lib/cashfree";

const fmtINR = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

export default function DonateCampaignPage() {
  const { id } = useParams();
  const { t } = useLanguage();
  const [campaign, setCampaign] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [cfg, setCfg] = useState(null);
  const [loggedIn, setLoggedIn] = useState(null); // null = not checked yet

  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [imageOpen, setImageOpen] = useState(false);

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

  // Paid only through Cashfree (no QR/screenshot); recorded once Cashfree
  // confirms the payment (/payment/status).
  const gatewayDown = cfg !== null && !online;

  async function submit(e) {
    e.preventDefault();
    if (!online) {
      setErr(t("pay.unavailable"));
      return;
    }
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
        <div className="mt-8 grid max-w-xl gap-6 lg:items-start">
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
              {gatewayDown && <p className="round-lg bg-saffron/10 px-3 py-2 text-sm font-semibold text-ink/80">{t("pay.unavailable")}</p>}
              {err && <p className="text-sm font-semibold text-red-600">{err}</p>}
              <button type="submit" disabled={busy || !online} className="btn-primary w-full py-2.5">
                {busy ? t("pay.starting") : t("pay.online")}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
