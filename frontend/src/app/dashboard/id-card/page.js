"use client";

import { useMember } from "../layout";
import { useLanguage } from "@/lib/LanguageContext";
import { assetUrl } from "@/lib/api";
import { openIdCard, ORG_ADDRESS } from "@/lib/receipt";

const d = (v) => (v ? new Date(v).toLocaleDateString("en-GB").replace(/\//g, "-") : "—");

function IdField({ label, value }) {
  return (
    <p className="flex items-baseline gap-1.5">
      <span className="mt-[3px] h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" />
      <span className="min-w-0">
        <span className="block text-[9px] uppercase tracking-wide text-navy/45">{label}</span>
        <span className="font-semibold text-navy">{value}</span>
      </span>
    </p>
  );
}

export default function IdCardPage() {
  const { user } = useMember();
  const { t } = useLanguage();
  const categoryLabel = user.userType || "—";

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-navy sm:text-2xl">{t("dash.nav.idCard")}</h1>
        <button
          onClick={() => openIdCard(user, user.userType)}
          className="round-lg bg-green px-5 py-2 text-sm font-semibold text-white transition hover:brightness-110"
        >
          {t("dash.idcard.print")}
        </button>
      </div>

      <div className="round-lg mx-auto w-full max-w-md overflow-hidden border border-navy/15 bg-white shadow-md">
        <div className="flex items-center justify-between gap-3 bg-navy px-4 py-3 text-white">
          <div className="flex items-center gap-3">
            <img src="/img/logo-aewa.jpg" alt="" className="logo-round h-11 w-11 shrink-0 object-cover" />
            <div className="leading-tight">
              <p className="text-sm font-bold">AGRICULTURE EMPLOYEE ASSOCIATION (AEWA)</p>
              <p className="text-[11px] text-white/70">Reg. No. FAI/01041/2020-2021</p>
            </div>
          </div>
          <div className="shrink-0 text-right leading-tight">
            <p className="text-[9px] uppercase tracking-wide text-white/60">{t("dashboard.memberId")}</p>
            <p className="font-mono text-sm font-bold text-gold">{user.membershipId}</p>
          </div>
        </div>
        <div className="h-[3px] bg-gold" />

        <div className="flex gap-4 p-4">
          <div className="shrink-0">
            <div className="h-28 w-24 overflow-hidden border-2 border-gold bg-navy/5">
              {user.profilePhotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={assetUrl(user.profilePhotoUrl)} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-navy/30">Photo</div>
              )}
            </div>
            <p className="mt-2 border-t border-navy/20 pt-1 text-center text-[10px] text-navy/40">Signature</p>
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-hi text-base font-bold text-navy">{user.name}</p>
            <p className="text-xs italic text-green">{user.designation || "—"}</p>
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-navy/10 pt-2 text-xs">
              <IdField label={t("dash.f.category")} value={categoryLabel} />
              <IdField label={t("dash.f.mobile")} value={user.phone} />
              <IdField label={t("dash.f.headQuarter")} value={user.headQuarter || "—"} />
              <IdField label={t("dash.f.state")} value={user.state || "—"} />
              <IdField label={t("dash.f.company")} value={user.companyName || "—"} />
              {user.userType === "D" && <IdField label={t("dash.f.subHq")} value={user.subHeadquarter || "—"} />}
              <IdField label={t("dash.f.regTime")} value={d(user.joinedAt || user.createdAt)} />
            </div>
          </div>
        </div>

        <div className="border-t border-navy/10 bg-navy px-4 py-2 text-center">
          <p className="text-[11px] font-semibold text-gold">{ORG_ADDRESS}</p>
          <p className="mt-0.5 text-[10px] text-white/70">{t("dash.idcard.foot")}</p>
        </div>
      </div>
    </div>
  );
}
