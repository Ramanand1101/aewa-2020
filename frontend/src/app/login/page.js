"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch, setSession } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

export default function LoginPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiFetch("/api/auth/login", { method: "POST", body: JSON.stringify(form) });
      setSession(data.token, data.user);
      const isTeam = ["district_team", "division_team", "state_team", "super_admin"].includes(data.user?.role);
      router.push(isTeam ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err.message || t("login.defaultError"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="section flex justify-center">
      <form onSubmit={handleSubmit} className="card w-full max-w-md space-y-4">
        <img src="/img/logo-aewa.jpg" alt="AEWA" className="logo-round mx-auto h-16 w-16 rounded-full object-cover" />
        <h1 className="text-2xl font-bold text-ink">{t("login.title")}</h1>
        <p className="font-hi text-sm text-ink/60">{t("login.subtitle")}</p>

        <div>
          <label className="label">{t("login.identifier")}</label>
          <input required className="input" value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} />
        </div>
        <div>
          <label className="label">{t("login.password")}</label>
          <div className="relative">
            <input
              required
              type={showPassword ? "text" : "password"}
              className="input pr-12"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-ink/50 hover:text-ink"
              tabIndex={-1}
            >
              {showPassword ? t("login.hidePassword") : t("login.showPassword")}
            </button>
          </div>
          <div className="mt-1 text-right">
            <Link href="/forgot-password" className="text-sm font-semibold text-saffron">{t("login.forgotLink")}</Link>
          </div>
        </div>

        {error && <p className="text-sm font-semibold text-red-600">{error}</p>}

        <button type="submit" className="btn-primary w-full" disabled={loading}>
          {loading ? t("login.submitting") : t("login.submit")}
        </button>

        <p className="text-center text-sm text-ink/60">
          {t("login.noAccount")}{" "}
          <Link href="/register" className="font-semibold text-saffron">{t("login.registerLink")}</Link>
        </p>
      </form>
    </div>
  );
}
