"use client";
import { useEffect, useState } from "react";

// Match the header's current choice even when browser storage is unavailable.
export function useEnglish() {
  const [english, setEnglish] = useState(false);
  useEffect(() => {
    const update = (event: Event) => {
      setEnglish((event as CustomEvent).detail?.language === "en");
    };
    window.addEventListener("praca-language", update);
    try {
      setEnglish(localStorage.getItem("praca_language") === "en");
    } catch {
      setEnglish(document.documentElement.lang === "en");
    }
    return () => window.removeEventListener("praca-language", update);
  }, []);
  return english;
}
