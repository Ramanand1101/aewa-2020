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

const GREEN = [31, 122, 53];
const BLUE = [30, 64, 175];

let _logoData = null;
async function logoDataUrl() {
  if (_logoData) return _logoData;
  try {
    const res = await fetch("/icons/icon-192.png");
    const blob = await res.blob();
    _logoData = await new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = () => resolve(null);
      fr.readAsDataURL(blob);
    });
  } catch {
    _logoData = null;
  }
  return _logoData;
}

const money = (n) => "Rs. " + Number(n || 0).toLocaleString("en-IN");

/** Builds an AEWA receipt as a real PDF and opens it in a new tab (browser
 *  PDF viewer) — mirrors the old NSCT downloadSahyog.php. */
async function openReceiptPdf({ categoryLabel, rows, thanks, title, filename }) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a5", orientation: "landscape" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const mid = W / 2;

  // dashed border frame
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(1.4);
  doc.setLineDashPattern([3, 2], 0);
  doc.rect(16, 16, W - 32, H - 32);
  doc.setLineWidth(0.5);
  doc.rect(22, 22, W - 44, H - 44);
  doc.setLineDashPattern([], 0);

  // logo watermark — crisp, centred
  const logo = await logoDataUrl();
  if (logo) {
    const s = 170;
    doc.saveGraphicsState();
    doc.setGState(new doc.GState({ opacity: 0.3 }));
    doc.addImage(logo, "PNG", mid - s / 2, 128, s, s);
    doc.restoreGraphicsState();
  }

  // heading
  doc.setFont("times", "bold");
  doc.setTextColor(...GREEN);
  doc.setFontSize(16);
  doc.text("AGRICULTURE EMPLOYEE ASSOCIATION", mid, 50, { align: "center" });
  const hw = doc.getTextWidth("AGRICULTURE EMPLOYEE ASSOCIATION");
  doc.setLineWidth(1);
  doc.line(mid - hw / 2, 56, mid + hw / 2, 56);

  doc.setFont("times", "normal");
  doc.setTextColor(...BLUE);
  doc.setFontSize(7.5);
  doc.text(
    "PAN No. AAKAA7218H    .    A Employee Charitable Society    .    Regd. No. FAI/0104/2020-2021",
    mid,
    71,
    { align: "center" }
  );
  doc.setFontSize(6);
  doc.text(
    "Awdhoot Nagar Colony, Near Deokali Bypass, Ayodhya (U.P.) 224001    |    Helpline: 9415488357    |    aeaup.2020@gmail.com",
    mid,
    82,
    { align: "center" }
  );

  doc.setFont("times", "bold");
  doc.setTextColor(...GREEN);
  doc.setFontSize(9);
  doc.text(categoryLabel, mid, 102, { align: "center" });

  const x = 48;
  const xr = W - 48;
  let y = 126;
  doc.setTextColor(...BLUE);
  doc.setFontSize(8);
  rows.forEach(([k, v]) => {
    doc.setFont("times", "normal");
    doc.text(`${k} :  `, x, y);
    doc.setFont("times", "bold");
    doc.text(String(v ?? "-"), x + doc.getTextWidth(`${k} :  `), y);
    doc.setDrawColor(...BLUE);
    doc.setLineWidth(0.4);
    doc.setLineDashPattern([1, 1.5], 0);
    doc.line(x, y + 6, xr, y + 6);
    doc.setLineDashPattern([], 0);
    y += 22;
  });

  doc.setFont("times", "bold");
  doc.setTextColor(...GREEN);
  doc.setFontSize(13);
  doc.text(thanks, mid, y + 16, { align: "center" });

  doc.setProperties({ title });

  const url = doc.output("bloburl");
  const w = window.open(url, "_blank");
  if (!w) doc.save(filename);
}

function openDonationReceipt(user, amount, date) {
  return openReceiptPdf({
    categoryLabel: `CATEGORY ${CAT[user.userType] || user.userType || "-"}`,
    rows: [
      ["Thank You For Donation To Sh./Smt./M/S", user.name],
      ["From Sh./Smt./M/S", user.fatherOrHusbandName],
      ["Mobile", user.phone],
      ["Email", user.email],
      ["Donated Amount", money(amount)],
      ["On", date],
      ["Transaction ID", user.paymentTransactionId || "-"],
      ["Cause For Donation", "SAHYOG"]
    ],
    thanks: "Thank You For Your Donation",
    title: `AEWA Donation Receipt - ${user.membershipId || user.name}`,
    filename: `AEWA-Receipt-${user.membershipId || "donation"}.pdf`
  });
}

function openKanyadanReceipt(user, k) {
  return openReceiptPdf({
    categoryLabel: "KANYADAN SAHYOG",
    rows: [
      ["Kanyadan Sahyog For Daughter / Sister", k.daughterName],
      ["Member Sh./Smt./M/S", user.name],
      ["Membership ID", user.membershipId],
      ["District", k.district],
      ["Marriage Date", fmtDate(k.marriageDate)],
      ["Amount Sanctioned", k.amountSanctioned ? money(k.amountSanctioned) : "-"],
      ["Application Status", String(k.status || "-").toUpperCase()],
      ["Cause For Donation", "KANYADAN"]
    ],
    thanks: "Best Wishes For The Marriage",
    title: `AEWA Kanyadan Receipt - ${user.membershipId || user.name}`,
    filename: `AEWA-Kanyadan-${user.membershipId || "kanyadan"}.pdf`
  });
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
            onClick={() => openDonationReceipt(user, user.paymentAmount, donatedOn)}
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
        <div className="mt-3">
          <button
            onClick={() => openKanyadanReceipt(user, k)}
            className="round-lg bg-green px-4 py-2 text-xs font-bold text-white transition hover:brightness-110"
          >
            {t("dash.sahyog.downloadReceipt")}
          </button>
        </div>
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
