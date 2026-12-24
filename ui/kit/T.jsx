// Translated text for the page markup. Each <T>/<L> is its own tiny component subscribed to the interface
// language, so a language change re-renders only these text nodes, never the static page around them (whose
// hidden inputs the old scripts fill in). Children are the source-language text, used when no translation
// is available (server-side test renders).
import { useSyncExternalStore } from "react";
import { shell } from "../shell-store.js";

const readLang = () => `${shell.getSnapshot().lang}${shell.getSnapshot().i18nReady ? "" : "?"}`;

export function useLang() {
  return useSyncExternalStore(shell.subscribe, readLang, readLang).replace("?", "");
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

// An element whose attributes follow the language (aria-label, placeholder, title …) without re-rendering its
// children: attrs maps attribute → translation key, or → { zh, en, de }. The JSX text written in the
// attribute itself stays as the server-render fallback.
//   <Tx as="section" id="journalFeedPane" attrs={{ "aria-label": { zh: "时间轴", en: "Timeline", de: "Zeitleiste" } }}>…</Tx>
export function Tx({ as: Tag = "span", attrs = {}, children, ...props }) {
  const lang = useLang();
  const i18n = globalThis.LifeLedgerCore?.i18n;
  const translated = {};
  if (i18n) {
    for (const [name, key] of Object.entries(attrs)) {
      translated[name] = typeof key === "string" ? i18n.translate(lang, key) : lang === "zh" ? key.zh : lang === "de" ? key.de : key.en;
    }
  } else {
    for (const [name, key] of Object.entries(attrs)) if (typeof key === "object" && !(name in props)) translated[name] = key.en;
  }
  return <Tag {...props} {...translated}>{children}</Tag>;
}
