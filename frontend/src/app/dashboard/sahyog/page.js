"use client";

import SahyogListView from "@/components/SahyogListView";
import { useLanguage } from "@/lib/LanguageContext";

export default function DashSahyogPage() {
  const { t } = useLanguage();

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-navy sm:text-2xl">{t("dash.nav.viewSahyog")}</h1>
      <SahyogListView showIntro={false} />
    </div>
  );
}
