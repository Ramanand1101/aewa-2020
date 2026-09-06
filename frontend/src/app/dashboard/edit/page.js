"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { useMember } from "../layout";
import { useLanguage } from "@/lib/LanguageContext";

const FIELDS = [
  ["name", "dash.f.name"],
  ["fatherOrHusbandName", "dash.f.father"],
  ["email", "dash.f.email"],
  ["phone", "dash.f.mobile"],
  ["designation", "dash.f.designation"],
  ["companyName", "dash.f.company"],
  ["headQuarter", "dash.f.headQuarter"],
  ["subHeadquarter", "dash.f.subHq"],
  ["address", "dash.f.address"],
  ["pincode", "dash.f.pin"],
  ["nomineeName", "dash.f.nomineeName"],
  ["nomineeRelation", "dash.f.nomineeRelation"],
  ["nomineeMobile", "dash.f.nomineeMobile"]
];

export default function EditProfilePage() {
  const router = useRouter();
  const { user, setUser } = useMember();
  const { t } = useLanguage();
  // Accounts migrated from before Designation/Head Quarter existed have a
  // literal "—" placeholder there — start the edit form from the old
  // Profession/Workplace values instead of a dash to type over.
  const orLegacy = (v, legacy) => (v && v !== "—" ? v : legacy);
  const initial = {
    ...Object.fromEntries(FIELDS.map(([k]) => [k, user[k] || ""])),
    designation: orLegacy(user.designation, user.profession) || "",
    headQuarter: orLegacy(user.headQuarter, user.workplace) || ""
  };
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setErr("");
    try {
      await apiFetch(`/api/users/${user._id}`, { method: "PATCH", body: JSON.stringify(form) });
      const me = await apiFetch("/api/auth/me");
      setUser(me.user);
      router.push("/dashboard");
    } catch (e2) {
      setErr(e2.message || "Save failed");
      setSaving(false);
    }
  }

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-navy sm:text-2xl">{t("dash.profile.edit")}</h1>
      <form onSubmit={save} className="round-xl border border-navy/10 bg-white p-5 shadow-sm sm:p-7">
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map(([k, label]) => (
            <label key={k} className="block text-sm">
              <span className="mb-1 block font-medium text-navy/70">{t(label)}</span>
              <input
                value={form[k]}
                onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
                className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none"
              />
            </label>
          ))}
        </div>
        {err && <p className="mt-4 text-sm font-semibold text-red-600">{err}</p>}
        <div className="mt-6 flex gap-3">
          <button type="submit" disabled={saving} className="round-lg bg-green px-6 py-2.5 text-sm font-bold text-white transition hover:brightness-110">
            {saving ? t("dash.saving") : t("dash.save")}
          </button>
          <button type="button" onClick={() => router.push("/dashboard")} className="round-lg border border-navy/20 px-6 py-2.5 text-sm font-semibold text-navy/70">
            {t("dash.cancel")}
          </button>
        </div>
      </form>
    </div>
  );
}
