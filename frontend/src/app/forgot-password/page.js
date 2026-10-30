"use client";

import { useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

export default function ForgotPasswordPage() {
  const { t } = useLanguage();
  const [identifier, setIdentifier] = useState("");
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiFetch("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ identifier: identifier.trim() }) });
      setSent(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="section flex justify-center">
      <form onSubmit={handleSubmit} className="card w-full max-w-md space-y-4">
        <img src="/img/logo-aewa.jpg" alt="AEWA" className="logo-round mx-auto h-16 w-16 rounded-full object-cover" />
        <h1 className="text-2xl font-bold text-ink">{t("forgot.title")}</h1>

        {sent ? (
          <>
            <p className="rounded-lg bg-green-50 p-3 text-sm font-semibold text-green-800">{sent}</p>
            <p className="font-hi text-sm text-ink/60">{t("forgot.checkSpam")}</p>
          </>
        ) : (
          <>
            <p className="font-hi text-sm text-ink/60">{t("forgot.subtitle")}</p>
            <div>
              <label className="label">{t("login.identifier")}</label>
              <input required className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
            </div>
            {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? t("forgot.submitting") : t("forgot.submit")}
            </button>
          </>
        )}

        <p className="text-center text-sm">
          <Link href="/login" className="font-semibold text-saffron">{t("forgot.backToLogin")}</Link>
        </p>
      </form>
    </div>
  );
}
