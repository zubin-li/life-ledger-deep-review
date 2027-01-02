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
// The core may load after the first render subscribed; reading attaches it then (idempotent).
const read = () => { attachCore(); return revision; };

export function notifyData() {
  attachCore();
  revision += 1;
  if (!listeners.size) return;
  flushSync(() => listeners.forEach(listener => listener()));
}

export function useData() {
  return useSyncExternalStore(subscribe, read, read);
}

// Named repaint requests from the old page renderers: LifeLedgerViews.render("reviewLedger") repaints the
// components using useViewTick("reviewLedger"), synchronously, at the moment the old renderer ran.
const ticks = new Map();
const tickListeners = new Map();
const tickSubscribers = new Map();
export function renderView(name) {
  ticks.set(name, (ticks.get(name) || 0) + 1);
  const set = tickListeners.get(name);
  if (set?.size) flushSync(() => set.forEach(listener => listener()));
}
function tickSubscriber(name) {
  if (!tickSubscribers.has(name)) {
    tickSubscribers.set(name, listener => {
      if (!tickListeners.has(name)) tickListeners.set(name, new Set());
      tickListeners.get(name).add(listener);
      return () => tickListeners.get(name).delete(listener);
    });
  }
  return tickSubscribers.get(name);
}
export function useViewTick(name) {
  return useSyncExternalStore(tickSubscriber(name), () => ticks.get(name) || 0, () => 0);
}

// True once the data API is up (the old page scripts define their helpers first); false in server-side renders.
export const dataReady = () => Boolean(globalThis.LifeLedgerData?.read);
// The data API (ui/legacy/07-data-save-cloud.js): read() for the current state, update(change) to write.
// The core store directly until the data bridge is connected (page code that runs earlier in the start-up).
export const readData = () => (globalThis.LifeLedgerData?.read ?? globalThis.LifeLedgerCore.store.getState)();
export const updateData = (change, options) => globalThis.LifeLedgerData.update(change, options);
// For the app's own tidying of the records in memory, which is not a change of the user's (core/store.js, tidy). A
// core from before it, which a cache can still serve, just runs the change.
export const tidyData = (part, change) => (globalThis.LifeLedgerData?.tidy ?? globalThis.LifeLedgerCore?.store?.tidy ?? ((_, run) => run()))(part, change);

// "--a:1;object-fit:cover" (old style strings) → React style object (custom properties kept, others camelCased).
export function cssVars(text) {
  return Object.fromEntries(String(text || "").split(";").filter(Boolean).map(pair => {
    const at = pair.indexOf(":");
    const name = pair.slice(0, at).trim();
    return [name.startsWith("--") ? name : name.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase()), pair.slice(at + 1).trim()];
  }));
}

globalThis.LifeLedgerViews = { notify: notifyData, render: renderView };
