"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, setSession } from "@/lib/api";
import { orderSecret, forgetOrder } from "@/lib/cashfree";
import { useLanguage } from "@/lib/LanguageContext";
import LeafLoader from "@/components/LeafLoader";

// Where Cashfree sends the payer back to. The backend checks the order with
// Cashfree itself and records it (creating the account, for a registration);
// this page only shows the outcome. Cashfree can take a little while to see
// a UPI payment through, so an unsettled one is re-checked a few times.
const POLL_MS = 3000;
const MAX_POLLS = 10;
// An order with no attempt (or only failed ones) is re-checked this many
// times before calling it failed — Cashfree may not have the attempt yet.
const FAILED_AFTER = 2;

const RETRY_PATH = {
  registration: "/register",
  vyawastha: "/dashboard/vyawastha/add",
  donation: "/dashboard/donation"
};

function Icon({ ok }) {
  return (
    <div className={`round-full mx-auto flex h-16 w-16 items-center justify-center ${ok ? "bg-green/15 text-green" : "bg-saffron/15 text-saffron"}`}>
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        {ok ? <path d="M20 6L9 17l-5-5" /> : <path d="M12 8v5M12 16h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />}
      </svg>
    </div>
  );
}

export default function PaymentStatusPage() {
  const { t } = useLanguage();
  const [orderId, setOrderId] = useState(undefined);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [payErr, setPayErr] = useState("");
  const [polls, setPolls] = useState(0);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setOrderId(q.get("order_id") || "");
    // Reason the gateway handed back when checkout failed (if any).
    setPayErr(q.get("err") || "");
  }, []);

  const check = useCallback(async () => {
    try {
      const data = await apiFetch(`/api/pg/orders/${encodeURIComponent(orderId)}/confirm`, {
        method: "POST",
        body: JSON.stringify({ secret: orderSecret(orderId) })
      });
      if (data.status === "fulfilled" && data.purpose === "registration") {
        if (data.token) setSession(data.token, data.user);
        // The sign-up form's saved draft (see register/page.js) is done with.
        try {
          localStorage.removeItem("aewa_register_draft");
        } catch {
          // ignore
        }
      }
      if (["fulfilled", "failed", "expired"].includes(data.status)) forgetOrder(orderId);
      setError("");
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setPolls((p) => p + 1);
    }
  }, [orderId]);

  useEffect(() => {
    if (orderId) check();
  }, [orderId, check]);

  const settled = result && ["fulfilled", "failed", "expired"].includes(result.status);
  const gaveUp = result && !settled && result.attempt !== "pending" && polls > FAILED_AFTER;
  const waiting = !settled && !gaveUp && polls < MAX_POLLS;

  useEffect(() => {
    if (!orderId || !waiting || polls === 0) return;
    const timer = setTimeout(check, POLL_MS);
    return () => clearTimeout(timer);
  }, [orderId, waiting, polls, check]);

  if (orderId === undefined) return <LeafLoader />;

  const retryPath = result?.purpose === "campaign" ? `/donate/${result.campaignId}` : RETRY_PATH[result?.purpose] || "/";
  const box = (children) => <div className="mx-auto max-w-lg px-4 py-16 text-center">{children}</div>;
  // The exact reason the payment gateway gave, shown so the payer knows why it
  // failed (e.g. "this business is not allowed to accept payments on this
  // website") rather than just "something went wrong".
  const gatewayError = payErr ? (
    <p className="round-lg mx-auto mt-4 max-w-sm border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{payErr}</p>
  ) : null;

  if (!orderId || error === "Order not found") {
    return box(
      <>
        <p className="text-lg font-bold text-ink">{t("pay.notFound")}</p>
        <Link href="/" className="btn-primary mt-6 inline-block px-6 py-2.5">{t("pay.goHome")}</Link>
      </>
    );
  }

  if (result?.status === "fulfilled") {
    const registration = result.purpose === "registration";
    const loggedIn = registration ? Boolean(result.token) : true;
    return box(
      <>
        <Icon ok />
        <p className="mt-4 text-xl font-bold text-ink">{registration ? t("pay.registeredTitle") : t("pay.successTitle")}</p>
        <p className="mt-2 text-ink/60">
          {registration ? t("pay.registeredHint") : result.purpose === "vyawastha" ? t("pay.renewedHint") : t("pay.thanksHint")}
        </p>
        <dl className="round-xl mx-auto mt-5 max-w-sm space-y-1.5 border border-ink/10 bg-white p-4 text-left text-sm">
          {result.membershipId && <Row k={t("pay.membershipId")} v={result.membershipId} />}
          <Row k={t("pay.amountPaid")} v={`₹${Number(result.amount).toLocaleString("en-IN")}`} />
          {result.srNo != null && <Row k={t("pay.receiptNo")} v={result.srNo} />}
          {result.transactionId && <Row k={t("pay.txnId")} v={result.transactionId} />}
        </dl>
        {result.purpose === "campaign" && !loggedIn ? null : (
          <Link href={loggedIn ? "/dashboard" : "/login"} className="btn-primary mt-6 inline-block px-6 py-2.5">
            {loggedIn ? t("pay.goDashboard") : t("pay.goLogin")}
          </Link>
        )}
      </>
    );
  }

  if (result?.status === "failed") {
    return box(
      <>
        <Icon />
        <p className="mt-4 text-xl font-bold text-ink">{t("pay.problemTitle")}</p>
        <p className="mt-2 text-ink/60">{t("pay.problemHint")}</p>
        {gatewayError}
        <p className="mt-2 break-all font-mono text-sm font-semibold text-ink">{result.orderId}</p>
        {result.error && <p className="mt-3 text-sm text-red-600">{result.error}</p>}
        <Link href="/contact" className="btn-primary mt-6 inline-block px-6 py-2.5">{t("pay.contact")}</Link>
      </>
    );
  }

  if (result?.status === "expired" || gaveUp) {
    return box(
      <>
        <Icon />
        <p className="mt-4 text-xl font-bold text-ink">{t("pay.failedTitle")}</p>
        <p className="mt-2 text-ink/60">{t("pay.failedHint")}</p>
        {gatewayError}
        <Link href={retryPath} className="btn-primary mt-6 inline-block px-6 py-2.5">{t("pay.tryAgain")}</Link>
      </>
    );
  }

  if (waiting) {
    return box(
      <>
        <LeafLoader label={t("pay.checking")} />
        <p className="mt-1 text-sm text-ink/60">{t("pay.checkingHint")}</p>
      </>
    );
  }

  // Still not settled after every re-check (e.g. a UPI payment the bank
  // hasn't confirmed yet) — the webhook will finish it on its own.
  return box(
    <>
      <Icon />
      <p className="mt-4 text-xl font-bold text-ink">{t("pay.pendingTitle")}</p>
      <p className="mt-2 text-ink/60">{t("pay.pendingHint")}</p>
      {gatewayError}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <p className="mt-2 break-all font-mono text-xs text-ink/50">{orderId}</p>
      <button type="button" onClick={() => { setPolls(0); check(); }} className="btn-primary mt-6 px-6 py-2.5">
        {t("pay.checkAgain")}
      </button>
    </>
  );
}

function Row({ k, v }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-ink/55">{k}</dt>
      <dd className="break-all text-right font-semibold text-ink">{v}</dd>
    </div>
  );
}
