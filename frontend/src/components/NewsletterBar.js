"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

export default function NewsletterBar() {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus("loading");
    try {
      await apiFetch("/api/newsletter", { method: "POST", body: JSON.stringify({ name, email }) });
      setStatus("success");
      setName("");
      setEmail("");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="bg-navy">
      <div className="section py-8">
        <div className="rounded-xl bg-rust p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <p className="font-serif shrink-0 text-lg font-bold text-white lg:w-56">{t("newsletter.heading")}</p>
            <input
              className="w-full flex-1 rounded-lg border-0 px-4 py-2.5 text-navy placeholder:text-navy/40 focus:outline-none focus:ring-2 focus:ring-white"
              placeholder={t("newsletter.name")}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              required
              type="email"
              className="w-full flex-1 rounded-lg border-0 px-4 py-2.5 text-navy placeholder:text-navy/40 focus:outline-none focus:ring-2 focus:ring-white"
              placeholder={t("newsletter.email")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button type="submit" disabled={status === "loading"} className="shrink-0 rounded-lg bg-navy px-6 py-2.5 text-sm font-bold uppercase tracking-wide text-white transition hover:brightness-110 disabled:opacity-60">
              {status === "loading" ? t("newsletter.submitting") : t("newsletter.submit")}
            </button>
          </form>
          {status === "success" && <p className="mt-3 text-sm font-semibold text-white">{t("newsletter.success")}</p>}
          {status === "error" && <p className="mt-3 text-sm font-semibold text-white">{t("newsletter.error")}</p>}
        </div>
      </div>
    </div>
  );
}
