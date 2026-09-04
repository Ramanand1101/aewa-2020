"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch, assetUrl } from "@/lib/api";
import { useMember } from "../../layout";
import { useLanguage } from "@/lib/LanguageContext";

const today = () => new Date().toISOString().slice(0, 10);

function toDataUrl(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

export default function AddVyawasthaPage() {
  const { t } = useLanguage();
  const { user, setUser } = useMember();
  const router = useRouter();
  const [cfg, setCfg] = useState(null);

  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today());
  const [txn, setTxn] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    apiFetch("/api/payment-config")
      .then((d) => {
        setCfg(d.config);
        if (d.config?.vyawasthaFee) setAmount(String(d.config.vyawasthaFee));
      })
      .catch(() => {});
  }, []);

  function pick(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function submit(e) {
    e.preventDefault();
    if (!file || !amount || !date || !txn.trim()) {
      setErr(t("dash.vyawastha.needAll"));
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const up = await apiFetch("/api/upload", {
        method: "POST",
        body: JSON.stringify({ fileDataUrl: await toDataUrl(file), folder: "donations" })
      });
      await apiFetch(`/api/users/${user._id}`, {
        method: "PATCH",
        body: JSON.stringify({
          paymentScreenshotUrl: up.url,
          paymentTransactionId: txn.trim(),
          paymentAmount: Number(amount),
          lastContributionAt: new Date(date).toISOString()
        })
      });
      const me = await apiFetch("/api/auth/me");
      setUser(me.user);
      router.push("/dashboard/vyawastha");
    } catch (e2) {
      setErr(e2.message || "Upload failed");
      setBusy(false);
    }
  }

  const bank = cfg
    ? [
        [t("vyawastha.accountHolder"), cfg.accountHolder || cfg.upiPayeeName],
        [t("vyawastha.accountNumber"), cfg.accountNumber],
        [t("vyawastha.ifsc"), cfg.ifsc],
        [t("vyawastha.branch"), cfg.branch],
        [t("vyawastha.bank"), cfg.bank],
        ["UPI", cfg.upiId]
      ].filter(([, v]) => v)
    : [];

  const inputCls =
    "w-full rounded-lg border border-navy/20 px-3 py-2 text-navy focus:border-saffron focus:outline-none focus:ring-1 focus:ring-saffron";

  return (
    <div>
      <Link href="/dashboard/vyawastha" className="text-sm font-semibold text-navy/50 hover:text-navy">
        {t("dash.vyawastha.backToList")}
      </Link>
      <h1 className="mb-4 mt-2 text-xl font-bold text-navy sm:text-2xl">{t("dash.vyawastha.formTitle")}</h1>

      <div className="round-lg border border-navy/10 bg-white p-5 sm:p-7">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
          <dl className="space-y-3 text-sm">
            {cfg?.vyawasthaFee ? (
              <div>
                <dt className="font-semibold text-navy/55">{t("dash.vyawastha.enterAmount")}</dt>
                <dd className="text-2xl font-extrabold text-saffron">₹{Number(cfg.vyawasthaFee).toLocaleString("en-IN")}</dd>
              </div>
            ) : null}
            {bank.map(([k, v]) => (
              <div key={k} className="flex flex-wrap gap-x-2">
                <dt className="font-semibold text-navy/55">{k}:</dt>
                <dd className="break-anywhere font-bold text-navy">{v}</dd>
              </div>
            ))}
          </dl>

          {cfg?.qrImageUrl && (
            <div className="text-center">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-navy/50">{t("dash.vyawastha.scanPay")}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetUrl(cfg.qrImageUrl)}
                alt="Payment QR"
                className="mx-auto h-52 w-52 border border-navy/10 bg-white object-contain p-2"
              />
            </div>
          )}
        </div>

        <form onSubmit={submit} className="mt-6 space-y-4 border-t border-navy/10 pt-6">
          <label className="block text-sm">
            <span className="mb-1 block font-semibold text-navy/70">{t("dash.vyawastha.uploadReceipt")} *</span>
            <input type="file" accept="image/*" onChange={pick} className="block w-full text-sm" />
          </label>
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="max-h-48 rounded-lg border border-navy/10" />
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-sm">
              <span className="mb-1 block font-semibold text-navy/70">{t("dash.vyawastha.enterAmount")} *</span>
              <input
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
                className={inputCls}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-semibold text-navy/70">{t("dash.vyawastha.date")} *</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-semibold text-navy/70">{t("dash.f.txnId")} *</span>
              <input value={txn} onChange={(e) => setTxn(e.target.value)} className={inputCls} />
            </label>
          </div>

          {err && <p className="text-sm font-semibold text-red-600">{err}</p>}

          <button
            type="submit"
            disabled={busy}
            className="round-lg w-full bg-green px-6 py-3 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-60"
          >
            {busy ? t("dash.saving") : t("dash.vyawastha.send")}
          </button>
        </form>
      </div>
    </div>
  );
}
