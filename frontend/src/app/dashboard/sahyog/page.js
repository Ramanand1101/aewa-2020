"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, assetUrl } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import { useMember } from "../layout";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" })
    : "—";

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

      {hasPayment && (
        <div id="aewa-receipt" className="mx-auto mt-8 hidden w-full max-w-md border border-navy/15 bg-white p-6 print:block">
          <div className="flex items-center gap-3 border-b border-navy/15 pb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/img/logo-aewa.jpg" alt="" className="logo-round h-11 w-11 shrink-0 object-cover" />
            <div className="leading-tight">
              <p className="text-sm font-bold text-navy">AGRICULTURE EMPLOYEE ASSOCIATION</p>
              <p className="text-[11px] text-navy/60">Reg. No. FAI/01041/2020-2021</p>
            </div>
          </div>
          <p className="mt-4 text-center text-base font-bold uppercase tracking-wide text-navy">
            {t("dash.sahyog.receiptTitle")}
          </p>
          <dl className="mt-4 space-y-2 text-sm">
            {[
              [t("dash.sahyog.member"), `${user.name} (${user.membershipId})`],
              [t("dash.sahyog.donatedOn"), donatedOn],
              [t("dash.sahyog.txnId"), user.paymentTransactionId || "—"],
              [t("dash.sahyog.amount"), inr(user.paymentAmount)],
              [t("dash.sahyog.status"), statusText]
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-navy/10 pb-1">
                <dt className="text-navy/55">{k}</dt>
                <dd className="break-anywhere text-right font-semibold text-navy">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-center text-[11px] text-navy/45">{t("dash.sahyog.receiptFoot")}</p>
        </div>
      )}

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
