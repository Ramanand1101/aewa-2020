"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/LanguageContext";
import { apiFetch, assetUrl } from "@/lib/api";
import LeafLoader from "@/components/LeafLoader";

export default function DashboardCampaignsPage() {
  const { t } = useLanguage();
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/api/campaigns")
      .then((d) => setCampaigns(d.campaigns || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h1 className="text-xl font-bold text-ink sm:text-2xl">{t("campaigns.dashTitle")}</h1>

      {loading ? (
        <LeafLoader />
      ) : campaigns.length === 0 ? (
        <p className="mt-5 text-sm text-ink/50">{t("campaigns.dashEmpty")}</p>
      ) : (
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {campaigns.map((c) => {
            const pct = c.targetAmount ? Math.min(100, Math.round((c.raisedAmount / c.targetAmount) * 100)) : null;
            return (
              <div key={c._id} className="round-xl w-full max-w-sm overflow-hidden border border-ink/10 bg-white shadow-sm">
                {c.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={assetUrl(c.imageUrl)} alt="" className="h-40 w-full object-cover" />
                )}
                <div className="p-5">
                  <p className="font-bold text-ink">{c.title}</p>
                  <p className="mt-1.5 text-sm text-ink/65">{c.description}</p>
                  <p className="mt-3 text-base font-bold text-saffron">
                    ₹{Number(c.raisedAmount || 0).toLocaleString("en-IN")}
                    {c.targetAmount ? ` / ₹${Number(c.targetAmount).toLocaleString("en-IN")}` : ""}
                  </p>
                  {pct !== null && (
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10">
                      <div className="h-full rounded-full bg-green" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                  <Link
                    href={`/donate/${c._id}`}
                    className="round-full mt-4 inline-flex items-center justify-center gap-1.5 bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
                  >
                    {t("campaigns.donateNow")} <span aria-hidden>→</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
