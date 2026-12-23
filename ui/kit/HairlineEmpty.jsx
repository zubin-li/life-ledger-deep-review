// Hairline empty state: line illustration + title + help. The illustration is drawn by
// LifeLedgerInteraction.mountHairline once the mount is on screen.
import React, { useLayoutEffect, useRef } from "react";

export function HairlineEmpty({ asset, title, help }) {
  const mount = useRef(null);
  useLayoutEffect(() => {
    const host = mount.current;
    if (!host || host.dataset.hairlineReady) return;
    host.dataset.hairlineReady = "true";
    globalThis.LifeLedgerInteraction?.mountHairline?.(host, asset);
  }, [asset]);
  return (
    <div className="hairline-empty ll-empty-enter ll-empty">
      <div className="hairline-mount is-empty" data-hairline-src={asset} aria-hidden="true" ref={mount}></div>
      <strong>{title}</strong>
      <p>{help}</p>
    </div>
  );
}
