// Layer ② in miniature: one store owns data AND layout. UI reads via useSyncExternalStore, writes via actions.
// In the product this is the shared core (save / sync / merge); here it persists demo data to localStorage.
import { useSyncExternalStore } from "react";

const KEY = "ll-next-demo-v3";
export const TIERS = { S: [1, 1], M: [2, 1], T: [1, 2], L: [2, 2], W: [4, 1], X: [4, 2] };

export const DEFAULT_LAYOUT = [
  { i: "quote", x: 0, y: 0, w: 2, h: 1 },
  { i: "progress", x: 2, y: 0, w: 1, h: 1 },
  { i: "mood", x: 3, y: 0, w: 1, h: 1 },
  { i: "habits", x: 0, y: 1, w: 4, h: 1 },
  { i: "agenda", x: 0, y: 2, w: 1, h: 2 },
  { i: "review", x: 1, y: 2, w: 2, h: 1 },
  { i: "spend", x: 3, y: 2, w: 1, h: 1 },
  { i: "trend", x: 1, y: 3, w: 2, h: 1 },
  { i: "weather", x: 3, y: 3, w: 1, h: 1 },
];

const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function initial() {
  const r = rnd(7);
  const history = {}; // habitId -> last 35 days (oldest first), excluding today
  ["move", "read", "water", "sleep", "german", "walk", "journal"].forEach((h) => {
    history[h] = Array.from({ length: 35 }, () => r() < 0.68);
  });
  const moodMonth = Array.from({ length: 21 }, () => ["good", "good", "calm", "calm", "low"][Math.floor(r() * 5)]); // same 3 moods as the app
  return {
    layout: DEFAULT_LAYOUT,
    hidden: [],
    done: { move: true, water: true, read: false, sleep: true, german: false, walk: false, journal: false },
    history,
    mood: null,
    moodMonth,
    note: "",
    review: "",
    spendToday: 23.5,
    past: [],
  };
}

let state;
try { state = JSON.parse(localStorage.getItem(KEY)) || initial(); } catch { state = initial(); }
const subs = new Set();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...state, past: [] })); } catch {} };
const set = (patch) => { state = { ...state, ...patch }; save(); subs.forEach((f) => f()); };

export const useStore = (sel) => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => sel(state));

const snapshot = () => ({ layout: state.layout, hidden: state.hidden });
const remember = () => set({ past: [...state.past.slice(-49), snapshot()] });

// Reading-order packing (like iPhone/iPad widgets): no holes after resize/remove. 4 cols, O(n·rows), n≈10.
export function pack(layout, cols = 4) {
  const taken = new Set(); const out = [];
  const fits = (x, y, w, h) => { for (let a = x; a < x + w; a++) for (let b = y; b < y + h; b++) if (taken.has(a + "," + b)) return false; return true; };
  for (const it of [...layout].sort((p, q) => p.y - q.y || p.x - q.x)) {
    let y = 0, x = 0;
    for (;; y++) { x = [...Array(cols - it.w + 1).keys()].find((c) => fits(c, y, it.w, it.h)); if (x !== undefined) break; }
    for (let a = x; a < x + it.w; a++) for (let b = y; b < y + it.h; b++) taken.add(a + "," + b);
    out.push({ ...it, x, y });
  }
  return out;
}

export const actions = {
  remember,
  setLayout: (layout) => {
    const clean = layout.map(({ i, x, y, w, h }) => ({ i, x, y, w, h }));
    if (JSON.stringify(clean) !== JSON.stringify(state.layout)) set({ layout: clean });
  },
  resize: (id, tier) => {
    remember();
    const [w, h] = TIERS[tier];
    set({ layout: pack(state.layout.map((it) => (it.i === id ? { ...it, w, h, x: Math.min(it.x, 4 - w) } : it))) });
  },
  hide: (id) => { remember(); set({ layout: pack(state.layout.filter((it) => it.i !== id)), hidden: [...state.hidden, id] }); },
  show: (id, tier) => {
    remember();
    const [w, h] = TIERS[tier];
    set({ hidden: state.hidden.filter((x) => x !== id), layout: pack([...state.layout, { i: id, x: 0, y: 999, w, h }]) });
  },
  settle: () => set({ layout: pack(state.layout) }),
  undo: () => {
    const prev = state.past.at(-1);
    if (prev) set({ ...prev, past: state.past.slice(0, -1) });
  },
  reset: () => { remember(); set({ layout: DEFAULT_LAYOUT, hidden: [] }); },
  toggleHabit: (id) => set({ done: { ...state.done, [id]: !state.done[id] } }),
  setMood: (m) => set({ mood: m }),
  setNote: (note) => set({ note }),
  setReview: (review) => set({ review }),
  addSpend: (n) => set({ spendToday: Math.round((state.spendToday + n) * 100) / 100 }),
};

export function tierOf(w, h) {
  return Object.keys(TIERS).find((t) => TIERS[t][0] === w && TIERS[t][1] === h) || "S";
}

// Layer ③ rule: the grid engine only knows min/max; this snaps any drag-resize to the module's allowed tiers.
export function snapToTiers(allowed) {
  return {
    name: "snap-to-tiers",
    constrainSize(_item, w, h) {
      let best = TIERS[allowed[0]], d = Infinity;
      for (const t of allowed) {
        const [tw, th] = TIERS[t];
        const dist = (tw - w) ** 2 + (th - h) ** 2;
        if (dist < d) { d = dist; best = TIERS[t]; }
      }
      return { w: best[0], h: best[1] };
    },
  };
}
