"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, assetUrl } from "@/lib/api";
import { useMember } from "../layout";
import { useLanguage } from "@/lib/LanguageContext";
import { openDonationReceipt } from "@/lib/receipt";
import LeafLoader from "@/components/LeafLoader";
import MembershipValidity, { validityStatus } from "@/components/MembershipValidity";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-")
    : "—";

export default function DashVyawasthaListPage() {
  const { t } = useLanguage();
  const { user } = useMember();
  const [payments, setPayments] = useState([]);
  const [loaded, setLoaded] = useState(false);
  // Set by the add form's redirect — a renewal is only a pending claim until
  // the bank credit is matched or an admin approves it.
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setSubmitted(new URLSearchParams(window.location.search).has("submitted"));
  }, []);

  useEffect(() => {
    if (!user) return;
    apiFetch("/api/payments/mine?purpose=vyawastha")
      .then((d) => setPayments(d.payments || []))
      .catch(() => setPayments([]))
      .finally(() => setLoaded(true));
  }, [user]);

  if (!user || !loaded) return <LeafLoader />;

  // Renewal is only offered once current cover is within 30 days of running
  // out (or already has) — not any time before, same window as the
  // "Renew Now" prompt on the profile page. No validUntil on record falls
  // back to showing the button rather than silently blocking it.
  const status = validityStatus(user);
  const canAddNow = !status || status.expired || status.soon;
  const hasRegistrationReceipt = Boolean(user.paymentTransactionId || user.paymentAmount);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-ink sm:text-2xl">{t("dash.nav.vyawastha")}</h1>
        {canAddNow && (
          <Link
            href="/dashboard/vyawastha/add"
            className="round-lg bg-green px-4 py-2 text-sm font-bold text-white transition hover:brightness-110"
          >
            {t("dash.vyawastha.addBtn")}
          </Link>
        )}
      </div>

      <MembershipValidity user={user} t={t} renewHref={null} />

      {hasRegistrationReceipt && (
        <div className="mb-5">
          <button
            type="button"
            onClick={() =>
              openDonationReceipt(
                user,
                user.paymentAmount,
                fmtDate(user.lastContributionAt || user.joinedAt || user.createdAt),
                user.payments?.[0]?.srNo
              )
            }
            className="round-lg border border-green px-4 py-2 text-xs font-bold text-green transition hover:bg-green hover:text-white"
          >
            {t("dash.profile.downloadReceipt")}
          </button>
        </div>
      )}

      {submitted && (
        <p className="font-hi round-lg mb-5 border border-saffron/30 bg-saffron/10 px-4 py-3 text-sm font-semibold text-ink/80">
          {t("dash.vyawastha.done")}
        </p>
      )}

      {payments.length === 0 ? (
        !hasRegistrationReceipt && (
          <p className="font-hi text-sm text-ink/50">{t("dash.vyawastha.noneYet")}</p>
        )
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {payments.map((p, i) => {
            const donatedOn = fmtDate(p.createdAt);
            return (
              <div key={p._id || p.id} className="round-xl border border-ink/10 bg-white p-5 shadow-sm">
                <span className="round-full inline-block bg-saffron/15 px-2.5 py-0.5 text-xs font-bold text-saffron">
                  {t("dash.vyawastha.sno")} : {payments.length - i}
                </span>
                <p className="mt-2.5 text-sm">
                  <span className="text-ink/55">{t("dash.sahyog.donatedOn")}: </span>
                  <span className="font-semibold text-ink">{donatedOn}</span>
                </p>
                {p.transactionId && (
                  <p className="mt-1.5 text-sm">
                    <span className="text-ink/55">{t("dash.sahyog.txnId")}: </span>
                    <span className="break-anywhere font-semibold text-ink">{p.transactionId}</span>
                  </p>
                )}
                <p className="mt-1.5 text-sm">
                  <span className="text-ink/55">{t("dash.sahyog.amount")}: </span>
                  <span className="font-bold text-green">{inr(p.amount)}</span>
                </p>
                <span
                  className={`round-full mt-2 inline-block px-2.5 py-0.5 text-xs font-bold ${
                    p.bankVerified ? "bg-green/15 text-green" : "bg-navy/10 text-ink/60"
                  }`}
                >
                  {/* bank-confirmed only — the client-side OCR flag isn't a verification */}
                  {p.bankVerified ? t("dash.sahyog.verified") : t("dash.sahyog.pending")}
                </span>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => openDonationReceipt(user, p.amount, donatedOn, p.srNo)}
                    className="round-lg bg-green px-4 py-2 text-xs font-bold text-white transition hover:brightness-110"
                  >
                    {t("dash.sahyog.downloadReceipt")}
                  </button>
                  {i === 0 && (
                    <Link
                      href="/dashboard/vyawastha/add"
                      className="round-lg border border-green px-4 py-2 text-xs font-bold text-green transition hover:bg-green hover:text-white"
                    >
                      {t("dash.vyawastha.edit")}
                    </Link>
                  )}
                  {p.screenshotUrl && (
                    <a
                      href={assetUrl(p.screenshotUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="round-lg border border-ink/20 px-4 py-2 text-xs font-bold text-ink/70 transition hover:bg-navy/5"
                    >
                      {t("dash.sahyog.viewScreenshot")} →
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
