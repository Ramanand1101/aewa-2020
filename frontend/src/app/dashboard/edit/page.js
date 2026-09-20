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
  const [divisions, setDivisions] = useState([]);
  const [districts, setDistricts] = useState([]);
  // Not a real field to save — Division is always derived from whichever
  // district is finally picked (District.division). This is just a UI
  // filter step so the Head Quarter dropdown only lists districts in the
  // chosen division, instead of every district in the state.
  const [selectedDivision, setSelectedDivision] = useState(user.postingDistrict?.division || "");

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
      setDivisions([]);
      return;
    }
    apiFetch(`/api/locations/divisions?state=${encodeURIComponent(form.state)}`)
      .then((d) => setDivisions(d.divisions || []))
      .catch(() => setDivisions([]));
  }, [form.state]);

  useEffect(() => {
    if (!form.state || !selectedDivision) {
      setDistricts([]);
      return;
    }
    apiFetch(`/api/locations/districts?state=${encodeURIComponent(form.state)}&division=${encodeURIComponent(selectedDivision)}`)
      .then((d) => setDistricts(d.districts || []))
      .catch(() => setDistricts([]));
  }, [form.state, selectedDivision]);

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
              onChange={(v) => {
                setSelectedDivision("");
                setForm((f) => ({ ...f, state: v, postingDistrict: "" }));
              }}
              placeholder={t("register.selectPlaceholder")}
            />
          </label>

          {/* Division picked first — it's what narrows Head Quarter below to
              just the districts in that division, instead of every district
              in the state. Not saved directly: it's derived again from
              whichever district ends up picked (District.division). */}
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink/70">{t("dash.f.division")}</span>
            <CustomSelect
              options={divisions.map((dv) => ({ value: dv, label: dv }))}
              value={selectedDivision}
              onChange={(v) => {
                setSelectedDivision(v);
                setForm((f) => ({ ...f, postingDistrict: "" }));
              }}
              placeholder={t("register.selectPlaceholder")}
            />
          </label>

          {/* Picking a district here sets both the real relation
              (postingDistrict) and the plain-text headQuarter copy the ID
              card reads. Only lists districts in the division picked above.
              Wrapped with Sub-Headquarter in its own row (col-span-2) so the
              two always sit side by side, whatever else is above them. */}
          <div className={user.userType === "D" ? "grid gap-4 sm:col-span-2 sm:grid-cols-2" : ""}>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink/70">{t("dash.f.headQuarter")}</span>
              <CustomSelect
                options={districts.map((d) => ({ value: d._id, label: d.name }))}
                value={form.postingDistrict}
                onChange={(v) => {
                  const picked = districts.find((d) => d._id === v);
                  setForm((f) => ({ ...f, postingDistrict: v, headQuarter: picked?.name || f.headQuarter }));
                }}
                placeholder={t("register.selectPlaceholder")}
              />
            </label>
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
          </div>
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
