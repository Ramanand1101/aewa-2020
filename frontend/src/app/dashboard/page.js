"use client";

import Link from "next/link";
import { useMember } from "./layout";
import { useLanguage } from "@/lib/LanguageContext";
import ProfilePhotoUpload from "@/components/ProfilePhotoUpload";
import { bloodGroupLabel } from "@/lib/bloodGroup";
import { openIdCard, openDonationReceipt } from "@/lib/receipt";

// Category is just its letter (A/B/C/D) — no descriptive sub-label, which
// only confused members about what each one meant.
const categoryLabel = (t) => (t ? `Category ${t}` : "—");
const d = (v) => (v ? new Date(v).toLocaleDateString("en-GB").replace(/\//g, "-") : "—");
// Accounts registered before Designation/Head Quarter existed were migrated
// with a literal "—" placeholder in those fields — fall back to the old
// Profession/Workplace fields (which do hold the real historical data).
const orLegacy = (v, legacy) => (v && v !== "—" ? v : legacy);

function Row({ label, value }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/45">{label}</p>
      <p className="text-sm font-semibold text-ink">{value || "—"}</p>
    </div>
  );
}

function MembershipValidity({ user, t }) {
  if (!user.validUntil) return null;
  const validUntil = new Date(user.validUntil);
  const daysLeft = Math.ceil((validUntil - new Date()) / (1000 * 60 * 60 * 24));
  const expired = daysLeft < 0;
  const soon = !expired && daysLeft <= 30;
  const tone = expired
    ? { box: "border-red-200 bg-red-50 text-red-700", btn: "bg-red-600 hover:bg-red-700" }
    : soon
    ? { box: "border-saffron/30 bg-saffron/10 text-saffron", btn: "bg-saffron hover:brightness-95" }
    : { box: "border-green/25 bg-green/5 text-green", btn: "bg-green hover:brightness-95" };
  const dateStr = validUntil.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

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
      {(expired || soon) && (
        <Link href="/dashboard/vyawastha/add" className={`round-full px-4 py-1.5 text-xs font-bold text-white transition ${tone.btn}`}>
          {t("dashboard.renewal.renewNow")}
        </Link>
      )}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="round-lg mt-4 bg-cream/70 p-4 first:mt-0 sm:p-5">
      <h2 className="text-sm font-bold uppercase tracking-wide text-saffron">{title}</h2>
      <div className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </div>
  );
}

export default function ViewProfilePage() {
  const { user, setUser } = useMember();
  const { t } = useLanguage();

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-ink sm:text-2xl">{t("dash.nav.profile")}</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => openIdCard(user, user.userType)}
            className="round-lg border border-ink/20 px-5 py-2 text-sm font-semibold text-ink/70 transition hover:bg-ink/5"
          >
            {t("dash.profile.idCard")}
          </button>
          <Link
            href="/dashboard/edit"
            className="round-lg bg-green px-5 py-2 text-sm font-semibold text-white transition hover:brightness-110"
          >
            {t("dash.profile.edit")}
          </Link>
        </div>
      </div>

      <div className="round-xl border border-ink/10 bg-white p-5 shadow-sm sm:p-7">
        <MembershipValidity user={user} t={t} />
        <div className="round-lg mb-6 flex flex-col items-center gap-4 bg-navy p-5 text-white sm:flex-row sm:items-center">
          <ProfilePhotoUpload
            userId={user._id}
            currentUrl={user.profilePhotoUrl}
            onUploaded={(url) => setUser((u) => ({ ...u, profilePhotoUrl: url }))}
          />
          <div className="text-center sm:text-left">
            <p className="font-hi text-lg font-bold">{user.name}</p>
            <p className="text-sm text-white/60">
              {t("dashboard.memberId")} <span className="font-mono text-gold">{user.membershipId}</span>
            </p>
            <p className="mt-1 text-sm">
              <span
                className={`round-full inline-flex items-center px-2.5 py-0.5 text-xs font-bold ${
                  user.status === "active" ? "bg-green/20 text-green" : "bg-saffron/20 text-saffron"
                }`}
              >
                {user.status === "active" ? t("dashboard.statusActive") : t("dashboard.statusPending")}
              </span>
            </p>
          </div>
        </div>

        <Section title={t("dash.profile.basic")}>
          <Row label={t("dash.f.name")} value={user.name} />
          <Row label={t("dash.f.email")} value={user.email} />
          <Row label={t("dash.f.gender")} value={user.gender} />
          <Row label={t("dash.f.bloodGroup")} value={bloodGroupLabel(user.bloodGroup)} />
          <Row label={t("dash.f.dob")} value={d(user.dob)} />
          <Row label={t("dash.f.mobile")} value={user.phone} />
          <Row label={t("dash.f.father")} value={user.fatherOrHusbandName} />
          <Row label={t("dash.f.regTime")} value={d(user.joinedAt || user.createdAt)} />
          <Row label={t("dash.f.designation")} value={orLegacy(user.designation, user.profession)} />
          <Row label={t("dash.f.company")} value={user.companyName} />
          <Row label={t("dash.f.category")} value={categoryLabel(user.userType)} />
          <Row label={t("dash.f.headQuarter")} value={orLegacy(user.headQuarter, user.workplace)} />
          <Row label={t("dash.f.division")} value={user.postingDistrict?.division} />
          {user.subHeadquarter && <Row label={t("dash.f.subHq")} value={user.subHeadquarter} />}
        </Section>

        <Section title={t("dash.profile.address")}>
          <Row label={t("dash.f.address")} value={user.address} />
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

        {(user.paymentTransactionId || user.paymentAmount) && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => openDonationReceipt(user, user.paymentAmount, d(user.lastContributionAt || user.updatedAt), user.payments?.[0]?.srNo)}
              className="round-lg bg-green px-5 py-2 text-sm font-bold text-white transition hover:brightness-110"
            >
              {t("dash.profile.downloadReceipt")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
