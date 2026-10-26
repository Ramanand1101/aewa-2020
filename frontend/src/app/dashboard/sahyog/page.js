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
  const [payment, setPayment] = useState(null); // most recent donation payment, or undefined once loaded-and-empty
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user) return;
    apiFetch("/api/payments/mine?purpose=donation")
      .then((d) => setPayment(d.payments?.[0] || null))
      .catch(() => setPayment(null))
      .finally(() => setLoaded(true));
  }, [user]);

  if (!user || !loaded) return <LeafLoader />;

  const hasPayment = Boolean(payment);
  const donatedOn = fmtDate(payment?.createdAt);
  // Bank-confirmed only — the OCR flag is the payer's own device's guess.
  const statusText = payment?.bankVerified ? t("dash.sahyog.verified") : t("dash.sahyog.pending");

  return (
    <div>
      <h1 className="text-xl font-bold text-ink sm:text-2xl">{t("dash.nav.viewSahyog")}</h1>
      <p className="font-hi mt-1 text-sm text-ink/60">{t("dash.sahyog.intro")}</p>

      {!hasPayment ? (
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
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="round-xl border border-ink/10 bg-white p-5 shadow-sm">
            <span className="round-full inline-block bg-saffron/15 px-2.5 py-0.5 text-xs font-bold text-saffron">#1</span>
            <p className="font-hi mt-2 text-base font-bold text-ink">
              {user.name} <span className="text-ink/40">· {user.membershipId}</span>
            </p>
            <p className="mt-0.5 text-xs font-semibold text-ink/50">{t("dash.sahyog.vyawasthaCard")}</p>
            <Field label={t("dash.sahyog.donatedOn")} value={donatedOn} />
            {payment.transactionId && <Field label={t("dash.sahyog.txnId")} value={payment.transactionId} />}
            <Field label={t("dash.sahyog.amount")} value={inr(payment.amount)} accent />
            <span
              className={`round-full mt-2 inline-block px-2.5 py-0.5 text-xs font-bold ${
                payment.bankVerified ? "bg-green/15 text-green" : "bg-navy/10 text-ink/60"
              }`}
            >
              {statusText}
            </span>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={() => openDonationReceipt(user, payment.amount, donatedOn, payment.srNo)}
                className="round-lg bg-green px-4 py-2 text-xs font-bold text-white transition hover:brightness-110"
              >
                {t("dash.sahyog.downloadReceipt")}
              </button>
              {payment.screenshotUrl && (
                <a
                  href={assetUrl(payment.screenshotUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="round-lg border border-green px-4 py-2 text-xs font-bold text-green transition hover:bg-green hover:text-white"
                >
                  {t("dash.sahyog.viewScreenshot")} →
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
