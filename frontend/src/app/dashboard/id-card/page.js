"use client";

import { useMember } from "../layout";
import { useLanguage } from "@/lib/LanguageContext";
import { assetUrl } from "@/lib/api";
import { openIdCard } from "@/lib/receipt";

const d = (v) => (v ? new Date(v).toLocaleDateString("en-GB").replace(/\//g, "-") : "—");

// English category labels for the PDF (helvetica can't render Devanagari).
const CAT_EN = {
  A: "Government & Contract Staff",
  B: "Private Employees",
  C: "Professionals",
  D: "Others"
};

export default function IdCardPage() {
  const { user } = useMember();
  const { t } = useLanguage();
  const categoryLabel = user.userType ? t(`register.userType${user.userType}`) : "—";

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-navy sm:text-2xl">{t("dash.nav.idCard")}</h1>
        <button
          onClick={() => openIdCard(user, CAT_EN[user.userType] || user.userType)}
          className="round-lg bg-green px-5 py-2 text-sm font-semibold text-white transition hover:brightness-110"
        >
          {t("dash.idcard.print")}
        </button>
      </div>

      <div className="round-lg mx-auto w-full max-w-md overflow-hidden border border-navy/15 bg-white shadow-md">
        <div className="flex items-center gap-3 bg-navy px-4 py-3 text-white">
          <img src="/img/logo-aewa.jpg" alt="" className="logo-round h-11 w-11 shrink-0 object-cover" />
          <div className="leading-tight">
            <p className="text-sm font-bold">AGRICULTURE EMPLOYEE ASSOCIATION</p>
            <p className="text-[11px] text-white/70">Reg. No. FAI/01041/2020-2021</p>
          </div>
        </div>

        <div className="flex gap-4 p-4">
          <div className="h-28 w-24 shrink-0 overflow-hidden border border-navy/15 bg-navy/5">
            {user.profilePhotoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={assetUrl(user.profilePhotoUrl)} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs text-navy/30">Photo</div>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1 text-sm">
            <p className="font-hi text-base font-bold text-navy">{user.name}</p>
            <p><span className="text-navy/50">{t("dash.f.category")}: </span>{categoryLabel}</p>
            <p><span className="text-navy/50">{t("dashboard.memberId")} </span><span className="font-mono">{user.membershipId}</span></p>
            <p><span className="text-navy/50">{t("dash.f.mobile")}: </span>{user.phone}</p>
            <p><span className="text-navy/50">{t("dash.f.headQuarter")}: </span>{user.headQuarter || "—"}</p>
            <p><span className="text-navy/50">{t("dash.f.company")}: </span>{user.companyName || "—"}</p>
            <p><span className="text-navy/50">{t("dash.f.regTime")}: </span>{d(user.joinedAt || user.createdAt)}</p>
          </div>
        </div>

        <p className="border-t border-navy/10 bg-navy/5 px-4 py-2 text-center text-[11px] text-navy/50">
          {t("dash.idcard.foot")}
        </p>
      </div>
    </div>
  );
}
