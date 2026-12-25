// Hairline empty state: line illustration + title + help. The illustration is drawn by
// mountHairline (ui/motion.js) once the mount is on screen.
import React, { useLayoutEffect, useRef } from "react";
import { mountHairline } from "../motion.js";

// empty={false}: without the "ll-empty" look (the old markup only added it in some places).
export function HairlineEmpty({ asset, title, help, empty = true }) {
  const mount = useRef(null);
  useLayoutEffect(() => {
    const host = mount.current;
    if (!host || host.dataset.hairlineReady) return;
    host.dataset.hairlineReady = "true";
    mountHairline(host, asset);
  }, [asset]);
  return (
    <div className={`hairline-empty ll-empty-enter${empty ? " ll-empty" : ""}`}>
      <div className="hairline-mount is-empty" data-hairline-src={asset} aria-hidden="true" ref={mount}></div>
      <strong>{title}</strong>
      <p>{help}</p>
    </div>
  );
}
