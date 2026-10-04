"use client";

import { useEffect, useState } from "react";
import { apiFetch, assetUrl } from "@/lib/api";
import { PageHeading, btn, fmtINR } from "@/components/admin/ui";
import LeafLoader from "@/components/LeafLoader";

const CATS = [
  { k: "A", label: "Category A — ₹2099 (RSM, RM, DRM, ARM, BM, ZM, ZSM, AGM, GM, VP, CO, State Head, PD Incharge, Zone Incharge, etc)" },
  { k: "B", label: "Category B — ₹1599 (ASM, AM, AASM, TM, TSM, TBL, TL, BE, BMD, etc)" },
  { k: "C", label: "Category C — ₹1299 (ST, SR, SO, SSO, TE, TSR, SE, SSE, DO, MO, MDO-Confirm Emp, Accountant, etc)" },
  { k: "D", label: "Category D — ₹899 (FA, FDA, FO, MDR, SCO, CDO, SDA, NFA, MDO-Non Confirm Emp, etc)" }
];

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

export default function AdminPaymentsPage() {
  const [cfg, setCfg] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [qrBusy, setQrBusy] = useState(false);

  useEffect(() => {
    apiFetch("/api/payment-config")
      .then((d) => setCfg(d.config))
      .catch(() => setCfg(null));
  }, []);

  if (!cfg) return <LeafLoader label="Loading payment settings…" />;

  const setFee = (k, v) => setCfg({ ...cfg, joiningFees: { ...cfg.joiningFees, [k]: v } });
  const setVyawasthaFee = (k, v) => setCfg({ ...cfg, vyawasthaFees: { ...cfg.vyawasthaFees, [k]: v } });
  const setField = (k, v) => setCfg({ ...cfg, [k]: v });

  async function save() {
    setSaving(true);
    setMsg("");
    try {
      const d = await apiFetch("/api/payment-config", {
        method: "PUT",
        body: JSON.stringify({
          joiningFees: cfg.joiningFees,
          vyawasthaFees: cfg.vyawasthaFees,
          upiId: cfg.upiId,
          upiPayeeName: cfg.upiPayeeName,
          accountHolder: cfg.accountHolder,
          accountNumber: cfg.accountNumber,
          ifsc: cfg.ifsc,
          branch: cfg.branch,
          bank: cfg.bank,
          note: cfg.note
        })
      });
      setCfg(d.config);
      setMsg("Saved.");
    } catch (e) {
      setMsg(e.message || "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function uploadQr(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setQrBusy(true);
    setMsg("");
    try {
      const fileDataUrl = await fileToDataUrl(file);
      const d = await apiFetch("/api/payment-config/qr", {
        method: "POST",
        body: JSON.stringify({ fileDataUrl })
      });
      setCfg(d.config);
      setMsg("QR updated.");
    } catch (err) {
      setMsg(err.message || "QR upload failed");
    } finally {
      setQrBusy(false);
      e.target.value = "";
    }
  }

  const field = (k, label, props = {}) => (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-ink/70">{label}</span>
      <input
        type={props.type || "text"}
        value={cfg[k] ?? ""}
        onChange={(e) => setField(k, e.target.value)}
        className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
      />
    </label>
  );

  return (
    <div>
      <PageHeading
        title="Payments"
        subtitle="Set the joining fee for each category, bank details and the payment QR shown on the registration page."
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Fees */}
        <div className="border border-ink/10 bg-white p-5 shadow-sm">
          <h2 className="font-bold text-ink">Joining fee by category</h2>
          <div className="mt-4 space-y-3">
            {CATS.map((c) => (
              <label key={c.k} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink/75">{c.label}</span>
                <span className="flex items-center gap-1">
                  <span className="text-ink/50">₹</span>
                  <input
                    type="number"
                    min="0"
                    value={cfg.joiningFees?.[c.k] ?? 0}
                    onChange={(e) => setFee(c.k, e.target.value)}
                    className="w-28 rounded-lg border border-ink/20 px-2 py-1.5 text-right focus:border-saffron focus:outline-none"
                  />
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* Vyawastha fee */}
        <div className="border border-ink/10 bg-white p-5 shadow-sm">
          <h2 className="font-bold text-ink">Vyawastha Shulk (renewal) fee by category</h2>
          <div className="mt-4 space-y-3">
            {CATS.map((c) => (
              <label key={c.k} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink/75">{c.label}</span>
                <span className="flex items-center gap-1">
                  <span className="text-ink/50">₹</span>
                  <input
                    type="number"
                    min="0"
                    value={cfg.vyawasthaFees?.[c.k] ?? 0}
                    onChange={(e) => setVyawasthaFee(c.k, e.target.value)}
                    className="w-28 rounded-lg border border-ink/20 px-2 py-1.5 text-right focus:border-saffron focus:outline-none"
                  />
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* QR */}
        <div className="border border-ink/10 bg-white p-5 shadow-sm">
          <h2 className="font-bold text-ink">Payment QR / Scanner</h2>
          <div className="mt-4 flex items-start gap-4">
            <div className="flex h-40 w-40 shrink-0 items-center justify-center border border-dashed border-ink/25 bg-navy/5 text-xs text-ink/40">
              {cfg.qrImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={assetUrl(cfg.qrImageUrl)} alt="Payment QR" className="h-full w-full object-contain" />
              ) : (
                "No QR uploaded"
              )}
            </div>
            <div className="text-sm">
              <label className={btn("primary") + " cursor-pointer"}>
                {qrBusy ? "Uploading…" : cfg.qrImageUrl ? "Replace QR" : "Upload QR"}
                <input type="file" accept="image/*" className="hidden" onChange={uploadQr} disabled={qrBusy} />
              </label>
              <p className="mt-2 text-xs text-ink/50">
                This image is shown to applicants during registration, along with the fee for the category they pick.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* UPI — dynamic amount QR */}
      <div className="mt-6 border border-green/40 bg-green/5 p-5 shadow-sm">
        <h2 className="font-bold text-ink">UPI (amount auto-fills on scan)</h2>
        <p className="mt-1 text-xs text-ink/60">
          Enter a UPI ID here and the site generates a QR per category whose amount is pre-filled in the payer&apos;s
          UPI app. Leave blank to just show the uploaded QR image (no amount).
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {field("upiId", "UPI ID (e.g. name@okhdfcbank)")}
          {field("upiPayeeName", "Payee name (shown in UPI app)")}
        </div>
      </div>

      {/* Bank details */}
      <div className="mt-6 border border-ink/10 bg-white p-5 shadow-sm">
        <h2 className="font-bold text-ink">Bank details</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {field("accountHolder", "Account holder name")}
          {field("accountNumber", "Account number")}
          {field("ifsc", "IFSC code")}
          {field("branch", "Branch")}
          {field("bank", "Bank")}
        </div>
        <label className="mt-4 block text-sm">
          <span className="mb-1 block font-medium text-ink/70">Note (shown to applicants)</span>
          <textarea
            rows={3}
            value={cfg.note ?? ""}
            onChange={(e) => setField("note", e.target.value)}
            className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>
      </div>

      <div className="mt-6 flex items-center gap-4">
        <button onClick={save} disabled={saving} className={btn("success")}>
          {saving ? "Saving…" : "Save settings"}
        </button>
        {msg && <span className="text-sm font-semibold text-ink/70">{msg}</span>}
      </div>
    </div>
  );
}
