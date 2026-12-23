// Revision signal for React views. Every view re-renders from the current data after a save or a UI change,
// flushed synchronously so old code that reads the DOM right after a render sees the new markup.
import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

const listeners = new Set();
let revision = 0;

// Data saves come from the core store (core/store.js notifies after every save); page-level UI changes in the
// old scripts (selection, language) call notifyData(). Both bump the same revision.
let coreAttached = false;
function attachCore() {
  if (coreAttached || !globalThis.LifeLedgerCore?.store) return;
  coreAttached = true;
  globalThis.LifeLedgerCore.store.subscribe(() => notifyData());
}
const subscribe = listener => { attachCore(); listeners.add(listener); return () => listeners.delete(listener); };
const read = () => revision;

export function notifyData() {
  attachCore();
  revision += 1;
  if (!listeners.size) return;
  flushSync(() => listeners.forEach(listener => listener()));
}

export function useData() {
  return useSyncExternalStore(subscribe, read, read);
}

// True once the data API is up (the old page scripts define their helpers first); false in server-side renders.
export const dataReady = () => Boolean(globalThis.LifeLedgerData?.read);
// The data API (ui/legacy/07-data-save-cloud.js): read() for the current state, update(change) to write.
export const readData = () => globalThis.LifeLedgerData.read();
export const updateData = (change, options) => globalThis.LifeLedgerData.update(change, options);

// "--a:1;--b:2" (old style strings) → React style object.
export function cssVars(text) {
  return Object.fromEntries(String(text || "").split(";").filter(Boolean).map(pair => {
    const at = pair.indexOf(":");
    return [pair.slice(0, at).trim(), pair.slice(at + 1).trim()];
  }));
}

globalThis.LifeLedgerViews = { notify: notifyData };
