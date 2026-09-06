"use client";

import Link from "next/link";
import { assetUrl } from "@/lib/api";
import { useMember } from "../layout";
import { useLanguage } from "@/lib/LanguageContext";
import { openDonationReceipt } from "@/lib/receipt";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-")
    : "—";

export default function DashVyawasthaListPage() {
  const { t } = useLanguage();
  const { user } = useMember();

  if (!user) return null;

  const has = user.paymentTransactionId || user.paymentAmount || user.paymentScreenshotUrl;
  const donatedOn = fmtDate(user.lastContributionAt || user.updatedAt);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-navy sm:text-2xl">{t("dash.nav.vyawastha")}</h1>
        <Link
          href="/dashboard/vyawastha/add"
          className="round-lg bg-green px-4 py-2 text-sm font-bold text-white transition hover:brightness-110"
        >
          {t("dash.vyawastha.addBtn")}
        </Link>
      </div>

      {!has ? (
        <p className="font-hi text-sm text-navy/50">{t("dash.vyawastha.noneYet")}</p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="round-xl border border-navy/10 bg-white p-5 shadow-sm">
            <span className="round-full inline-block bg-saffron/15 px-2.5 py-0.5 text-xs font-bold text-saffron">
              {t("dash.vyawastha.sno")} : 1
            </span>
            <p className="mt-2.5 text-sm">
              <span className="text-navy/55">{t("dash.sahyog.donatedOn")}: </span>
              <span className="font-semibold text-navy">{donatedOn}</span>
            </p>
            {user.paymentTransactionId && (
              <p className="mt-1.5 text-sm">
                <span className="text-navy/55">{t("dash.sahyog.txnId")}: </span>
                <span className="break-anywhere font-semibold text-navy">{user.paymentTransactionId}</span>
              </p>
            )}
            <p className="mt-1.5 text-sm">
              <span className="text-navy/55">{t("dash.sahyog.amount")}: </span>
              <span className="font-bold text-green">{inr(user.paymentAmount)}</span>
            </p>
            <span
              className={`round-full mt-2 inline-block px-2.5 py-0.5 text-xs font-bold ${
                user.paymentOcrVerified ? "bg-green/15 text-green" : "bg-navy/10 text-navy/60"
              }`}
            >
              {user.paymentOcrVerified ? t("dash.sahyog.verified") : t("dash.sahyog.pending")}
            </span>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={() => openDonationReceipt(user, user.paymentAmount, donatedOn)}
                className="round-lg bg-green px-4 py-2 text-xs font-bold text-white transition hover:brightness-110"
              >
                {t("dash.sahyog.downloadReceipt")}
              </button>
              <Link
                href="/dashboard/vyawastha/add"
                className="round-lg border border-green px-4 py-2 text-xs font-bold text-green transition hover:bg-green hover:text-white"
              >
                {t("dash.vyawastha.edit")}
              </Link>
              {user.paymentScreenshotUrl && (
                <a
                  href={assetUrl(user.paymentScreenshotUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="round-lg border border-navy/20 px-4 py-2 text-xs font-bold text-navy/70 transition hover:bg-navy/5"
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
