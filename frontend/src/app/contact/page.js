"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import CustomSelect from "@/components/CustomSelect";

export default function ContactPage() {
  const { t } = useLanguage();
  const [form, setForm] = useState({ name: "", email: "", phone: "", state: "", district: "", message: "" });
  const [status, setStatus] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [states, setStates] = useState([]);
  const [divisions, setDivisions] = useState([]);

  useEffect(() => {
    apiFetch("/api/locations/states")
      .then((d) => setStates(d.states || []))
      .catch(() => setStates([]));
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

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus("loading");
    try {
      await apiFetch("/api/contact", { method: "POST", body: JSON.stringify(form) });
      setStatus("success");
      setForm({ name: "", email: "", phone: "", state: "", district: "", message: "" });
    } catch (err) {
      setErrorMsg(err.message);
      setStatus("error");
    }
  }

  return (
    <div className="section grid gap-10 lg:grid-cols-2">
      <div>
        <h1 className="text-3xl font-bold text-ink">{t("contact.title")}</h1>
        <p className="font-hi mt-4 text-ink/70">{t("contact.intro")}</p>
        <div className="mt-6 space-y-3 text-sm text-ink/70">
          <p className="font-hi text-lg font-bold text-ink">{t("contact.emailHeading")}</p>
          <p>{t("contact.email")}</p>
          <p className="font-hi">{t("contact.districtNote")}</p>
        </div>
      </div>

      <div>
        <h2 className="font-hi mb-4 text-xl font-bold text-ink">{t("contact.formHeading")}</h2>
        <form onSubmit={handleSubmit} className="card space-y-4">
          <div>
            <label className="label">{t("contact.name")}</label>
            <input required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label">{t("contact.mobile")}</label>
            <input
              required
              inputMode="numeric"
              pattern="\d{10}"
              maxLength={10}
              className="input"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
            />
          </div>
          <div>
            <label className="label">{t("contact.emailOptional")}</label>
            <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="label">{t("contact.state")}</label>
            <CustomSelect
              options={states.map((s) => ({ value: s, label: s }))}
              value={form.state}
              onChange={(v) => setForm({ ...form, state: v, district: "" })}
              placeholder={t("register.selectPlaceholder")}
            />
          </div>
          <div>
            <label className="label">{t("contact.district")}</label>
            <CustomSelect
              options={divisions.map((d) => ({ value: d, label: d }))}
              value={form.district}
              onChange={(v) => setForm({ ...form, district: v })}
              placeholder={t("register.selectPlaceholder")}
            />
          </div>
          <div>
            <label className="label">{t("contact.message")}</label>
            <textarea required rows={4} className="input" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={status === "loading"}>
            {status === "loading" ? t("contact.sending") : t("contact.send")}
          </button>
          {status === "success" && <p className="text-sm font-semibold text-green">{t("contact.success")}</p>}
          {status === "error" && <p className="text-sm font-semibold text-red-600">{errorMsg}</p>}
        </form>
      </div>
    </div>
  );
}
