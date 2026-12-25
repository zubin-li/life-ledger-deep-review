// Shared motion helpers (was public/interaction.js): batched post-render layout work, class restarts,
// the selection glide, rolling numbers and press bumps. Everything respects the motion preference.

// One frame for all post-render measurements, then all mutations.
const layoutReads = new Map();
let layoutFrame = 0;
export function afterRender(read, key = Symbol()) {
  layoutReads.set(key, read);
  if (layoutFrame) return;
  layoutFrame = globalThis.requestAnimationFrame(() => {
    layoutFrame = 0;
    const reads = [...layoutReads.values()];
    layoutReads.clear();
    const writes = [];
    for (const measure of reads) {
      try { writes.push(measure()); } catch (error) { globalThis.console?.error(error); }
    }
    for (const write of writes) {
      try { if (typeof write === "function") write(); } catch (error) { globalThis.console?.error(error); }
    }
  });
}

const restartQueue = new Map(), restartReady = new Map(), restartTimers = new WeakMap();
let restartFrame = 0;
function addRestartClass(node, name, duration) {
  if (node.isConnected === false) return;
  node.classList.add(name);
  if (duration != null) {
    let timers = restartTimers.get(node);
    if (!timers) restartTimers.set(node, timers = new Map());
    timers.set(name, globalThis.setTimeout(() => {
      node.classList.remove(name); timers.delete(name);
    }, duration));
  }
}
function flushRestarts() {
  restartFrame = 0;
  restartReady.forEach((classes, node) => classes.forEach((duration, name) => addRestartClass(node, name, duration)));
  restartReady.clear();
  restartQueue.forEach((classes, node) => restartReady.set(node, classes));
  restartQueue.clear();
  if (restartReady.size) restartFrame = globalThis.requestAnimationFrame(flushRestarts);
}
export function restartClass(element, className, duration) {
  if (!element || element.isConnected === false) return;
  const timers = restartTimers.get(element);
  if (timers?.has(className)) { globalThis.clearTimeout(timers.get(className)); timers.delete(className); }
  // Hidden tab: frames are paused and nobody sees the motion; do not queue (or later replay) it.
  if (globalThis.document?.hidden && duration) { element.classList.remove(className); restartQueue.get(element)?.delete(className); return; }
  if (!element.classList.contains(className) && !restartQueue.get(element)?.has(className) && !restartReady.get(element)?.has(className)) {
    addRestartClass(element, className, duration);
    return;
  }
  element.classList.remove(className);
  restartReady.get(element)?.delete(className);
  if (!restartQueue.has(element)) restartQueue.set(element, new Map());
  restartQueue.get(element).set(className, duration);
  if (!restartFrame) restartFrame = globalThis.requestAnimationFrame(flushRestarts);
}

function indicatorGeometry(container, target) {
  return {
    x: target.left - container.left,
    y: target.top - container.top,
    width: Math.max(0, target.width),
    height: Math.max(0, target.height),
  };
}

export function flipDelta(previous, next) {
  if (!previous || !next || !next.width || !next.height) return { x: 0, y: 0, scaleX: 1, scaleY: 1 };
  return {
    x: previous.x - next.x,
    y: previous.y - next.y,
    scaleX: previous.width / next.width,
    scaleY: previous.height / next.height,
  };
}

function motionPlan(previous, next, options = {}) {
  if (!next) return { animate: false, frame: previous || null };
  if (options.reduced || !previous) return { animate: false, frame: next };
  return { animate: true, frame: next, invert: flipDelta(previous, next) };
}

