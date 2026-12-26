// A page-header hairline illustration (.page-art > .ll-art), drawn by mountArt once the name is known.
import React, { useLayoutEffect, useRef } from "react";
import { mountArt } from "../motion.js";

export function PageArt({ name, hero = false, hideArt = false }) {
  const art = useRef(null);
  useLayoutEffect(() => { mountArt(art.current, name); }, [name]);
  return (
    <div className={`page-art${hero ? " page-art--hero" : ""}`} aria-hidden={hero ? "true" : undefined}>
      <div className="ll-art" data-art="" aria-hidden={hideArt ? "true" : undefined} ref={art}></div>
    </div>
  );
}
