"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const PHOTOS = ["/img/hero-children.jpg", "/img/community-hands.jpg", "/img/hero-children.jpg"];
const MONTHS_HI = ["जन", "फर", "मार्च", "अप्रैल", "मई", "जून", "जुल", "अग", "सित", "अक्टू", "नव", "दिस"];

export default function LatestUpdates() {
  const { t, lang } = useLanguage();
  const [cases, setCases] = useState(null);

  useEffect(() => {
    apiFetch("/api/sahyog")
      .then((d) => setCases((d.cases || []).slice(0, 3)))
      .catch(() => setCases([]));
  }, []);

  if (cases && cases.length === 0) return null;

  return (
    <div className="grid gap-6 sm:grid-cols-3">
      {(cases || Array.from({ length: 3 })).map((c, i) => {
        const date = c ? new Date(c.date) : null;
        return (
          <div key={c?._id || i} className="group overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-navy/10">
            <div className="relative">
              <img src={PHOTOS[i % PHOTOS.length]} alt="" className="h-40 w-full object-cover" />
              {date && (
                <div className="absolute left-3 top-3 rounded-lg bg-white px-2.5 py-1.5 text-center shadow">
                  <div className="text-lg font-extrabold leading-none text-navy">{date.getDate()}</div>
                  <div className="text-[10px] font-semibold uppercase text-green">{lang === "hi" ? MONTHS_HI[date.getMonth()] : date.toLocaleString("en-IN", { month: "short" })}</div>
                </div>
              )}
            </div>
            <div className="p-4">
              {c ? (
                <>
                  <h3 className="font-serif text-sm font-bold leading-snug text-navy">
                    {t("home.sahyog.alertLabel")} #{c.alertNumber} — {c.memberName}
                  </h3>
                  <p className="mt-1.5 text-xs text-navy/60">{t("home.sahyog.districtLabel")} {c.district} · ₹{c.amountCollected.toLocaleString("en-IN")}</p>
                </>
              ) : (
                <div className="h-14 animate-pulse rounded bg-navy/5" />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
