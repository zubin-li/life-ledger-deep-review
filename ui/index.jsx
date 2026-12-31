import React, { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { LayoutGroup, MotionConfig, LazyMotion, domLayout, m } from "motion/react";
import { createStore, orderedTodayHabits, sameToday } from "./store.js";

export function Foundations({ bridge, store }) {
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const ordered = orderedTodayHabits(data.habits, data.completed);
  const count = Math.max(1, Math.ceil(ordered.length / data.perPage));
  const [selectedPage, selectPage] = useState(0);
  const page = Math.min(selectedPage, count - 1);
  const viewport = useRef(null);
  const drag = useRef(null);
  const suppressed = useRef(false);
  // Page we are smooth-scrolling to. Mid-flight scroll events must not pull the page back (dots and
  // drag release used to bounce to page 1 in the Mac app); user input cancels the flight.
  const target = useRef(null);
  const go = (value, behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth") => {
    const next = Math.max(0, Math.min(value, count - 1));
    target.current = next;
    selectPage(next);
    viewport.current?.scrollTo({ left: viewport.current.clientWidth * next, behavior });
  };
  useLayoutEffect(() => {
    document.querySelector("#todayHabitCarousel").dataset.pageCount = String(count);
    viewport.current.scrollLeft = viewport.current.clientWidth * page;
    selectPage(page);
  }, [data, count, page]);
  const currentPage = useRef(page);
  currentPage.current = page;
  useLayoutEffect(() => {
    const node = viewport.current;
    const observer = new ResizeObserver(() => {
      if (node.clientWidth) node.scrollLeft = node.clientWidth * currentPage.current;
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const finishDrag = event => {
    if (!drag.current || drag.current.id !== event.pointerId) return;
    const node = event.currentTarget;
    suppressed.current = drag.current.moved;
    node.classList.remove("dragging");
    if (node.hasPointerCapture(event.pointerId)) node.releasePointerCapture(event.pointerId);
    const { moved, start, delta } = drag.current;
    drag.current = null;
    // A short flick is enough: past 40px the strip moves one page that way, else it settles back.
    go(moved && Math.abs(delta) > 40 ? start + (delta < 0 ? 1 : -1) : Math.round(node.scrollLeft / Math.max(1, node.clientWidth)));
    setTimeout(() => { suppressed.current = false; }, 0);
  };
  return <MotionConfig reducedMotion="user"><LazyMotion features={domLayout}><LayoutGroup id="daily-foundations">
    <m.div layoutScroll className="habit-carousel-viewport" id="todayHabitViewport" aria-label={data.labels.carousel} tabIndex={0} ref={viewport}
      onScroll={event => {
        const node = event.currentTarget;
        if (!node.clientWidth) return;
        if (target.current !== null) {
          if (Math.abs(node.scrollLeft - node.clientWidth * target.current) < 2) target.current = null;
          return;
        }
        selectPage(Math.max(0, Math.min(Math.round(node.scrollLeft / node.clientWidth), count - 1)));
      }}
      onWheel={() => { target.current = null; }}
      onKeyDown={event => {
        if (!["ArrowLeft", "ArrowRight"].includes(event.key) || event.target.closest(".habit-card")) return;
        event.preventDefault();
        go(page + (event.key === "ArrowRight" ? 1 : -1));
      }}
      onPointerDown={event => {
        // Mouse drag pages the strip from anywhere, cards included (the Mac app has no touch swipe).
        // Capture waits for a real move, so a plain click still lands on the card and toggles it.
        target.current = null;
        if (event.pointerType !== "mouse" || event.button !== 0 || event.target.closest("button, a, input, select, textarea")) return;
        drag.current = { id: event.pointerId, x: event.clientX, scroll: event.currentTarget.scrollLeft, start: page, delta: 0, moved: false };
      }}
      onPointerMove={event => {
        const current = drag.current;
        if (!current || current.id !== event.pointerId) return;
        if (!event.buttons) { drag.current = null; return; }
        const delta = current.delta = event.clientX - current.x;
        if (!current.moved && Math.abs(delta) > 5) {
          current.moved = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.classList.add("dragging");
          getSelection()?.removeAllRanges();
        }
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
              data-react-owned="" className={`habit-card ${data.motion ? "apple-interactive apple-tilt" : ""} ${done ? "completed" : ""} ${data.locked ? "future-locked" : ""}`}
              data-id={habit.id} role="button" tabIndex={data.locked ? -1 : 0} aria-pressed={done}
              aria-disabled={data.locked ? true : undefined} style={habit.style} onClick={activate}
              onKeyDown={event => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault(); activate();
              }}>
              {data.motion && <span className="pointer-aura" aria-hidden="true" />}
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

export function mountToday(bridge, host = document.querySelector("#todayHabitCarousel")) {
  if (!host) return;
  host.dataset.reactOwned = "";
  const store = createStore(bridge.read, sameToday);
  const root = createRoot(host);
  root.render(<Foundations bridge={bridge} store={store} />);
  return { notify: store.notify, unmount: () => root.unmount() };
}
export { mountWeek } from "./week.jsx";
export { mountReview } from "./review.jsx";
