"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

export default function PendingUserRow({ user, onUpdated }) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);

  async function updateStatus(status) {
    setLoading(true);
    try {
      await apiFetch(`/api/users/${user._id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      onUpdated?.(user._id);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <tr className="border-t border-navy/10">
      <td className="px-4 py-3 font-mono text-xs">{user.membershipId}</td>
      <td className="px-4 py-3 font-medium">{user.name}</td>
      <td className="px-4 py-3">{user.userType}</td>
      <td className="px-4 py-3">{user.postingDistrict?.name}</td>
      <td className="px-4 py-3 text-right">
        <div className="flex justify-end gap-2">
          <button disabled={loading} onClick={() => updateStatus("active")} className="rounded-md bg-green px-3 py-1.5 text-xs font-semibold text-white hover:brightness-95 disabled:opacity-50">
            {t("admin.approve")}
          </button>
          <button disabled={loading} onClick={() => updateStatus("suspended")} className="rounded-md border border-red-500 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">
            {t("admin.reject")}
          </button>
        </div>
      </td>
    </tr>
  );
}
