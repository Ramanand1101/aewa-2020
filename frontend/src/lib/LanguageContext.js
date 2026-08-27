"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { getTranslation } from "./translations";

const STORAGE_KEY = "nsct_lang";
const FADE_MS = 180;

const LanguageContext = createContext({
  lang: "hi",
  toggleLang: () => {},
  t: (key) => key
});

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState("hi");
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const stored = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (stored === "en" || stored === "hi") setLang(stored);
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") document.documentElement.lang = lang;
  }, [lang]);

  function toggleLang() {
    setFading(true);
    setTimeout(() => {
      setLang((prev) => {
        const next = prev === "hi" ? "en" : "hi";
        try {
          localStorage.setItem(STORAGE_KEY, next);
        } catch {
          // ignore (private browsing / storage blocked)
        }
        return next;
      });
      setFading(false);
    }, FADE_MS);
  }

  function t(key) {
    return getTranslation(key, lang);
  }

  return (
    <LanguageContext.Provider value={{ lang, toggleLang, t }}>
      <div
        className="flex min-h-screen flex-col transition-opacity ease-in-out"
        style={{ opacity: fading ? 0 : 1, transitionDuration: `${FADE_MS}ms` }}
      >
        {children}
      </div>
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
