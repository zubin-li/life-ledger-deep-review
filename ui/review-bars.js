// Review/ledger bar motion: bars grow from zero and panel numbers roll when the month changes.
function motionReduced() {
  if (document?.documentElement?.classList?.contains("motion-reduced")) return true;
  try {
    return globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
  } catch {
    return false;
  }
}

/** Grow `.rv-bar i` and legacy `.analytics-bar-track i` from 0 → target width (month change). */
export function animateBarWidthFills(scope) {
  if (!scope || motionReduced()) return;
  scope.querySelectorAll(".rv-bar i, .analytics-bar-track i").forEach((bar, index) => {
    const target = bar.style.width;
    if (!target) return;
    bar.style.setProperty("--bar-i", String(index));
    bar.style.width = "0%";
    bar.style.transition = "none";
    requestAnimationFrame(() => {
      bar.style.transition = "";
      bar.style.width = target;
    });
  });
}

/** Roll text in panel cells when month changes (weekday %, habit rate). */
export function rollPanelTextValues(scope, selector, storagePrefix, rollText) {
  if (!scope || !rollText) return;
  scope.querySelectorAll(selector).forEach((el, index) => {
    const next = el.textContent?.trim() || "";
    const key = `${storagePrefix}-${index}`;
    const prev = scope.dataset[key] || "";
    if (prev && prev !== next) rollText(el, next, prev);
    scope.dataset[key] = next;
  });
}
