// A value that rolls from its previous text to the new one (public/interaction.js rollText). React owns the
// element; rollText owns its contents, so React never renders children here.
import React, { useLayoutEffect, useRef } from "react";

// quiet: set the value without rolling or remembering it (placeholder before the first real render).
export function Roll({ as: Tag = "strong", value, quiet = false, ...props }) {
  const el = useRef(null);
  useLayoutEffect(() => {
    const node = el.current, next = String(value ?? "");
    const prev = node.dataset.rollPrev || "";
    const roll = globalThis.LifeLedgerInteraction?.rollText;
    if (!quiet && roll && prev && prev !== next) roll(node, next, prev);
    else if (node.dataset.rollValue !== next || node.textContent !== next) { node.textContent = next; node.dataset.rollValue = next; }
    if (!quiet) node.dataset.rollPrev = next;
  }, [value, quiet]);
  return <Tag {...props} ref={el} />;
}
