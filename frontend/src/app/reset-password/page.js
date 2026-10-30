"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, clearSession } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

export default function ResetPasswordPage() {
  const { t } = useLanguage();
  // Read from the address bar after mount (useSearchParams would need a
  // Suspense boundary for the static build). undefined = not read yet.
  const [token, setToken] = useState(undefined);
  const [form, setForm] = useState({ newPassword: "", confirmPassword: "" });
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") || "");
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (form.newPassword !== form.confirmPassword) return setError(t("reset.mismatch"));
    setLoading(true);
    try {
      const data = await apiFetch("/api/auth/reset-password", { method: "POST", body: JSON.stringify({ token, ...form }) });
      // Any session on this device belonged to the old password.
      clearSession();
      setDone(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const passwordInput = (key, labelKey) => (
    <div>
      <label className="label">{t(labelKey)}</label>
      <input
        required
        minLength={6}
        type={showPassword ? "text" : "password"}
        autoComplete="new-password"
        className="input"
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    </div>
  );

  return (
    <div className="section flex justify-center">
      <form onSubmit={handleSubmit} className="card w-full max-w-md space-y-4">
        <img src="/img/logo-aewa.jpg" alt="AEWA" className="logo-round mx-auto h-16 w-16 rounded-full object-cover" />
        <h1 className="text-2xl font-bold text-ink">{t("reset.title")}</h1>

        {done ? (
          <>
            <p className="rounded-lg bg-green-50 p-3 text-sm font-semibold text-green-800">{done}</p>
            <Link href="/login" className="btn-primary block w-full text-center">{t("reset.goToLogin")}</Link>
          </>
        ) : token === "" ? (
          <>
            <p className="text-sm font-semibold text-red-600">{t("reset.noToken")}</p>
            <Link href="/forgot-password" className="btn-primary block w-full text-center">{t("reset.requestNew")}</Link>
          </>
        ) : (
          <>
            {passwordInput("newPassword", "reset.newPassword")}
            {passwordInput("confirmPassword", "reset.confirmPassword")}
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="text-xs font-semibold text-ink/50 hover:text-ink"
            >
              {showPassword ? t("login.hidePassword") : t("login.showPassword")}
            </button>
            {error && (
              <p className="text-sm font-semibold text-red-600">
                {error}{" "}
                <Link href="/forgot-password" className="text-saffron underline">{t("reset.requestNew")}</Link>
              </p>
            )}
            <button type="submit" className="btn-primary w-full" disabled={loading || token === undefined}>
              {loading ? t("reset.submitting") : t("reset.submit")}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
