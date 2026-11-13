"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, assetUrl } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import { openDonationReceipt } from "@/lib/receipt";
import { useMember } from "../layout";
import LeafLoader from "@/components/LeafLoader";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-")
    : "—";

function Field({ label, value, accent }) {
  return (
    <p className="mt-1.5 text-sm">
      <span className="text-ink/55">{label}: </span>
      <span className={accent ? "font-bold text-green" : "font-semibold text-ink break-anywhere"}>{value}</span>
    </p>
  );
}

export default function DashSahyogPage() {
  const { t } = useLanguage();
  const { user } = useMember();
  const [payments, setPayments] = useState(null); // array once loaded
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!user) return;
    // Every kind of daan this member has ever given — general donations and
    // campaign (Sahyog) contributions alike — newest first.
    apiFetch("/api/payments/mine?purpose=donation,campaign")
      .then((d) => setPayments(d.payments || []))
      .catch(() => setPayments([]));
  }, [user]);

  if (!user || payments === null) return <LeafLoader />;

  const total = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  async function downloadReceipt(p) {
    setBusyId(p._id);
    try {
      await openDonationReceipt(user, p.amount, fmtDate(p.createdAt), p.srNo);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <h1 className="text-xl font-bold text-ink sm:text-2xl">{t("dash.nav.viewSahyog")}</h1>
      <p className="font-hi mt-1 text-sm text-ink/60">{t("dash.sahyog.intro")}</p>

      {payments.length === 0 ? (
        <div className="round-xl mt-6 border border-ink/10 bg-white p-6 text-center shadow-sm">
          <p className="font-hi text-sm text-ink/60">{t("dash.sahyog.none")}</p>
          <Link
            href="/dashboard/donation"
            className="round-lg mt-4 inline-block bg-green px-5 py-2 text-sm font-bold text-white transition hover:brightness-110"
          >
            {t("dash.sahyog.uploadCta")} →
          </Link>
        </div>
      ) : (
        <>
          {/* Lifetime summary */}
          <div className="round-xl mt-6 flex flex-wrap items-center justify-between gap-4 border border-green/20 bg-green/5 p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">{t("dash.sahyog.totalGiven")}</p>
              <p className="mt-1 text-3xl font-extrabold text-green">{inr(total)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">{t("dash.sahyog.countLabel")}</p>
              <p className="mt-1 text-3xl font-extrabold text-ink">{payments.length}</p>
            </div>
          </div>

          {/* Every contribution, each with its own receipt */}
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {payments.map((p, i) => {
              const isCampaign = p.purpose === "campaign";
              const typeLabel = isCampaign
                ? p.campaign?.title || t("dash.sahyog.campaignDonation")
                : t("dash.sahyog.generalDonation");
              return (
                <div key={p._id} className="round-xl border border-ink/10 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="round-full inline-block bg-saffron/15 px-2.5 py-0.5 text-xs font-bold text-saffron">
                      #{payments.length - i}
                    </span>
                    <span
                      className={`round-full inline-block px-2.5 py-0.5 text-xs font-bold ${
                        isCampaign ? "bg-navy/10 text-navy" : "bg-green/10 text-green"
                      }`}
                    >
                      {typeLabel}
                    </span>
                  </div>
                  <p className="font-hi mt-2 text-base font-bold text-ink">
                    {user.name} <span className="text-ink/40">· {user.membershipId}</span>
                  </p>
                  <Field label={t("dash.sahyog.donatedOn")} value={fmtDate(p.createdAt)} />
                  {p.srNo != null && <Field label={t("dash.sahyog.srNoLabel")} value={p.srNo} />}
                  {p.transactionId && <Field label={t("dash.sahyog.txnId")} value={p.transactionId} />}
                  <Field label={t("dash.sahyog.amount")} value={inr(p.amount)} accent />
                  <span
                    className={`round-full mt-2 inline-block px-2.5 py-0.5 text-xs font-bold ${
                      p.bankVerified ? "bg-green/15 text-green" : "bg-navy/10 text-ink/60"
                    }`}
                  >
                    {p.bankVerified ? t("dash.sahyog.verified") : t("dash.sahyog.pending")}
                  </span>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      disabled={busyId === p._id}
                      onClick={() => downloadReceipt(p)}
                      className="round-lg bg-green px-4 py-2 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-50"
                    >
                      {t("dash.sahyog.downloadReceipt")}
                    </button>
                    {p.screenshotUrl && (
                      <a
                        href={assetUrl(p.screenshotUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="round-lg border border-green px-4 py-2 text-xs font-bold text-green transition hover:bg-green hover:text-white"
                      >
                        {t("dash.sahyog.viewScreenshot")} →
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
