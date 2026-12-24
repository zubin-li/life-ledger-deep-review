// State of the application shell (sidebar, page switching). React owns the page on screen and the collapsed
// sidebar; facts that still live in the old page scripts (language, profile, sync status, quote) are read
// through LifeLedgerShellFacts until those parts move here. Exposed as window.LifeLedgerShell.
import { createStore, shallowEqual } from "./store.js";
import { i18nReady } from "./i18n.js";
import { switchToView } from "./boot.js";

const core = () => globalThis.LifeLedgerCore;
const storage = () => globalThis.localStorage;
const SIDEBAR_KEY = "life-ledger-sidebar-collapsed";

const FALLBACK = {
  lang: "en", hosted: false, cloudbase: false, name: "Personal Ledger", avatar: "", fx: 50, fy: 50, fz: 1,
  quoteText: "", quoteSource: "", saveText: "", saveMode: "", order: "today,week,longrange,timeline,ledger,review", tabs: "today,week,timeline,ledger",
};

// pulse: play the landing/title motion for this switch. The first switch after start-up has none (as before).
let own = { view: "today", collapsed: false, pulse: false, switched: false };
try { own.collapsed = storage()?.getItem(SIDEBAR_KEY) === "true"; } catch {}

// i18nReady: the page mounts before the translation core and tr() exist; flipping it re-renders the translated
// texts once they can translate (otherwise an English start, the fallback language, never re-rendered them).
export const shell = createStore(() => ({
  ...FALLBACK, ...(globalThis.LifeLedgerShellFacts?.() || {}), ...own,
  i18nReady: i18nReady(),
}), shallowEqual);

function set(patch) {
  own = { ...own, ...patch };
  shell.notify();
}

export const shellActions = {
  setView(view) {
    if (view !== own.view) set({ view, pulse: own.switched, switched: true });
    else own = { ...own, switched: true };
  },
  toggleSidebar() {
    const collapsed = !own.collapsed;
    try { storage().setItem(SIDEBAR_KEY, String(collapsed)); } catch {}
    set({ collapsed });
  },
  // Restore / synced preferences replaced the stored values.
  reload() {
    let collapsed = false;
    try { collapsed = storage().getItem(SIDEBAR_KEY) === "true"; } catch {}
    set({ collapsed });
  },
  // Profile dialog: the frame being dragged / zoomed, shown live on the sidebar avatar until it is saved.
  previewAvatar(frame) { set({ avatarPreview: frame || null }); },
  navigate(view) { switchToView(view); },
  t(key, vars) { return core()?.i18n.translate(shell.getSnapshot().lang, key, vars) ?? key; },
};

// Device-local "already seen" UI flags (hints that stop showing once used).
export const uiFlags = {
  get(key) { try { return storage()?.getItem(key) === "1"; } catch { return false; } },
  set(key) { try { storage().setItem(key, "1"); } catch {} },
};

globalThis.LifeLedgerShell = { notify: shell.notify, get: shell.getSnapshot, ...shellActions };
