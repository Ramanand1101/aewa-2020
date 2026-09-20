"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { useMember } from "../layout";
import { useLanguage } from "@/lib/LanguageContext";
import CustomSelect from "@/components/CustomSelect";
import { BLOOD_GROUPS } from "@/lib/bloodGroup";

const FIELDS = [
  ["name", "dash.f.name"],
  ["fatherOrHusbandName", "dash.f.father"],
  ["email", "dash.f.email"],
  ["phone", "dash.f.mobile"],
  ["designation", "dash.f.designation"],
  ["companyName", "dash.f.company"],
  // headQuarter/subHeadquarter are handled separately below — Sub-Headquarter
  // only exists for Category D, and Head Quarter goes with it there instead
  // of in this generic always-shown list.
  ["address", "dash.f.address"],
  ["pincode", "dash.f.pin"],
  ["nomineeName", "dash.f.nomineeName"],
  ["nomineeRelation", "dash.f.nomineeRelation"],
  ["nomineeMobile", "dash.f.nomineeMobile"]
];

// Category (userType) is fixed at registration — a member can't change it
// themselves (the backend silently drops it on a self-edit PATCH), so it's
// shown read-only here rather than as an editable field.
// Category is just its letter (A/B/C/D) — no descriptive sub-label, which
// only confused members about what each one meant.
const categoryLabel = (t) => (t ? `Category ${t}` : "—");

// ISO datetime string -> yyyy-mm-dd for a native <input type="date">.
const toDateInput = (v) => (v ? new Date(v).toISOString().slice(0, 10) : "");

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
    headQuarter: orLegacy(user.headQuarter, user.workplace) || "",
    subHeadquarter: user.subHeadquarter || "",
    gender: user.gender || "",
    bloodGroup: user.bloodGroup || "",
    dob: toDateInput(user.dob),
    state: user.state || "",
    postingDistrict: user.postingDistrict?._id || user.postingDistrict?.id || ""
  };
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);

  const GENDERS = [
    { value: "Male", label: t("register.genderMale") },
    { value: "Female", label: t("register.genderFemale") }
  ];

  useEffect(() => {
    apiFetch("/api/locations/states")
      .then((d) => setStates(d.states || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!form.state) {
      setDistricts([]);
      return;
    }
    apiFetch(`/api/locations/districts?state=${encodeURIComponent(form.state)}`)
      .then((d) => setDistricts(d.districts || []))
      .catch(() => setDistricts([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.state]);

  function set(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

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
      <h1 className="mb-4 text-xl font-bold text-ink sm:text-2xl">{t("dash.profile.edit")}</h1>
      <form onSubmit={save} className="round-xl border border-ink/10 bg-white p-5 shadow-sm sm:p-7">
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map(([k, label]) => (
            <Fragment key={k}>
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-ink/70">{t(label)}</span>
                <input
                  value={form[k]}
                  onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
                  className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
                />
              </label>
              {k === "companyName" && (
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-ink/70">{t("dash.f.category")}</span>
                  <input
                    disabled
                    value={categoryLabel(user.userType)}
                    className="w-full cursor-not-allowed rounded-lg border border-ink/10 bg-ink/5 px-3 py-2 text-ink/60"
                  />
                </label>
              )}
            </Fragment>
          ))}

          {/* Head Quarter isn't shown anymore — it's the same district as
              Posting District below, just kept as a plain-text copy under the
              hood (auto-synced there) because the ID card/receipts still read
              it directly. Showing both fields here just duplicated the same
              value on screen. */}
          {user.userType === "D" && (
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink/70">{t("dash.f.subHq")}</span>
              <input
                value={form.subHeadquarter}
                onChange={(e) => setForm((f) => ({ ...f, subHeadquarter: e.target.value }))}
                className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
              />
            </label>
          )}

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink/70">{t("dash.f.gender")}</span>
            <CustomSelect options={GENDERS} value={form.gender} onChange={(v) => set("gender", v)} placeholder={t("register.selectPlaceholder")} />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink/70">{t("dash.f.bloodGroup")}</span>
            <CustomSelect options={BLOOD_GROUPS} value={form.bloodGroup} onChange={(v) => set("bloodGroup", v)} placeholder={t("register.selectPlaceholder")} />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink/70">{t("dash.f.dob")}</span>
            <input
              type="date"
              value={form.dob}
              onChange={(e) => set("dob", e.target.value)}
              className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink/70">{t("dash.f.state")}</span>
            <CustomSelect
              options={states.map((s) => ({ value: s, label: s }))}
              value={form.state}
              onChange={(v) => setForm((f) => ({ ...f, state: v, postingDistrict: "" }))}
              placeholder={t("register.selectPlaceholder")}
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink/70">{t("dash.f.postingDistrict")}</span>
            <CustomSelect
              options={districts.map((d) => ({ value: d._id, label: d.name }))}
              value={form.postingDistrict}
              onChange={(v) => {
                // headQuarter (hidden from this form) stays a plain-text copy
                // of whichever district is picked here — see note above.
                const picked = districts.find((d) => d._id === v);
                setForm((f) => ({ ...f, postingDistrict: v, headQuarter: picked?.name || f.headQuarter }));
              }}
              placeholder={t("register.selectPlaceholder")}
            />
          </label>

          {/* Read-only — the division a district belongs to, not something a
              member picks; it just follows whichever district is selected above. */}
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink/70">{t("dash.f.division")}</span>
            <input
              disabled
              value={districts.find((d) => d._id === form.postingDistrict)?.division || "—"}
              className="w-full cursor-not-allowed rounded-lg border border-ink/10 bg-ink/5 px-3 py-2 text-ink/60"
            />
          </label>
        </div>
        {err && <p className="mt-4 text-sm font-semibold text-red-600">{err}</p>}
        <div className="mt-6 flex gap-3">
          <button type="submit" disabled={saving} className="round-lg bg-green px-6 py-2.5 text-sm font-bold text-white transition hover:brightness-110">
            {saving ? t("dash.saving") : t("dash.save")}
          </button>
          <button type="button" onClick={() => router.push("/dashboard")} className="round-lg border border-ink/20 px-6 py-2.5 text-sm font-semibold text-ink/70">
            {t("dash.cancel")}
          </button>
        </div>
      </form>
    </div>
  );
}
