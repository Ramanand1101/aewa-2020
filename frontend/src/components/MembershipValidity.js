"use client";

import Link from "next/link";
import { formatValidUntil } from "@/lib/validity";

// Shared with the "Renew Now" prompt elsewhere — a renewal is offered once
// cover is within 30 days of running out, not any time before.
export function validityStatus(user) {
  if (!user?.validUntil) return null;
  const validUntil = new Date(user.validUntil);
  const daysLeft = Math.ceil((validUntil - new Date()) / (1000 * 60 * 60 * 24));
  const expired = daysLeft < 0;
  const soon = !expired && daysLeft <= 30;
  return { validUntil, daysLeft, expired, soon };
}

export default function MembershipValidity({ user, t, renewHref = "/dashboard/vyawastha/add" }) {
  const status = validityStatus(user);
  if (!status) return null;
  const { daysLeft, expired, soon, validUntil } = status;
  const tone = expired
    ? { box: "border-red-200 bg-red-50 text-red-700", btn: "bg-red-600 hover:bg-red-700" }
    : soon
    ? { box: "border-saffron/30 bg-saffron/10 text-saffron", btn: "bg-saffron hover:brightness-95" }
    : { box: "border-green/25 bg-green/5 text-green", btn: "bg-green hover:brightness-95" };
  const dateStr = formatValidUntil(validUntil);

  return (
    <div className={`round-lg mb-4 flex flex-wrap items-center justify-between gap-3 border p-4 ${tone.box}`}>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wide opacity-70">{t("dash.profile.validity")}</p>
        <p className="mt-0.5 text-sm font-bold">
          {expired
            ? t("dash.profile.expiredOn").replace("{date}", dateStr)
            : `${t("dash.profile.validUntil")} ${dateStr} — ${daysLeft} ${t(daysLeft === 1 ? "dash.profile.dayLeft" : "dash.profile.daysLeft")}`}
        </p>
      </div>
      {(expired || soon) && renewHref && (
        <Link href={renewHref} className={`round-full px-4 py-1.5 text-xs font-bold text-white transition ${tone.btn}`}>
          {t("dashboard.renewal.renewNow")}
        </Link>
      )}
    </div>
  );
}
