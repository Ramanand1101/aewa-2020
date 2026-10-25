"use client";

import { useState } from "react";
import { apiFetch, getStoredUser, setSession } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

export default function ChangePasswordPage() {
  const { t } = useLanguage();
  const [f, setF] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState("");

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg(null);
    try {
      const r = await apiFetch("/api/auth/change-password", { method: "POST", body: JSON.stringify(f) });
      // Changing the password revokes every earlier token, this one included —
      // keep this session going on the fresh token the server returns.
      if (r.token) setSession(r.token, getStoredUser());
      setMsg(r.message || t("dash.pwd.done"));
      setF({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (e2) {
      setErr(e2.message || "Failed");
    } finally {
      setBusy(false);
    }
  }

  const input = (k, label, type = "password") => (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-ink/70">{label}</span>
      <input
        type={type}
        required
        minLength={k === "currentPassword" ? undefined : 6}
        value={f[k]}
        onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value }))}
        className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
      />
    </label>
  );

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-ink sm:text-2xl">{t("dash.nav.password")}</h1>
      <form onSubmit={submit} className="round-xl max-w-md space-y-4 border border-ink/10 bg-white p-5 shadow-sm sm:p-7">
        {input("currentPassword", t("dash.pwd.current"))}
        {input("newPassword", t("dash.pwd.new"))}
        {input("confirmPassword", t("dash.pwd.confirm"))}
        {err && <p className="text-sm font-semibold text-red-600">{err}</p>}
        {msg && <p className="text-sm font-semibold text-green">{msg}</p>}
        <button type="submit" disabled={busy} className="round-lg bg-green px-6 py-2.5 text-sm font-bold text-white transition hover:brightness-110">
          {busy ? t("dash.saving") : t("dash.pwd.update")}
        </button>
      </form>
    </div>
  );
}
