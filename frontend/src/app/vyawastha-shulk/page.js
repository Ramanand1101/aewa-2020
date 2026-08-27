"use client";

import { useLanguage } from "@/lib/LanguageContext";

export default function VyawasthaShulkPage() {
  const { t } = useLanguage();

  return (
    <div className="section">
      <h1 className="text-3xl font-bold text-navy">{t("vyawastha.title")}</h1>
      <p className="font-hi mt-3 max-w-2xl text-navy/70">{t("vyawastha.intro")}</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div className="card">
          <h2 className="font-hi text-lg font-bold text-navy">{t("vyawastha.paymentDetails")}</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between border-b border-navy/10 pb-2"><dt className="text-navy/60">{t("vyawastha.accountHolder")}</dt><dd className="font-semibold">NOBEL SELF CARE TRUST</dd></div>
            <div className="flex justify-between border-b border-navy/10 pb-2"><dt className="text-navy/60">{t("vyawastha.accountNumber")}</dt><dd className="font-semibold">44221653598</dd></div>
            <div className="flex justify-between border-b border-navy/10 pb-2"><dt className="text-navy/60">{t("vyawastha.ifsc")}</dt><dd className="font-semibold">SBIN0004557</dd></div>
            <div className="flex justify-between border-b border-navy/10 pb-2"><dt className="text-navy/60">{t("vyawastha.branch")}</dt><dd className="font-semibold">Mumfordganj</dd></div>
            <div className="flex justify-between border-b border-navy/10 pb-2"><dt className="text-navy/60">{t("vyawastha.bank")}</dt><dd className="font-semibold">SBI</dd></div>
            <div className="flex justify-between pb-2"><dt className="text-navy/60">{t("vyawastha.minAmount")}</dt><dd className="font-semibold text-saffron">₹51</dd></div>
          </dl>
        </div>

        <div className="card flex flex-col items-center justify-center text-center">
          <h2 className="font-hi text-lg font-bold text-navy">{t("vyawastha.qrTitle")}</h2>
          <div className="mt-4 flex h-48 w-48 items-center justify-center rounded-lg border border-dashed border-navy/20 bg-navy/5 text-xs text-navy/40">
            {t("vyawastha.qrPlaceholder")}
            <br />{t("vyawastha.qrUploadNote")}
          </div>
          <p className="mt-4 text-xs text-navy/50">{t("vyawastha.screenshotNote")}</p>
        </div>
      </div>

      <div className="mt-10 card">
        <h3 className="font-hi font-bold text-navy">{t("vyawastha.noteTitle")}</h3>
        <p className="font-hi mt-2 text-sm text-navy/65">{t("vyawastha.noteText")}</p>
      </div>
    </div>
  );
}
