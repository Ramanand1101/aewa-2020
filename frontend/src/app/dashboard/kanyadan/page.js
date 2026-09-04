"use client";

import { useEffect, useState, useCallback } from "react";
import { apiFetch } from "@/lib/api";
import { useMember } from "../layout";
import { useLanguage } from "@/lib/LanguageContext";

const d = (v) => (v ? new Date(v).toLocaleDateString("en-GB").replace(/\//g, "-") : "—");

export default function DashKanyadanPage() {
  const { user } = useMember();
  const { t } = useLanguage();
  const [entries, setEntries] = useState([]);
  const [form, setForm] = useState({ daughterName: "", district: user.postingDistrict?.name || "", marriageDate: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState("");

  const load = useCallback(() => {
    apiFetch(`/api/kanyadan?membershipId=${encodeURIComponent(user.membershipId || "")}`)
      .then((d2) => setEntries(d2.entries || []))
      .catch(() => setEntries([]));
  }, [user.membershipId]);
  useEffect(load, [load]);

  async function submit(e) {
    e.preventDefault();
    if (!form.daughterName.trim()) {
      setErr(t("dash.kanyadan.needName"));
      return;
    }
    setBusy(true);
    setErr("");
    setMsg(null);
    try {
      await apiFetch("/api/kanyadan", {
        method: "POST",
        body: JSON.stringify({
          applicantName: user.name,
          membershipId: user.membershipId,
          daughterName: form.daughterName.trim(),
          district: form.district || user.postingDistrict?.name || "",
          marriageDate: form.marriageDate || undefined
        })
      });
      setMsg(t("dash.kanyadan.done"));
      setForm({ daughterName: "", district: user.postingDistrict?.name || "", marriageDate: "" });
      load();
    } catch (e2) {
      setErr(e2.message || "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="mb-4 text-xl font-bold text-navy sm:text-2xl">{t("dash.nav.kanyadan")}</h1>
        <form onSubmit={submit} className="round-lg max-w-lg space-y-4 border border-navy/10 bg-white p-5 sm:p-7">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-navy/70">{t("dash.kanyadan.daughter")}</span>
            <input value={form.daughterName} onChange={(e) => setForm((f) => ({ ...f, daughterName: e.target.value }))} className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-navy/70">{t("dash.f.district")}</span>
            <input value={form.district} onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))} className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-navy/70">{t("dash.kanyadan.marriageDate")}</span>
            <input type="date" value={form.marriageDate} onChange={(e) => setForm((f) => ({ ...f, marriageDate: e.target.value }))} className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none" />
          </label>
          {err && <p className="text-sm font-semibold text-red-600">{err}</p>}
          {msg && <p className="text-sm font-semibold text-green">{msg}</p>}
          <button type="submit" disabled={busy} className="round-lg bg-green px-6 py-2.5 text-sm font-bold text-white transition hover:brightness-110">
            {busy ? t("dash.saving") : t("dash.kanyadan.submit")}
          </button>
        </form>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-bold text-navy">{t("dash.kanyadan.mine")}</h2>
        {entries.length === 0 ? (
          <p className="text-sm text-navy/50">{t("dash.kanyadan.none")}</p>
        ) : (
          <div className="round-lg divide-y divide-navy/10 border border-navy/10 bg-white">
            {entries.map((k) => (
              <div key={k._id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                <div>
                  <p className="font-hi font-semibold text-navy">{k.daughterName}</p>
                  <p className="text-navy/55">{k.district} · {d(k.marriageDate)}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold capitalize text-saffron">{k.status}</p>
                  {k.amountSanctioned > 0 && <p className="text-navy/60">₹{Number(k.amountSanctioned).toLocaleString("en-IN")}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
