"use client";

import { assetUrl, thumbUrl } from "@/lib/api";

/**
 * <img> for an uploaded photo: loads a `width`-px resized copy (see
 * thumbUrl) lazily, and falls back to the original file once if the resized
 * copy can't be served, so a photo never shows up broken.
 */
export default function RemoteImage({ src, width = 800, alt = "", loading = "lazy", ...rest }) {
  const full = assetUrl(src);
  const small = thumbUrl(src, width);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={small}
      alt={alt}
      loading={loading}
      decoding="async"
      onError={(e) => {
        const img = e.currentTarget;
        if (small !== full && img.src !== full) img.src = full;
      }}
      {...rest}
    />
  );
}
