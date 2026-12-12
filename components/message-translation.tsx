"use client";
import { useState } from "react";

type TranslatorAPI = {
  create(pair: { sourceLanguage: string; targetLanguage: string }): Promise<{
    translate(text: string): Promise<string>;
    destroy(): void;
  }>;
};

export function MessageTranslation({ text, english }: { text: string; english: boolean }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [failure, setFailure] = useState<"unsupported" | "failed" | null>(null);
  async function toggle() {
    if (result) return setResult("");
    const api = (window as Window & { Translator?: TranslatorAPI }).Translator;
    if (!api) return setFailure("unsupported");
    setBusy(true);
    setFailure(null);
    try {
      const engine = await api.create(english
        ? { sourceLanguage: "pt", targetLanguage: "en" }
        : { sourceLanguage: "en", targetLanguage: "pt" });
      try {
        setResult(await engine.translate(text));
      } finally {
        engine.destroy();
      }
    } catch {
      setFailure("failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="text-sm text-[#415644]" data-no-translate translate="no">
      <button type="button" className="min-h-11 underline underline-offset-4" onClick={toggle} disabled={busy}>
        {busy ? (english ? "Preparing local translation…" : "Preparando tradução local…")
          : result ? (english ? "Hide translation" : "Ocultar tradução")
          : english ? "Translate from Portuguese" : "Traduzir do inglês"}
      </button>
      <div role="status">
        {result && <p className="whitespace-pre-wrap border-l-2 pl-3 [overflow-wrap:anywhere]" lang={english ? "en" : "pt-BR"}>{result}</p>}
        {failure === "unsupported" && (english
          ? "This browser lacks local translation. No message was sent for translation."
          : "Este navegador não oferece tradução local. A mensagem não foi enviada para tradução.")}
        {failure === "failed" && (english
          ? "Local translation failed. Check the language pack and try again."
          : "Falha na tradução local. Confira o pacote de idiomas e tente novamente.")}
      </div>
    </div>
  );
}
