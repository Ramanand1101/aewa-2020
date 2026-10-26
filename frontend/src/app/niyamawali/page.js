"use client";

import { useLanguage } from "@/lib/LanguageContext";
import { KANYADAN_ENABLED } from "@/lib/features";

// r5 is the Kanyadan eligibility rule — hidden while the scheme is switched off.
const RULE_KEYS = ["niyamawali.r1", "niyamawali.r2", "niyamawali.r3", "niyamawali.r5", "niyamawali.r6", "niyamawali.r7", "niyamawali.r8", "niyamawali.r9", "niyamawali.r10", "niyamawali.r11"].filter(
  (k) => KANYADAN_ENABLED || k !== "niyamawali.r5"
);

export default function NiyamawaliPage() {
  const { t } = useLanguage();

  return (
    <div className="section">
      <h1 className="text-3xl font-bold text-ink">{t("niyamawali.title")}</h1>
      <p className="font-hi mt-3 max-w-2xl text-ink/70">{t("niyamawali.intro")}</p>

      <ol className="mt-8 space-y-4">
        {RULE_KEYS.map((key, i) => (
          <li key={key} className="card flex gap-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">
              {i + 1}
            </span>
            <p className="font-hi text-sm leading-relaxed text-ink/75">{t(key)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
