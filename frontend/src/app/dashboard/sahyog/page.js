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
const esc = (s) =>
  String(s ?? "—").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Opens the donation receipt as a standalone page in a new tab and triggers the
 *  print / "Save as PDF" dialog — mirrors the old NSCT downloadSahyog.php. */
function openReceipt(user, amount, date) {
  const origin = window.location.origin;
  const rows = [
    ["Thank You For Donation To Sh./Smt./M/S", user.name],
    ["From Sh./Smt./M/S", user.fatherOrHusbandName],
    ["Mobile", user.phone],
    ["Email", user.email],
    ["Donated Amount", inr(amount)],
    ["On", date],
    ["Transaction ID", user.paymentTransactionId],
    ["Cause For Donation", "SAHYOG"]
  ];
  const rowsHtml = rows
    .map(([k, v]) => `<p class="row">${esc(k)} :&nbsp; <b>${esc(v)}</b></p>`)
    .join("");

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AEWA Donation Receipt — ${esc(user.membershipId)}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{background:#fff;color:#1e40af;font-family:Georgia,'Times New Roman',serif;
    -webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{padding:28px}
  .cert{max-width:840px;margin:0 auto;border:3px dashed #1f7a35;padding:6px}
  .inner{border:1px dashed #1f7a35;padding:40px 46px;position:relative;overflow:hidden}
  .wm{position:absolute;left:50%;top:53%;width:62%;transform:translate(-50%,-50%);opacity:.08;z-index:0}
  .content{position:relative;z-index:1}
  .title{text-align:center}
  .title h1{display:inline-block;color:#1f7a35;text-transform:uppercase;font-size:30px;
    letter-spacing:.5px;border-bottom:2px solid #1f7a35;padding-bottom:5px}
  .sub{text-align:center;color:#1e40af;margin-top:14px;font-size:14px}
  .addr{text-align:center;color:#1e40af;opacity:.85;font-size:12px;margin-top:5px}
  .cat{text-align:center;color:#1f7a35;font-weight:bold;text-transform:uppercase;font-size:19px;margin:20px 0 6px}
  .row{color:#1e40af;font-size:15px;padding:15px 0 6px;border-bottom:1px dotted #1e40af}
  .thanks{text-align:center;color:#1f7a35;font-weight:bold;font-size:25px;margin-top:30px}
  @media print{body{padding:0}}
</style></head>
<body onload="setTimeout(function(){window.print()},350)">
  <div class="cert"><div class="inner">
    <img class="wm" src="${origin}/img/logo-aewa.jpg" alt="">
    <div class="content">
      <div class="title"><h1>Agriculture Employee Association</h1></div>
      <p class="sub">PAN No. AAKAA7218H &nbsp;&middot;&nbsp; A Employee Charitable Society &nbsp;&middot;&nbsp; Regd. No. FAI/0104/2020-2021</p>
      <p class="addr">Awdhoot Nagar Colony, Near Deokali Bypass, Ayodhya (U.P.) 224001 &nbsp;|&nbsp; Helpline: 9415488357 &nbsp;|&nbsp; aeaup.2020@gmail.com</p>
      <p class="cat">Category ${esc(CAT[user.userType] || user.userType)}</p>
      ${rowsHtml}
      <p class="thanks">Thank You For Your Donation</p>
    </div>
  </div></div>
</body></html>`;

  const w = window.open("", "_blank");
  if (!w) {
    alert("Please allow pop-ups to download the receipt.");
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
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
            onClick={() => openReceipt(user, user.paymentAmount, donatedOn)}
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
    </div>
  );
}
