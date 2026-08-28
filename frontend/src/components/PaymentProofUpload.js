"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

function alnum(s) {
  return (s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function digitsOnly(s) {
  return (s || "").replace(/\D/g, "");
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Payment screenshot + transaction ID capture for the registration form.
 * Runs OCR on the screenshot in-browser (tesseract.js) as a soft check that
 * the entered transaction ID and the expected fee amount both appear in the
 * image — never blocks submission, just flags mismatches for admin review.
 */
export default function PaymentProofUpload({
  userType,
  transactionId,
  onTransactionIdChange,
  onScreenshotUploaded,
  onOcrVerifiedChange
}) {
  const { t } = useLanguage();
  const [cfg, setCfg] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploadStatus, setUploadStatus] = useState(null); // uploading | uploaded | error
  const [ocrStatus, setOcrStatus] = useState("idle"); // idle | reading | done | error
  const [ocrText, setOcrText] = useState("");

  useEffect(() => {
    apiFetch("/api/payment-config")
      .then((d) => setCfg(d.config))
      .catch(() => setCfg(null));
  }, []);

  const expectedAmount = cfg?.joiningFees?.[userType];

  const idMatch = Boolean(transactionId) && Boolean(ocrText) && alnum(ocrText).includes(alnum(transactionId));
  const amountMatch = Boolean(expectedAmount) && Boolean(ocrText) && digitsOnly(ocrText).includes(String(expectedAmount));
  const ocrVerified = ocrStatus === "done" && idMatch && amountMatch;

  useEffect(() => {
    onOcrVerifiedChange?.(ocrVerified);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ocrVerified]);

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setOcrStatus("idle");
    setOcrText("");
    setUploadStatus("uploading");
    let didUpload = false;

    try {
      const fileDataUrl = await fileToDataUrl(file);
      setPreview(fileDataUrl);

      const uploaded = await apiFetch("/api/upload/payment-screenshot", {
        method: "POST",
        body: JSON.stringify({ fileDataUrl })
      });
      didUpload = true;
      onScreenshotUploaded?.(uploaded.url);
      setUploadStatus("uploaded");

      setOcrStatus("reading");
      const { recognize } = await import("tesseract.js");
      const { data } = await recognize(fileDataUrl, "eng");
      setOcrText(data.text || "");
      setOcrStatus("done");
    } catch (err) {
      console.error(err);
      if (!didUpload) setUploadStatus("error");
      setOcrStatus("error");
    }
  }

  return (
    <div className="space-y-3 border border-navy/15 bg-white p-4">
      <div>
        <label className="label">{t("register.paymentScreenshot")}</label>
        <label className="btn-outline inline-block cursor-pointer text-sm">
          {t("register.chooseFile")}
          <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
        </label>
        {uploadStatus === "uploading" && <p className="mt-1 text-xs text-navy/50">{t("register.uploading")}</p>}
        {uploadStatus === "error" && <p className="mt-1 text-xs text-red-600">{t("register.uploadError")}</p>}
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Payment screenshot preview" className="mt-2 max-h-40 border border-navy/10" />
        )}
      </div>

      <div>
        <label className="label">{t("register.transactionId")}</label>
        <input
          required
          className="input"
          value={transactionId}
          onChange={(e) => onTransactionIdChange(e.target.value)}
        />
      </div>

      {ocrStatus === "reading" && <p className="text-xs text-navy/50">{t("register.ocrChecking")}</p>}
      {ocrStatus === "done" && ocrVerified && (
        <p className="text-xs font-semibold text-green">{t("register.ocrMatched")}</p>
      )}
      {ocrStatus === "done" && !ocrVerified && (
        <p className="text-xs font-semibold text-rust">{t("register.ocrMismatch")}</p>
      )}
      {ocrStatus === "error" && <p className="text-xs text-navy/50">{t("register.ocrError")}</p>}
    </div>
  );
}
