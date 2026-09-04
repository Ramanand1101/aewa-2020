"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, assetUrl } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import { useMember } from "../layout";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-")
    : "—";

const CAT = { A: "GOVT / CONTRACT", B: "PRIVATE", C: "PROFESSIONAL", D: "OTHERS" };

function ReceiptRow({ label, value }) {
  return (
    <p className="border-b border-dotted border-blue-800/50 pb-1 pt-3 text-[15px] leading-relaxed text-blue-800">
      {label} :&nbsp; <span className="font-semibold">{value || "—"}</span>
    </p>
  );
}

function DonationReceipt({ user, amount, date }) {
  return (
    <div id="aewa-receipt" className="mx-auto mt-8 w-full max-w-2xl bg-white p-1.5">
      <div className="relative overflow-hidden border-[3px] border-dashed border-green p-1.5">
        <div className="border border-dashed border-green px-6 py-8 sm:px-10">
          {/* watermark */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/img/logo-aewa.jpg"
            alt=""
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 w-2/3 -translate-x-1/2 -translate-y-1/2 opacity-[0.06]"
          />

          <div className="relative">
            <h2 className="text-center text-2xl font-extrabold uppercase tracking-wide text-green underline decoration-green/60 underline-offset-4 sm:text-3xl">
              Agriculture Employee Association
            </h2>
            <p className="mt-3 text-center text-sm font-medium text-blue-800">
              PAN No. AAKAA7218H &nbsp;·&nbsp; A Employee Charitable Society &nbsp;·&nbsp; Regd. No. FAI/0104/2020-2021
            </p>
            <p className="mt-1 text-center text-xs text-blue-800/80">
              Awdhoot Nagar Colony, Near Deokali Bypass, Ayodhya (U.P.) 224001 &nbsp;|&nbsp; Helpline: 9415488357 &nbsp;|&nbsp; aeaup.2020@gmail.com
            </p>

            <p className="mt-5 text-center text-lg font-bold uppercase tracking-wide text-green">
              Category {CAT[user.userType] || user.userType || "—"}
            </p>

            <div className="mt-4">
              <ReceiptRow label="Thank You For Donation To Sh./Smt./M/S" value={user.name} />
              <ReceiptRow label="From Sh./Smt./M/S" value={user.fatherOrHusbandName} />
              <ReceiptRow label="Mobile" value={user.phone} />
              <ReceiptRow label="Email" value={user.email} />
              <ReceiptRow label="Donated Amount" value={inr(amount)} />
              <ReceiptRow label="On" value={date} />
              <ReceiptRow label="Transaction ID" value={user.paymentTransactionId} />
              <ReceiptRow label="Cause For Donation" value="SAHYOG" />
            </div>

            <p className="mt-8 text-center text-2xl font-extrabold text-green">Thank You For Your Donation</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Card({ children, sno }) {
  return (
    <div className="round-lg border-2 border-saffron/60 bg-white p-5">
      {sno != null && <p className="mb-2 text-xs font-bold uppercase tracking-wide text-saffron">#{sno}</p>}
      {children}
    </div>
  );
}

function Field({ label, value, accent }) {
  return (
    <p className="mt-1.5 text-sm">
      <span className="text-navy/55">{label}: </span>
      <span className={accent ? "font-bold text-green" : "font-semibold text-navy break-anywhere"}>{value}</span>
    </p>
  );
}

export default function DashSahyogPage() {
  const { t } = useLanguage();
  const { user } = useMember();
  const [kanyadan, setKanyadan] = useState([]);

  useEffect(() => {
    if (!user?.membershipId) return;
    apiFetch(`/api/kanyadan?membershipId=${encodeURIComponent(user.membershipId)}`)
      .then((d) => setKanyadan(d.entries || []))
      .catch(() => {});
  }, [user?.membershipId]);

  if (!user) return null;

  const hasPayment = user.paymentTransactionId || user.paymentAmount || user.paymentScreenshotUrl;
  const donatedOn = fmtDate(user.lastContributionAt || user.updatedAt);
  const statusText = user.paymentOcrVerified ? t("dash.sahyog.verified") : t("dash.sahyog.pending");
  const cards = [];

  if (hasPayment) {
    cards.push(
      <Card key="payment" sno={cards.length + 1}>
        <p className="font-hi text-base font-bold text-saffron">
          {user.name} <span className="text-navy/40">· {user.membershipId}</span>
        </p>
        <p className="mt-0.5 text-xs font-semibold text-navy/50">{t("dash.sahyog.vyawasthaCard")}</p>
        <Field label={t("dash.sahyog.donatedOn")} value={donatedOn} />
        {user.paymentTransactionId && <Field label={t("dash.sahyog.txnId")} value={user.paymentTransactionId} />}
        <Field label={t("dash.sahyog.amount")} value={inr(user.paymentAmount)} accent />
        <p className="mt-2 text-xs font-semibold text-navy/50">{statusText}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={() => window.print()}
            className="round-lg bg-green px-4 py-2 text-xs font-bold text-white transition hover:brightness-110"
          >
            {t("dash.sahyog.downloadReceipt")}
          </button>
          {user.paymentScreenshotUrl && (
            <a
              href={assetUrl(user.paymentScreenshotUrl)}
              target="_blank"
              rel="noreferrer"
              className="round-lg border border-green px-4 py-2 text-xs font-bold text-green transition hover:bg-green hover:text-white"
            >
              {t("dash.sahyog.viewScreenshot")} →
            </a>
          )}
        </div>
      </Card>
    );
  }

  kanyadan.forEach((k) => {
    cards.push(
      <Card key={k._id} sno={cards.length + 1}>
        <p className="font-hi text-base font-bold text-saffron">
          {k.daughterName} <span className="text-navy/40">· {user.membershipId}</span>
        </p>
        <p className="mt-0.5 text-xs font-semibold text-navy/50">{t("dash.sahyog.kanyadanCard")}</p>
        <Field label={t("dash.f.district").replace(":", "")} value={k.district || "—"} />
        <Field label={t("dash.kanyadan.marriageDate")} value={fmtDate(k.marriageDate)} />
        {k.amountSanctioned ? (
          <Field label={t("dash.sahyog.amount")} value={inr(k.amountSanctioned)} accent />
        ) : null}
        <p className="mt-2 text-xs font-semibold text-navy/50">{k.status}</p>
      </Card>
    );
  });

  return (
    <div>
      <h1 className="text-xl font-bold text-navy sm:text-2xl">{t("dash.nav.viewSahyog")}</h1>
      <p className="font-hi mt-1 text-sm text-navy/60">{t("dash.sahyog.intro")}</p>

      {cards.length === 0 ? (
        <div className="round-lg mt-6 border border-navy/10 bg-white p-6 text-center">
          <p className="font-hi text-sm text-navy/60">{t("dash.sahyog.none")}</p>
          <Link
            href="/dashboard/donation"
            className="round-lg mt-4 inline-block bg-green px-5 py-2 text-sm font-bold text-white transition hover:brightness-110"
          >
            {t("dash.sahyog.uploadCta")} →
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2">{cards}</div>
      )}

      {hasPayment && <DonationReceipt user={user} amount={user.paymentAmount} date={donatedOn} />}

      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #aewa-receipt,
          #aewa-receipt * {
            visibility: visible;
          }
          #aewa-receipt {
            position: absolute;
            left: 0;
            top: 0;
          }
        }
      `}</style>
    </div>
  );
}
