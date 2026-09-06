"use client";

import { useEffect, useState, useCallback } from "react";
import { apiFetch } from "@/lib/api";
import { openKanyadanReceipt } from "@/lib/receipt";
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
        <form onSubmit={submit} className="round-xl max-w-lg space-y-4 border border-navy/10 bg-white p-5 shadow-sm sm:p-7">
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
          <div className="grid gap-5 sm:grid-cols-2">
            {entries.map((k, i) => (
              <div key={k._id} className="round-xl border border-navy/10 bg-white p-5 shadow-sm">
                <span className="round-full inline-block bg-saffron/15 px-2.5 py-0.5 text-xs font-bold text-saffron">#{i + 1}</span>
                <p className="font-hi mt-2 text-base font-bold text-navy">
                  {k.daughterName} <span className="text-navy/40">· {user.membershipId}</span>
                </p>
                <p className="mt-1.5 text-sm">
                  <span className="text-navy/55">{t("dash.f.district")}: </span>
                  <span className="font-semibold text-navy">{k.district || "—"}</span>
                </p>
                <p className="mt-1.5 text-sm">
                  <span className="text-navy/55">{t("dash.kanyadan.marriageDate")}: </span>
                  <span className="font-semibold text-navy">{d(k.marriageDate)}</span>
                </p>
                {k.amountSanctioned > 0 && (
                  <p className="mt-1.5 text-sm">
                    <span className="text-navy/55">{t("dash.sahyog.amount")}: </span>
                    <span className="font-bold text-green">₹{Number(k.amountSanctioned).toLocaleString("en-IN")}</span>
                  </p>
                )}
                <span className="round-full mt-2 inline-block bg-navy/10 px-2.5 py-0.5 text-xs font-bold capitalize text-navy/60">
                  {k.status}
                </span>
                <div className="mt-3">
                  <button
                    onClick={() => openKanyadanReceipt(user, k)}
                    className="round-lg bg-green px-4 py-2 text-xs font-bold text-white transition hover:brightness-110"
                  >
                    {t("dash.sahyog.downloadReceipt")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
