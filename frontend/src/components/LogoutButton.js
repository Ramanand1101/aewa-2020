"use client";

import { useRouter } from "next/navigation";
import { clearSession } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

export default function LogoutButton() {
  const router = useRouter();
  const { t } = useLanguage();

  function handleLogout() {
    clearSession();
    router.push("/login");
    router.refresh();
  }

  return (
    <button onClick={handleLogout} className="rounded-lg border-2 border-navy px-4 py-2 text-sm font-semibold text-navy hover:bg-navy hover:text-white">
      {t("logout.button")}
    </button>
  );
}
