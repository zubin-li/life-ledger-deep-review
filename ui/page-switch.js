// Page switching. Measured in WebKit (the Mac app's engine) with scripts/perf-webkit-probe.mjs, 2026-12-23:
// a page hidden with display:none restarts every CSS animation when it is shown again (Review: 161 bar
// grows + 60 dots/rows on every visit) and Review was rebuilt on every visit. Both made the first ~0.5 s
// after a click stutter. Now a page whose inputs did not change since its last visit keeps its DOM and
// only the page-level card entrance plays; per-item entrances play when the page really redraws.

const PAGE_ENTRANCE = "pageCardIn"; // the .view.is-entering card stagger (styles), kept on every switch
const LOG_KEY = "life-ledger-perf-switch-v1";
let epoch = 0;
const shown = new Map();

// Called on every save and full render (LifeLedgerUI.notify({ changed: true })): anything may have changed.
export function changed() { epoch++; }

function inputs(read) {
  return { epoch, data: read(), day: new Date().toDateString(), width: globalThis.innerWidth,
    look: globalThis.document?.documentElement.className };
}

function same(a, b) {
  return !!a && !!b && Object.keys(a).every(key => Object.is(a[key], b[key]));
}

// Returns null when the page must redraw, else settle(): call it after any redraw that still ran,
// so restarted per-item entrance animations jump to their end instead of replaying.
export function enter(section, view, read = () => globalThis.LifeLedgerData?.read()) {
  if (!section) return null;
  if (!section.classList.contains("is-entering")) {
    section.classList.add("is-entering");
    setTimeout(() => section.classList.remove("is-entering"), 900);
  }
  const now = inputs(read);
  const unchanged = same(shown.get(view), now);
  shown.set(view, now);
  record(view, unchanged);
  if (!unchanged) return null;
  return () => {
    for (const animation of section.getAnimations({ subtree: true })) {
      if (animation.animationName && animation.animationName !== PAGE_ENTRANCE &&
        animation.effect?.getTiming().iterations !== Infinity) animation.finish();
    }
  };
}

// ponytail: frame log for verifying on the owner's own Mac (last 60 switches, this device only, never
// uploaded); delete once page switching is signed off.
function record(view, unchanged) {
  if (typeof requestAnimationFrame !== "function") return;
  const stamps = [];
  const start = performance.now();
  const tick = time => {
    stamps.push(time);
    if (time - start < 1000) requestAnimationFrame(tick);
    else {
      const gaps = stamps.slice(1).map((t, i) => t - stamps[i]);
      const entry = { at: Date.now(), view, unchanged, first: Math.max(0, Math.round(stamps[0] - start)), frames: stamps.length,
        long: gaps.filter(gap => gap > 25).length, worst: Math.round(Math.max(0, ...gaps)) };
      try {
        const log = JSON.parse(localStorage.getItem(LOG_KEY) || "[]").slice(-59);
        localStorage.setItem("life-ledger-perf-switch-v1", JSON.stringify([...log, entry]));
      } catch {}
    }
  };
  requestAnimationFrame(tick);
}
