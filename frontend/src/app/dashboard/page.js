"use client";

import Link from "next/link";
import { useMember } from "./layout";
import { useLanguage } from "@/lib/LanguageContext";
import ProfilePhotoUpload from "@/components/ProfilePhotoUpload";

const CAT = { A: "Govt / Contract", B: "Private", C: "Professional", D: "Others" };
const d = (v) => (v ? new Date(v).toLocaleDateString("en-GB").replace(/\//g, "-") : "—");
// Accounts registered before Designation/Head Quarter existed were migrated
// with a literal "—" placeholder in those fields — fall back to the old
// Profession/Workplace fields (which do hold the real historical data).
const orLegacy = (v, legacy) => (v && v !== "—" ? v : legacy);

function Row({ label, value }) {
  return (
    <p className="text-sm">
      <span className="font-bold text-navy">{label}: </span>
      <span className="text-navy/80">{value || "—"}</span>
    </p>
  );
}

function Section({ title, children }) {
  return (
    <div className="mt-6 first:mt-0">
      <h2 className="text-center text-lg font-bold text-rust underline decoration-rust/40 underline-offset-4">{title}</h2>
      <div className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </div>
  );
}

export default function ViewProfilePage() {
  const { user } = useMember();
  const { t } = useLanguage();

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-navy sm:text-2xl">{t("dash.nav.profile")}</h1>
        <Link
          href="/dashboard/edit"
          className="round-lg bg-green px-5 py-2 text-sm font-semibold text-white transition hover:brightness-110"
        >
          {t("dash.profile.edit")}
        </Link>
      </div>

      <div className="round-lg border border-dashed border-navy/25 bg-white p-5 sm:p-7">
        <div className="mb-6 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <ProfilePhotoUpload userId={user._id} currentUrl={user.profilePhotoUrl} />
          <div className="text-center sm:text-left">
            <p className="font-hi text-lg font-bold text-navy">{user.name}</p>
            <p className="text-sm text-navy/60">
              {t("dashboard.memberId")} <span className="font-mono">{user.membershipId}</span>
            </p>
            <p className="text-sm">
              {t("dashboard.status")}{" "}
              <span className={user.status === "active" ? "font-semibold text-green" : "font-semibold text-saffron"}>
                {user.status === "active" ? t("dashboard.statusActive") : t("dashboard.statusPending")}
              </span>
            </p>
          </div>
        </div>

        <Section title={t("dash.profile.basic")}>
          <Row label={t("dash.f.name")} value={user.name} />
          <Row label={t("dash.f.aadhaar")} value={user.aadhaarNumber} />
          <Row label={t("dash.f.email")} value={user.email} />
          <Row label={t("dash.f.gender")} value={user.gender} />
          <Row label={t("dash.f.dob")} value={d(user.dob)} />
          <Row label={t("dash.f.mobile")} value={user.phone} />
          <Row label={t("dash.f.father")} value={user.fatherOrHusbandName} />
          <Row label={t("dash.f.regTime")} value={d(user.joinedAt || user.createdAt)} />
          <Row label={t("dash.f.category")} value={CAT[user.userType] || user.userType} />
          <Row label={t("dash.f.designation")} value={orLegacy(user.designation, user.profession)} />
          <Row label={t("dash.f.company")} value={user.companyName} />
          <Row label={t("dash.f.postingDistrict")} value={user.postingDistrict?.name} />
          {user.subHeadquarter && <Row label={t("dash.f.subHq")} value={user.subHeadquarter} />}
          <Row label={t("dash.f.headQuarter")} value={orLegacy(user.headQuarter, user.workplace)} />
        </Section>

        <Section title={t("dash.profile.address")}>
          <Row label={t("dash.f.address")} value={user.address} />
          <Row label={t("dash.f.district")} value={user.postingDistrict?.name} />
          <Row label={t("dash.f.pin")} value={user.pincode} />
          <Row label={t("dash.f.state")} value={user.state} />
        </Section>

        <Section title={t("dash.profile.nominee")}>
          <Row label={t("dash.f.nomineeName")} value={user.nomineeName} />
          <Row label={t("dash.f.nomineeRelation")} value={user.nomineeRelation} />
          <Row label={t("dash.f.nomineeMobile")} value={user.nomineeMobile} />
        </Section>

        <Section title={t("dash.profile.payment")}>
          <Row label={t("dash.f.txnId")} value={user.paymentTransactionId} />
          <Row
            label={t("dash.f.amountPaid")}
            value={user.paymentAmount ? "₹" + Number(user.paymentAmount).toLocaleString("en-IN") : "—"}
          />
          <Row label={t("dash.f.lastPayment")} value={d(user.lastContributionAt)} />
        </Section>
      </div>
    </div>
  );
}
