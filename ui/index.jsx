import React, { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { LayoutGroup, MotionConfig, LazyMotion, domLayout, m } from "motion/react";
import { createStore, orderedTodayHabits } from "./store.js";

const bridge = globalThis.LifeLedgerFoundation;
const store = createStore(bridge.read);
globalThis.LifeLedgerUI = { notify: store.notify };

function Foundations() {
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const ordered = orderedTodayHabits(data.habits, data.completed);
  const count = Math.max(1, Math.ceil(ordered.length / data.perPage));
  const [selectedPage, selectPage] = useState(0);
  const page = Math.min(selectedPage, count - 1);
  const viewport = useRef(null);
  const drag = useRef(null);
  const suppressed = useRef(false);
  const go = (value, behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth") => {
    const next = Math.max(0, Math.min(value, count - 1));
    selectPage(next);
    viewport.current?.scrollTo({ left: viewport.current.clientWidth * next, behavior });
  };
  useLayoutEffect(() => {
    document.querySelector("#todayHabitCarousel").dataset.pageCount = String(count);
    viewport.current.scrollLeft = viewport.current.clientWidth * page;
    bridge.decorate();
  }, [data, count]);
  const finishDrag = event => {
    if (!drag.current || drag.current.id !== event.pointerId) return;
    const node = event.currentTarget;
    suppressed.current = drag.current.moved;
    node.classList.remove("dragging");
    if (node.hasPointerCapture(event.pointerId)) node.releasePointerCapture(event.pointerId);
    drag.current = null;
    go(Math.round(node.scrollLeft / Math.max(1, node.clientWidth)));
    setTimeout(() => { suppressed.current = false; }, 0);
  };
  return <MotionConfig reducedMotion="user"><LazyMotion features={domLayout}><LayoutGroup id="daily-foundations">
    <m.div layoutScroll className="habit-carousel-viewport" id="todayHabitViewport" aria-label={data.labels.carousel} tabIndex={0} ref={viewport}
      onScroll={event => {
        const node = event.currentTarget;
        if (node.clientWidth) selectPage(Math.max(0, Math.min(Math.round(node.scrollLeft / node.clientWidth), count - 1)));
      }}
      onKeyDown={event => {
        if (!["ArrowLeft", "ArrowRight"].includes(event.key) || event.target.closest(".habit-card")) return;
        event.preventDefault();
        go(page + (event.key === "ArrowRight" ? 1 : -1));
      }}
      onPointerDown={event => {
        if (event.pointerType !== "mouse" || event.button !== 0 || event.target.closest(".habit-card")) return;
        drag.current = { id: event.pointerId, x: event.clientX, scroll: event.currentTarget.scrollLeft, moved: false };
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.classList.add("dragging");
      }}
      onPointerMove={event => {
        const current = drag.current;
        if (!current || current.id !== event.pointerId) return;
        const delta = event.clientX - current.x;
        if (Math.abs(delta) > 5) current.moved = true;
        if (current.moved) event.currentTarget.scrollLeft = current.scroll - delta;
      }}
      onPointerUp={finishDrag} onPointerCancel={finishDrag}
      onClick={event => {
        if (!suppressed.current && !event.target.closest(".habit-card, button, a, input, select, textarea")) bridge.openSettings();
      }}>
      <div className="habit-carousel-track" id="todayHabits">
        {Array.from({ length: count }, (_, index) => <div className="habit-page" data-page={index} key={index} aria-label={bridge.pageLabel(index + 1, count)}>
          {ordered.slice(index * data.perPage, (index + 1) * data.perPage).map(habit => {
            const done = data.completed.includes(habit.id);
            const activate = () => { if (!suppressed.current && !data.locked) bridge.toggle(data.date, habit.id); };
            return <m.article key={habit.id} layout="position" layoutId={habit.id} initial={false}
              transition={{ layout: { duration: .33, ease: [.22, 1, .36, 1] } }}
              className={`habit-card ${done ? "completed" : ""} ${data.locked ? "future-locked" : ""}`}
              data-id={habit.id} role="button" tabIndex={data.locked ? -1 : 0} aria-pressed={done}
              aria-disabled={data.locked ? true : undefined} style={habit.style} onClick={activate}
              onKeyDown={event => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault(); activate();
              }}>
              <div className="habit-card-top"><span className="habit-icon" dangerouslySetInnerHTML={{ __html: habit.icon }} /><span className="habit-check">✓</span></div>
              <h3>{habit.name}</h3><p>{habit.target}</p>
              {habit.period && <span className="period-note">{habit.period}</span>}
            </m.article>;
          })}
        </div>)}
      </div>
    </m.div>
    <nav className="habit-carousel-nav" id="habitCarouselNav" aria-label={data.labels.carousel} hidden={count <= 1}>
      <button className="habit-carousel-arrow" id="previousHabitPage" type="button" aria-label={data.labels.previous} disabled={page === 0} onClick={() => go(page - 1)}>←</button>
      <div className="habit-carousel-pages" id="habitCarouselPages">{Array.from({ length: count }, (_, index) =>
        <button type="button" className={`habit-carousel-page ${index === page ? "active" : ""}`} data-page={index} key={index}
          aria-label={bridge.pageLabel(index + 1, count)} aria-current={index === page ? "page" : undefined} onClick={() => go(index)}><span /></button>)}</div>
      <span className="habit-carousel-status" id="habitCarouselStatus" aria-live="polite">{page + 1} / {count}</span>
      <button className="habit-carousel-arrow" id="nextHabitPage" type="button" aria-label={data.labels.next} disabled={page >= count - 1} onClick={() => go(page + 1)}>→</button>
    </nav>
  </LayoutGroup></LazyMotion></MotionConfig>;
}

createRoot(document.querySelector("#todayHabitCarousel")).render(<Foundations />);
