// Interface text in the current language. The language is page state (pageState.currentLang); the translations
// are the data core's (core/i18n.js). Before the page runtime has chosen the language (and in server-side test
// renders) i18nReady() is false and callers show their source-language fallback.
import { pageState } from "./page.js";

export const i18nReady = () => Boolean(globalThis.LifeLedgerCore?.i18n && pageState.currentLang);
export function tr(path, vars = {}) { return globalThis.LifeLedgerCore.i18n.translate(pageState.currentLang, path, vars); }
export function languageText(zh, en, de) {
  return pageState.currentLang === "zh" ? zh : pageState.currentLang === "de" ? de : en;
}
