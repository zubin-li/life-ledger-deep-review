// Display language: names, units, quotes and icons in the current language, and the page-wide effects of a
// language, theme or font change. Display helpers are called by bare name from the page code.
/* global renderDeviceProfile, applyCalendarLanguage, isDemoWorkspaceActive, demoWorkspaceApi,
   syncJournalMonthOptions */
import { tr, languageText } from "./i18n.js";
import { pageState } from "./page.js";
import { setSaveMode } from "./data-bridge.js";
import { iconCatalog, defaultHabitIcons, $, $$ } from "./runtime.js";

export function weekdayName(day) { return pageState.i18n[pageState.currentLang].weekdayNames[day]; }
export function weekdayShortName(day) {
  const name = weekdayName(day);
  return pageState.currentLang === "zh" ? name.replace(/^星期/, "周") : name.slice(0, 3);
}
export function monthName(monthIndex) { return pageState.monthNames[pageState.currentLang]?.[monthIndex] || String(monthIndex + 1); }
export function formatDateChip(date) {
  return tr("dateChip", { year: date.getFullYear(), month: date.getMonth() + 1, monthName: monthName(date.getMonth()), day: date.getDate(), weekday: weekdayName(date.getDay()) });
}
// Built-in habits are shown in the UI language until the user renames them.
export function displayHabitName(habit) {
  const local = pageState.i18n[pageState.currentLang].defaultHabits[habit.id];
  if (!local) return habit.name;
  const isDefaultName = !habit.name || Object.values(pageState.i18n).some(lang => lang.defaultHabits?.[habit.id] === habit.name);
  return isDefaultName ? local : habit.name;
}
export function displayUnit(unit) { return pageState.i18n[pageState.currentLang].units[unit] || unit; }
export function moodLabel(mood) { return pageState.i18n[pageState.currentLang].mood.values[mood] || mood; }
export function iconKey(habit) { return iconCatalog[habit.icon] ? habit.icon : (defaultHabitIcons[habit.id] || "target"); }
export function renderIcon(value, className = "") {
  const key = iconCatalog[value] ? value : "target";
  return `<svg class="lucide-icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconCatalog[key]}</svg>`;
}
// For the remaining imperative calendar settings code; React-owned nodes are never written.
export function setText(selector, value) { const el = $(selector); if (el && !el.closest("[data-react-owned]")) el.textContent = value; }
export function setAria(selector, value) { const el = $(selector); if (el && !el.closest("[data-react-owned]")) el.setAttribute("aria-label", value); }

// "慎终如始，则无败事。——《道德经》" → { text, source }; the source part is optional.
export function parseCustomQuotes(raw) {
  return String(raw || "").split(/\n+/).map(line => line.trim()).filter(Boolean).slice(0, 100).map(line => {
    const m = /^(.*?)\s*(?:——|—|--)\s*(.+)$/.exec(line);
    return m && m[1] ? { text: m[1].trim().slice(0, 300), source: m[2].trim().slice(0, 120) } : { text: line.slice(0, 300), source: "" };
  });
}
export function customQuotes() {
  const q = globalThis.LifeLedgerCore?.store.getState()?.quoteSettings;
  return q?.mode === "custom" && Array.isArray(q.items) ? q.items.filter(item => item && String(item.text || "").trim()) : [];
}
export function quoteFor(slot = 0) {
  const custom = customQuotes();
  const library = custom.length ? custom : pageState.dailyQuoteLibrary[pageState.currentLang] || pageState.dailyQuoteLibrary.en;
  const now = new Date();
  const dayNumber = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  return library[(dayNumber + slot) % library.length];
}

export function applyTheme() {
  const resolved = pageState.themeChoice === "system" ? (pageState.systemTheme.matches ? "dark" : "light") : pageState.themeChoice;
  document.documentElement.dataset.theme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#17191d" : "#f5f5f7");
  window.LifeLedgerShell?.notify();
}
export function applyFont() {
  const storedFont = localStorage.getItem("life-ledger-font");
  const font = ["rounded", "serif"].includes(storedFont) ? storedFont : "system";
  if (document.documentElement?.dataset) {
    if (font === "system") delete document.documentElement.dataset.font;
    else document.documentElement.dataset.font = font;
  }
  window.LifeLedgerShell?.notify();
}

// The demo workspace is written in the language it was opened in; a language change rewrites its texts once.
function relocalizeDemo() {
  if (!isDemoWorkspaceActive() || pageState.demoLanguageSynced === pageState.currentLang) return;
  const api = demoWorkspaceApi();
  if (!api) return;
  const { store } = globalThis.LifeLedgerCore;
  let next = api.relocalizeDemoWorkspace(store.getState(), pageState.currentLang);
  if (window.LifeLedgerLedger?.relocalizeDemoLedger) next = { ...next, ledger: window.LifeLedgerLedger.relocalizeDemoLedger(next.ledger, pageState.currentLang) };
  store.replaceState(next);
  pageState.demoLanguageSynced = pageState.currentLang;
  store.save({ skipCloud: true });
}

export function applyLanguage() {
  // only on change: every write fires a mutation the Mac shell turns into a native menu rebuild
  if (document.documentElement.lang !== pageState.i18n[pageState.currentLang].locale) document.documentElement.lang = pageState.i18n[pageState.currentLang].locale;
  document.body.dataset.language = pageState.currentLang;
  document.querySelector('meta[name="description"]')?.setAttribute("content", tr("metaDescription"));
  window.LifeLedgerShell?.notify();
  renderDeviceProfile();
  $$("[data-install-app]").forEach(button => {
    button.setAttribute("title", pageState.deferredInstallPrompt ? tr("pwa.ready") : tr("pwa.install"));
    button.setAttribute("aria-label", tr("pwa.install"));
  });
  document.body.dataset.activeView = $(".nav-item.active")?.dataset.view || "today";
  pageState.photoMemories?.setLanguage(pageState.currentLang);
  applyCalendarLanguage();
  applyTheme();
  setSaveMode(pageState.cloudMode ? "cloud" : "", pageState.cloudMode ? tr("save.cloudSaved") : tr("save.localPreview"));
  relocalizeDemo();
  syncJournalMonthOptions();
}

// Published when the page runtime starts (ui/app/index.js), not at import: a server render of the views must
// see these as missing and use its fallback text.
export const functions = {
  weekdayName, weekdayShortName, monthName, formatDateChip, displayHabitName, displayUnit, moodLabel, iconKey, renderIcon,
  setText, setAria, languageText, tr, parseCustomQuotes, customQuotes, quoteFor, applyTheme, applyFont, applyLanguage,
};
