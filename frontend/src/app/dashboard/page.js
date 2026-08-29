"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, getToken } from "@/lib/api";
import ProfilePhotoUpload from "@/components/ProfilePhotoUpload";
import LogoutButton from "@/components/LogoutButton";
import { useLanguage } from "@/lib/LanguageContext";

export default function DashboardPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) {
      router.push("/login");
      return;
    }
    apiFetch("/api/auth/me")
      .then((data) => {
        if (!data.user) {
          router.push("/login");
        } else {
          setUser(data.user);
        }
      })
      .catch(() => router.push("/login"))
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) return <div className="section">{t("dashboard.loading")}</div>;
  if (!user) return null;

  return (
    <div className="section">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">{t("dashboard.title")}</h1>
        <div className="flex items-center gap-2 sm:gap-3">
          {["district_team", "state_team", "super_admin"].includes(user.role) && (
            <a href="/admin" className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110">
              Admin Panel
            </a>
          )}
          <LogoutButton />
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-1">
          <ProfilePhotoUpload userId={user._id} currentUrl={user.profilePhotoUrl} />
          <div className="mt-6 space-y-1 text-sm">
            <p className="font-hi font-bold text-navy">{user.name}</p>
            <p className="text-navy/60">{t("dashboard.memberId")} <span className="font-mono">{user.membershipId}</span></p>
            <p className="text-navy/60">{t("dashboard.userType")} {user.userType}</p>
            <p className="text-navy/60">{t("dashboard.district")} {user.postingDistrict?.name}</p>
            <p className="text-navy/60">
              {t("dashboard.status")}{" "}
              <span className={user.status === "active" ? "font-semibold text-green" : "font-semibold text-saffron"}>
                {user.status === "active" ? t("dashboard.statusActive") : t("dashboard.statusPending")}
              </span>
            </p>
          </div>
        </div>

        <div className="card lg:col-span-2">
          <h2 className="font-hi font-bold text-navy">{t("dashboard.membershipDetails")}</h2>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 text-sm">
            <div><dt className="text-navy/50">{t("dashboard.email")}</dt><dd className="font-medium">{user.email}</dd></div>
            <div><dt className="text-navy/50">{t("dashboard.mobile")}</dt><dd className="font-medium">{user.phone}</dd></div>
            <div><dt className="text-navy/50">{t("dashboard.joinDate")}</dt><dd className="font-medium">{new Date(user.joinedAt).toLocaleDateString("en-IN")}</dd></div>
            <div><dt className="text-navy/50">{t("dashboard.lastPayment")}</dt><dd className="font-medium">{user.lastContributionAt ? new Date(user.lastContributionAt).toLocaleDateString("en-IN") : t("dashboard.notYet")}</dd></div>
          </dl>

          <div className="mt-6 rounded-lg bg-saffron/10 p-4 text-sm text-navy/70">
            {t("dashboard.statusNoteActive")} <strong>{user.status === "active" ? t("dashboard.statusActive") : t("dashboard.statusPending")}</strong> {t("dashboard.statusNoteSuffix")}
            {user.status !== "active" && t("dashboard.statusNotePending")}
          </div>
        </div>
      </div>
    </div>
  );
}
