// Collapsed Week modules: which cards show only their header, remembered per device (life-ledger-week-collapsed).
// Week.jsx renders from this; a restore that brought other preferences calls syncWeekCollapseState().
import { useSyncExternalStore } from "react";
import { restartClass } from "./motion.js";
import { leaveWeekPage } from "./week-follow.js";

export const WEEK_COLLAPSE_KEY = "life-ledger-week-collapsed";
const listeners = new Set();
const read = () => {
  try { const ids = JSON.parse(globalThis.localStorage?.getItem(WEEK_COLLAPSE_KEY) || "[]"); return Array.isArray(ids) ? ids : []; } catch { return []; }
};
let collapsed = read();
const emit = () => listeners.forEach(listener => listener());
const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };

export const useWeekCollapsed = () => useSyncExternalStore(subscribe, () => collapsed, () => collapsed);

export function syncWeekCollapseState() {
  collapsed = read();
  emit();
}

export function toggleWeekModule(id) {
  const closing = !collapsed.includes(id);
  if (closing && id === "review") leaveWeekPage(); // its Dictate button goes out of sight
  collapsed = closing ? [...collapsed, id] : collapsed.filter(item => item !== id);
  globalThis.LifeLedgerCore?.devicePrefs.setPref(WEEK_COLLAPSE_KEY, JSON.stringify(collapsed));
  emit();
  if (!closing) requestAnimationFrame(() => {
    const body = document.getElementById(`module-body-${id}`);
    if (body) restartClass(body, "module-open");
  });
}

