// An <svg> drawn by a string renderer (ledger-core's scatter charts). React owns the element; its attributes and
// contents come from the markup, so the DOM is exactly what the renderer produced.
import React, { useLayoutEffect, useRef } from "react";

export function RawSvg({ html }) {
  const el = useRef(null);
  useLayoutEffect(() => {
    const node = el.current;
    const template = document.createElement("template");
    template.innerHTML = html;
    const source = template.content.querySelector("svg");
    [...node.attributes].forEach(attr => node.removeAttribute(attr.name));
    if (!source) { node.replaceChildren(); return; }
    [...source.attributes].forEach(attr => node.setAttribute(attr.name, attr.value));
    node.replaceChildren(...source.childNodes);
  }, [html]);
  return <svg ref={el} />;
}
