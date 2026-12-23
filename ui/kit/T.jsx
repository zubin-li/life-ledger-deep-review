// Translated text for the page markup. Each <T>/<L> is its own tiny component subscribed to the interface
// language, so a language change re-renders only these text nodes, never the static page around them (whose
// hidden inputs the old scripts fill in). Children are the source-language text, used when no translation
// is available (server-side test renders).
import { useSyncExternalStore } from "react";
import { shell } from "../shell-store.js";

const readLang = () => shell.getSnapshot().lang;

export function useLang() {
  return useSyncExternalStore(shell.subscribe, readLang, readLang);
}

export function T({ k, vars, children }) {
  const lang = useLang();
  const i18n = globalThis.LifeLedgerCore?.i18n;
  return i18n ? i18n.translate(lang, k, vars) : children ?? k;
}

export function L({ zh, en, de, children }) {
  const lang = useLang();
  if (!globalThis.LifeLedgerCore) return children ?? en;
  return lang === "zh" ? zh : lang === "de" ? de : en;
}
