"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/LanguageContext";

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

/** Registers the service worker and shows an "Install app" button when the
 *  browser allows it (Android/Chrome) or an iOS hint. */
export default function PWARegister() {
  const { lang } = useLanguage();
  const hi = lang === "hi";
  const [deferred, setDeferred] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [iosHint, setIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      const reg = () => navigator.serviceWorker.register("/sw.js").catch(() => {});
      if (document.readyState === "complete") reg();
      else window.addEventListener("load", reg);
    }

    if (isStandalone()) return; // already installed → nothing to show

    try {
      setDismissed(sessionStorage.getItem("aewa_install_dismissed") === "1");
    } catch {}

    const onPrompt = (e) => {
      e.preventDefault();
      setDeferred(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    // iOS Safari never fires beforeinstallprompt — offer a manual hint.
    const ua = window.navigator.userAgent;
    const isIOS = /iphone|ipad|ipod/i.test(ua);
    const isSafari = /^((?!chrome|crios|fxios|android).)*safari/i.test(ua);
    if (isIOS && isSafari) setIosHint(true);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function close() {
    setDismissed(true);
    try {
      sessionStorage.setItem("aewa_install_dismissed", "1");
    } catch {}
  }

  async function install() {
    if (!deferred) return;
    deferred.prompt();
    try {
      await deferred.userChoice;
    } catch {}
    setDeferred(null);
  }

  if (installed || dismissed) return null;
  if (!deferred && !iosHint) return null;

  return (
    <div className="fixed inset-x-3 bottom-3 z-[120] mx-auto max-w-md border border-navy/15 bg-white p-3 shadow-lg sm:left-auto sm:right-4 sm:mx-0">
      <div className="flex items-start gap-3">
        <img src="/icons/icon-192.png" alt="" className="logo-round h-10 w-10 shrink-0 rounded-full object-cover" />
        <div className="min-w-0 flex-1 text-sm">
          {deferred ? (
            <>
              <p className="font-bold text-navy">{hi ? "AEWA ऐप इंस्टॉल करें" : "Install the AEWA app"}</p>
              <p className="mt-0.5 text-xs text-navy/60">
                {hi ? "होम स्क्रीन पर ऐप की तरह खोलें।" : "Open it like an app from your home screen."}
              </p>
              <div className="mt-2 flex gap-2">
                <button onClick={install} className="bg-navy px-3 py-1.5 text-xs font-bold text-white">
                  {hi ? "इंस्टॉल करें" : "Install"}
                </button>
                <button onClick={close} className="px-3 py-1.5 text-xs font-semibold text-navy/50">
                  {hi ? "बाद में" : "Later"}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="font-bold text-navy">{hi ? "होम स्क्रीन पर जोड़ें" : "Add to Home Screen"}</p>
              <p className="mt-0.5 text-xs text-navy/60">
                {hi ? (
                  <>
                    Safari में <b>Share</b> बटन दबाएँ → <b>“Add to Home Screen”</b> चुनें।
                  </>
                ) : (
                  <>
                    In Safari, tap the <b>Share</b> button → choose <b>“Add to Home Screen”</b>.
                  </>
                )}
              </p>
              <button onClick={close} className="mt-2 px-3 py-1 text-xs font-semibold text-navy/50">
                {hi ? "ठीक है" : "Got it"}
              </button>
            </>
          )}
        </div>
        <button onClick={close} aria-label="Close" className="shrink-0 text-navy/40">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </div>
  );
}