export function motionTravelDisabled() {
  const doc = globalThis.document;
  if (!doc) return false;
  const el = doc.documentElement;
  if (el?.classList?.contains("motion-off") || el?.classList?.contains("motion-reduced")) return true;
  return Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

function slideIndicatorFrame(from, to, progress) {
  if (!to) return from || { x: 0, y: 0, width: 0, height: 0 };
  const start = from || to;
  const t = Math.max(0, Math.min(1, Number(progress) || 0));
  const smooth = value => value * value * (3 - 2 * value);
  const lead = smooth(t);
  const trail = smooth(Math.max(0, (t - 0.22) / 0.78));
  const x = start.x + (to.x - start.x) * lead;
  const startRight = start.x + start.width;
  const endRight = to.x + to.width;
  const right = startRight + (endRight - startRight) * trail;
  return {
    x,
    y: to.y,
    width: Math.max(0, right - x),
    height: to.height ?? start.height ?? 0,
  };
}

export function clampStepper(value, min, max, step) {
  const lo = Number(min);
  const hi = Number(max);
  const stride = Math.max(1, Number(step) || 1);
  const snapped = lo + Math.round((Number(value) - lo) / stride) * stride;
  return Math.max(lo, Math.min(hi, snapped));
}

export function submitStateStep(state, event) {
  const current = String(state || "idle");
  const kind = String(event || "");
  if (kind === "reset" || kind === "timeout") return "idle";
  if (current === "idle" && kind === "start") return "busy";
  if (current === "busy" && kind === "success") return "done";
  if (current === "busy" && kind === "fail") return "error";
  if (current === "done" && kind === "reset") return "idle";
  if (current === "error" && (kind === "start" || kind === "reset")) return kind === "start" ? "busy" : "idle";
  return current;
}

export function mountHairline(host, src, options = {}) {
  if (!host || !/^\.\/assets\/hairline\/[a-z-]+\.svg$/.test(String(src))) return null;
  const doc = globalThis.document;
  if (!doc) return null;
  host.classList.add("hairline-mount");
  const settle = () => {
    if (!host.dataset.hairlineSettled && !motionTravelDisabled()) {
      host.classList.add("hairline-enter");
      host.dataset.hairlineSettled = "true";
      globalThis.setTimeout?.(() => host.classList.remove("hairline-enter"), 320);
    } else {
      host.dataset.hairlineSettled = "true";
    }
  };
  const applySvg = markup => {
    host.replaceChildren();
    const wrap = doc.createElement("div");
    wrap.innerHTML = markup;
    const svg = wrap.querySelector("svg");
    if (!svg) return null;
    svg.classList.add("hairline-illustration");
    if (options.alt) svg.setAttribute("role", "img");
    if (options.alt) svg.setAttribute("aria-label", options.alt);
    host.append(svg);
    settle();
    return svg;
  };
  if (globalThis.fetch) {
    host.dataset.hairlineSrc = src;
    globalThis.fetch(src).then(response => response.text()).then(markup => {
      if (host.dataset.hairlineSrc !== src) return;
      applySvg(markup);
    }).catch(() => {
      host.replaceChildren();
      const img = doc.createElement("img");
      img.className = "hairline-illustration";
      img.src = src;
      img.alt = options.alt || "";
      img.decoding = "async";
      img.loading = "lazy";
      host.append(img);
      settle();
    });
    return host;
  }
  host.replaceChildren();
  const img = doc.createElement("img");
  img.className = "hairline-illustration";
  img.src = src;
  img.alt = options.alt || "";
  host.append(img);
  settle();
  return img;
}

let slideIndicatorRaf = 0;

function slideIndicator(indicator, targetFrame, options = {}) {
  if (!indicator || !targetFrame) return null;
  const reduced = options.reduced ?? motionTravelDisabled();
  const duration = options.duration ?? 240;
  const previous = indicator.dataset.slideFrame ? JSON.parse(indicator.dataset.slideFrame) : null;
  const from = previous || targetFrame;
  if (reduced || !previous) {
    applyFrame(indicator, targetFrame, { animate: false });
    indicator.dataset.slideFrame = JSON.stringify(targetFrame);
    return { animate: false, frame: targetFrame };
  }
  const start = globalThis.performance?.now?.() ?? Date.now();
  globalThis.cancelAnimationFrame?.(slideIndicatorRaf);
  const tick = now => {
    const elapsed = now - start;
    const t = Math.min(1, elapsed / duration);
    const frame = slideIndicatorFrame(from, targetFrame, t);
    applyFrame(indicator, frame, { animate: false });
    if (t < 1) {
      slideIndicatorRaf = globalThis.requestAnimationFrame?.(tick) ?? 0;
    } else {
      indicator.dataset.slideFrame = JSON.stringify(targetFrame);
    }
  };
  slideIndicatorRaf = globalThis.requestAnimationFrame?.(tick) ?? 0;
  return { animate: true, frame: targetFrame };
}

function applyFrame(indicator, frame, { animate, invert }) {
  if (!indicator || !frame) return;
  const transform = `translate3d(${frame.x}px, ${frame.y}px, 0)`;
  indicator.style.width = `${frame.width}px`;
  indicator.style.height = `${frame.height}px`;
  indicator.style.transition = "none";
  indicator.style.transform = !animate || !invert ? transform
    : `translate3d(${frame.x + invert.x}px, ${frame.y + invert.y}px, 0) scale(${invert.scaleX}, ${invert.scaleY})`;
  globalThis.cancelAnimationFrame?.(indicator._frameRaf);
  indicator._frameRaf = globalThis.requestAnimationFrame(() => {
    indicator.style.transition = "";
    indicator.style.transform = transform;
  });
}

export function glideTo(container, target, options = {}) {
  if (!container || !target) return null;
  let indicator = container.querySelector(":scope > .selection-glide") || container._selectionGlide;
  if (!indicator) {
    indicator = globalThis.document.createElement("span");
    indicator.className = "selection-glide";
    indicator.setAttribute("aria-hidden", "true");
    container._selectionGlide = indicator;
  }
  afterRender(() => {
    if (!container.isConnected || !target.isConnected) return;
    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const next = indicatorGeometry(containerRect, {
      left: targetRect.left,
      top: targetRect.top,
      width: targetRect.width,
      height: targetRect.height,
    });
    next.y += container.scrollTop;
    next.x += container.scrollLeft;
    const previous = container.dataset.glideFrame ? JSON.parse(container.dataset.glideFrame) : null;
    const reduced = options.animate === false || motionTravelDisabled();
    return () => {
      if (!container.isConnected || !target.isConnected) return;
      if (!indicator.parentNode) container.append(indicator);
      if (options.elastic !== false && !reduced) {
        slideIndicator(indicator, next, { reduced, duration: options.duration ?? 240 });
        container.dataset.glideFrame = JSON.stringify(next);
        return { animate: true, frame: next };
      }
      const plan = motionPlan(previous, next, { reduced });
      applyFrame(indicator, plan.frame, plan);
      container.dataset.glideFrame = JSON.stringify(plan.frame);
      return plan;
    };
  }, container);
}

export function syncSegments(rootNode = globalThis.document) {
  rootNode?.querySelectorAll("[data-segment]").forEach(container => {
    const active = container.querySelector("button.active, button[aria-pressed='true']");
    if (active) glideTo(container, active, { animate: container.dataset.segmentReady === "true" });
    container.dataset.segmentReady = "true";
  });
}

export function retarget(element) {
  if (!element || motionTravelDisabled()) return;
  restartClass(element, "is-retargeting");
}

export function rollText(element, nextText, previousText) {
  if (!element) return;
  const next = String(nextText ?? "");
  const previous = previousText == null ? element.dataset.rollValue : String(previousText);
  if (previous == null || previous === "" || previous === next || motionTravelDisabled()) {
    element.textContent = next;
    element.dataset.rollValue = next;
    return;
  }
  element.classList.add("roll-host");
  element.replaceChildren();
  // The outgoing value is painted from an attribute, never DOM text: callers read
  // element.textContent as the "current value" and a re-render inside the 200ms
  // window would otherwise read old+new glued together and feed it back, doubling
  // the text on every month switch until WebKit freezes measuring one huge string.
  const outgoing = globalThis.document.createElement("span");
  outgoing.className = "roll-old";
  outgoing.setAttribute("aria-hidden", "true");
  outgoing.dataset.rollText = previous;
  const incoming = globalThis.document.createElement("span");
  incoming.className = "roll-new";
  incoming.textContent = next;
  element.append(outgoing, incoming);
  element.dataset.rollValue = next;
  globalThis.setTimeout(() => {
    if (element.dataset.rollValue !== next) return;
    element.classList.remove("roll-host");
    element.textContent = next;
  }, 200);
}

/** Brief scale/opacity press — pass legacy class for existing CSS hooks. */
export function pressBump(node, className = "ll-press-bump") {
  if (!node || motionTravelDisabled()) return;
  restartClass(node, String(className || "ll-press-bump"), 420);
}

// Hairline illustrations (assets/hairline/<name>.svg, 1px line art in currentColor + accent): inlined once per
// name so CSS can colour and draw them in (was public/hairline.js).
const artCache = new Map();
const loadArt = name => {
  if (!/^[a-z-]+$/.test(name)) return Promise.resolve("");
  if (!artCache.has(name)) artCache.set(name, fetch(`./assets/hairline/${name}.svg`).then(r => (r.ok ? r.text() : "")).catch(() => ""));
  return artCache.get(name);
};
export function mountArt(host, name) {
  if (!host || !name || host.dataset.mounted === name) return;
  host.dataset.art = name; host.dataset.mounted = name;
  host.classList.add("ll-art");
  loadArt(name).then(svg => {
    if (host.dataset.art !== name || !/^<svg[\s>]/.test(svg.trim()) || /<script/i.test(svg)) return;
    host.innerHTML = svg;
    host.querySelector("svg")?.setAttribute("aria-hidden", "true");
    restartClass(host, "is-drawn");
  });
}

// Cards marked .ll-scroll-reveal fade in as they scroll into view (was public/view-headers-art.js).
export function observeScrollReveal(scope) {
  const box = scope && scope.querySelectorAll ? scope : document;
  const nodes = [...box.querySelectorAll(".ll-scroll-reveal:not(.is-visible)")];
  if (!nodes.length) return;
  if (document.documentElement.classList.contains("motion-reduced")) {
    nodes.forEach(n => n.classList.add("is-visible"));
    return;
  }
  let stagger = 0;
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      el.style.setProperty("--reveal-delay", `${Math.min(stagger, 12) * 60}ms`);
      stagger += 1;
      el.classList.add("is-visible");
      io.unobserve(el);
    });
  }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });
  nodes.forEach(n => io.observe(n));
}
