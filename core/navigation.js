// Page navigation rules shared by every edition: the user's page order (Settings → page order) and which
// pages get a phone tab. Pure functions over the saved order; no DOM.
export const NAV_ORDER_KEY = "life-ledger-nav-order";
export const PHONE_DEFAULT_TABS = ["today", "week", "timeline", "ledger"];

export function readSavedOrder(storage) {
  try {
    const saved = JSON.parse(storage.getItem(NAV_ORDER_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

// Saved order filtered to known pages; Money joins after Timeline and Insights after Money when an older
// saved order lacks them; any other missing page goes last. Insights exists only in the hosted edition.
export function navOrder(saved, pages, hosted) {
  let order = saved.filter(id => pages.includes(id));
  if (!order.length) order = [...pages];
  if (!order.includes("ledger")) {
    const timeline = order.indexOf("timeline");
    order.splice(timeline >= 0 ? timeline + 1 : order.length, 0, "ledger");
  }
  if (!order.includes("insights")) {
    const ledger = order.indexOf("ledger"), timeline = order.indexOf("timeline");
    order.splice(ledger >= 0 ? ledger : timeline >= 0 ? timeline + 1 : order.length, 0, "insights");
  }
  for (const id of pages) if (!order.includes(id)) order.push(id);
  return hosted ? order : order.filter(id => id !== "insights");
}

// Phone tab bar (HIG/Material: at most 5 tabs): the first four of the user's order, the rest behind "More".
// Without a saved order the phone keeps the daily pages up front.
export function phoneTabs(saved, order) {
  return (saved.length ? order : PHONE_DEFAULT_TABS).filter(id => order.includes(id)).slice(0, 4);
}

export function move(order, id, step) {
  const from = order.indexOf(id), to = from + step;
  if (from < 0 || to < 0 || to >= order.length) return order;
  const next = [...order];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

// Android hardware Back. The Tauri Activity sends Back to the WebView as history.back() while there is history
// (and exits the app otherwise), so a popstate is the only signal the page gets. Order, topmost layer first:
// dialog → money/ledger sheets → Today ledger sheet → day drawer → any page but Today → Today. Nothing left: no
// interception, the next Back exits the app.
export const BACK_ORDER = ["dialog", "sheet", "todaySheet", "drawer"];
export function resolveBack(layers, view) {
  for (const layer of BACK_ORDER) if (layers[layer]) return layer;
  return view && view !== "today" ? "home" : null;
}

// Keeps one history entry in front of the app exactly while resolveBack() has something to do, so Back lands on
// popstate instead of leaving. `perform(action)` closes that layer; call sync() whenever layers may have changed.
export function createBackGuard({ history, read, perform }) {
  let armed = false, skip = 0;
  const sync = () => {
    const need = resolveBack(...read()) !== null;
    if (need && !armed) { history.pushState({ llBack: true }, ""); armed = true; }
    else if (!need && armed) { armed = false; skip++; history.back(); }
  };
  const onPop = () => {
    if (skip) { skip--; return; }
    if (!armed) return;
    armed = false; // the browser consumed our entry
    const action = resolveBack(...read());
    if (action) perform(action);
    sync();
  };
  return { sync, onPop };
}
