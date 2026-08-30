"use client";

import { useEffect } from "react";

/**
 * The site used to be an installable PWA. That made Android auto-generate a
 * WebAPK on "Add to Home Screen", which Google Play Protect started flagging
 * as "built for an older version of Android". Installability has been removed;
 * this component cleans up after users who already have the old service
 * worker / caches registered.
 */
export default function PWACleanup() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => regs.forEach((r) => r.unregister()))
        .catch(() => {});
    }

    if (window.caches?.keys) {
      caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
    }
  }, []);

  return null;
}
