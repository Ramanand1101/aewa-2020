"use client";

import { useState } from "react";
import { apiFetch, assetUrl } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

export default function ProfilePhotoUpload({ userId, currentUrl, onUploaded }) {
  const { t } = useLanguage();
  const [preview, setPreview] = useState(currentUrl);
  const [status, setStatus] = useState(null);

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function handleChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus("uploading");
    try {
      const fileDataUrl = await fileToDataUrl(file);
      const uploaded = await apiFetch("/api/upload", {
        method: "POST",
        body: JSON.stringify({ fileDataUrl, folder: "nsct/users" })
      });

      await apiFetch(`/api/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ profilePhotoUrl: uploaded.url })
      });

      setPreview(uploaded.url);
      setStatus("success");
      // This component only owns its own preview — without this, anything
      // reading the shared user object elsewhere on the page (e.g. the ID
      // card PDF's photo) stays on the stale pre-upload value until a full
      // page reload re-fetches /api/auth/me.
      onUploaded?.(uploaded.url);
    } catch (err) {
      console.error(err);
      setStatus("error");
    }
  }

  return (
    <div className="flex items-center gap-4">
      <div className="h-20 w-20 overflow-hidden rounded-full border-2 border-saffron bg-navy/5">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={assetUrl(preview)} alt="Profile" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-ink/40">{t("profilePhoto.noPhoto")}</div>
        )}
      </div>
      <div>
        <label className="btn-outline cursor-pointer text-sm">
          {t("profilePhoto.upload")}
          <input type="file" accept="image/*" className="hidden" onChange={handleChange} />
        </label>
        {status === "uploading" && <p className="mt-1 text-xs text-ink/50">{t("profilePhoto.uploading")}</p>}
        {status === "success" && <p className="mt-1 text-xs text-green">{t("profilePhoto.success")}</p>}
        {status === "error" && <p className="mt-1 text-xs text-red-600">{t("profilePhoto.error")}</p>}
      </div>
    </div>
  );
}
