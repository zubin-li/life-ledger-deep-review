import React, { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { createStore } from "./store.js";
import { useReflection } from "./reflection.jsx";

// Review page, monthly reflection panel. app.js keeps the month cursor and persistence.
export function ReviewNarrative({ bridge, store }) {
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const { tr, languageText: L } = bridge;
  const [empty, setEmpty] = useState(!data.text.trim());
  const { draft, field } = useReflection({
    scope: data.key, saved: data.text, lang: data.lang,
    read: () => { const latest = bridge.read(); return { scope: latest.key, text: latest.text }; },
    write: bridge.write, show: text => setEmpty(!String(text).trim()),
  });
  const hint = useRef(null), textarea = useRef(null);
  useLayoutEffect(() => { if (hint.current) bridge.hydrate(hint.current); }, [empty, data.key, data.lang]);
  useLayoutEffect(() => { bridge.fit(); }, [draft, data.key, data.lang]);
  return <>
    <header className="review-narrative-header">
      <h3 id="reviewNarrativeTitle">{data.title}</h3>
      <div className="reflection-actions"><span className="review-narrative-autosave" id="reviewNarrativeAutosave">{tr("review.autosaved")}</span></div>
    </header>
    {empty && <div id="reviewReflectionEmptyHint" className="review-reflection-empty ll-polished" ref={hint}>
      <div className="hairline-empty ll-empty-enter ll-empty"><div className="hairline-mount is-empty" data-hairline-src="./assets/hairline/empty-journal.svg" aria-hidden="true" />
        <strong>{L("月度复盘还是空白", "Monthly reflection is empty", "Monatsrückblick ist leer")}</strong>
        <p>{L("写下这个月值得保留与想改变的事。", "Capture what to keep and what to change.", "Halte fest, was bleiben soll und was sich ändern soll.")}</p></div>
      <button type="button" className="primary-button" id="reviewReflectionEmptyWrite" onClick={() => requestAnimationFrame(() => {
        textarea.current?.scrollIntoView({ block: "center" }); textarea.current?.focus({ preventScroll: true });
      })}>{L("开始写复盘", "Start writing", "Rückblick beginnen")}</button>
    </div>}
    <textarea id="reviewText" ref={textarea} placeholder={tr("review.placeholder")} {...field} />
  </>;
}

export function mountReview(bridge, host = document.querySelector("#reviewView .review-narrative")) {
  if (!bridge || !host) return;
  host.replaceChildren();
  host.dataset.reactOwned = "";
  const store = createStore(bridge.read), root = createRoot(host);
  root.render(<ReviewNarrative bridge={bridge} store={store} />);
  return { notify: store.notify, unmount: () => root.unmount() };
}
