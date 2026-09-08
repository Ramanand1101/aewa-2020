"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/LanguageContext";

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true
  );
}

/** Registers the service worker and always shows an install prompt:
 *  - Android/Chrome once the browser is ready → one-tap Install button
 *  - iOS Safari → Share → Add to Home Screen hint
 *  - anything else → "use the browser menu" hint */
export default function PWARegister() {
  const { lang } = useLanguage();
  const hi = lang === "hi";
  const [deferred, setDeferred] = useState(null);
  const [hidden, setHidden] = useState(true); // hidden until we know it's worth showing
  const [platform, setPlatform] = useState("menu"); // "menu" | "ios"

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      const reg = () => navigator.serviceWorker.register("/sw.js").catch(() => {});
      if (document.readyState === "complete") reg();
      else window.addEventListener("load", reg);
    }

    if (isStandalone()) return; // running as an installed app already

    // No persistent dismissal — closing only hides the banner for the current
    // page view, so it comes back on every refresh until the app is installed.
    const ua = window.navigator.userAgent;
    const isIOS = /iphone|ipad|ipod/i.test(ua);
    const isSafari = /^((?!chrome|crios|fxios|android).)*safari/i.test(ua);
    setPlatform(isIOS && isSafari ? "ios" : "menu");
    setHidden(false);

    const onPrompt = (e) => {
      e.preventDefault();
      setDeferred(e);
      // Also stash it globally so other install buttons on the page (e.g.
      // the homepage hero card) can trigger the same native prompt.
      window.__aewaInstallPrompt = e;
    };
    const onInstalled = () => {
      setHidden(true);
      setDeferred(null);
      window.__aewaInstallPrompt = null;
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function close() {
    setHidden(true);
  }

  async function install() {
    if (!deferred) return;
    deferred.prompt();
    try {
      await deferred.userChoice;
    } catch {}
    setDeferred(null);
  }

  if (hidden) return null;

  return (
    <div className="fixed inset-x-3 bottom-3 z-[120] mx-auto max-w-md border border-ink/15 bg-white p-3 shadow-lg sm:left-auto sm:right-4 sm:mx-0">
      <div className="flex items-start gap-3">
        <img src="/icons/icon-192.png" alt="" className="logo-round h-10 w-10 shrink-0 rounded-full object-cover" />
        <div className="min-w-0 flex-1 text-sm">
          {deferred ? (
            <>
              <p className="font-bold text-ink">{hi ? "AEWA ऐप इंस्टॉल करें" : "Install the AEWA app"}</p>
              <p className="mt-0.5 text-xs text-ink/60">
                {hi ? "होम स्क्रीन पर ऐप की तरह खोलें।" : "Open it like an app from your home screen."}
              </p>
              <div className="mt-2 flex gap-2">
                <button onClick={install} className="bg-navy px-3 py-1.5 text-xs font-bold text-white">
                  {hi ? "इंस्टॉल करें" : "Install"}
                </button>
                <button onClick={close} className="px-3 py-1.5 text-xs font-semibold text-ink/50">
                  {hi ? "बाद में" : "Later"}
                </button>
              </div>
            </>
          ) : platform === "ios" ? (
            <>
              <p className="font-bold text-ink">{hi ? "होम स्क्रीन पर जोड़ें" : "Add to Home Screen"}</p>
              <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-ink/60">
                {hi ? "Safari में" : "In Safari, tap"}
                <span className="inline-flex items-center gap-1 border border-ink/15 bg-navy/5 px-1.5 py-0.5 font-semibold text-ink">
                  <svg width="12" height="14" viewBox="0 0 24 28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2v16M6 8l6-6 6 6M4 14v10a2 2 0 002 2h12a2 2 0 002-2V14" />
                  </svg>
                  {hi ? "शेयर" : "Share"}
                </span>
                {hi ? "दबाएँ, फिर" : "then"}
                <b className="text-ink">“Add to Home Screen”</b>
              </p>
              <button onClick={close} className="mt-2 px-3 py-1 text-xs font-semibold text-ink/50">
                {hi ? "ठीक है" : "Got it"}
              </button>
            </>
          ) : (
            <>
              <p className="font-bold text-ink">{hi ? "AEWA ऐप इंस्टॉल करें" : "Install the AEWA app"}</p>
              <p className="mt-0.5 text-xs text-ink/60">
                {hi
                  ? "ब्राउज़र मेन्यू (⋮) खोलें → “ऐप इंस्टॉल करें” / “होम स्क्रीन पर जोड़ें” चुनें।"
                  : "Open the browser menu (⋮) → choose “Install app” / “Add to Home screen”."}
              </p>
              <button onClick={close} className="mt-2 px-3 py-1 text-xs font-semibold text-ink/50">
                {hi ? "ठीक है" : "Got it"}
              </button>
            </>
          )}
        </div>
        <button onClick={close} aria-label="Close" className="shrink-0 text-ink/40">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </div>
  );
}
