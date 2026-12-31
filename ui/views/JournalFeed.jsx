// Timeline page, "Daily / Weekly / Yearly" journal feed (plus the Year stats page): header (kicker, title, reflection streak), the feed
// of written entries with their photos, the month filter's "All months" button and "Read further back".
// The old timeline renderer calls LifeLedgerViews.journalFeed(version) where it used to build the feed HTML;
// loadJournalFeed gathers the entries (the daily feed waits for the month's photos) and publishes them here.
import { pageState } from "../page.js";
import React, { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { cssVars, readData } from "../data-store.js";
import { HairlineEmpty } from "../kit/HairlineEmpty.jsx";
import { parseDate, isoDate, weekDatesFromKey } from "../../core/model.js";
import { languageText } from "../i18n.js";
import { switchToView } from "../boot.js";
import { openDrawer } from "./DayDrawer.jsx";
import { moodCalendarIcon, moodCalendarClass } from "../calendar-review.js";
import { moodLabel } from "../page-language.js";
import { renderTimeline } from "../page-render.js";
import { formatWeekRange } from "../habit-model.js";
import { goTodayJournal, formatLocalizedDate, feedMoodClass, openWeekFromTimeline, finishJournalFeedFilterMotion, pulseJournalFeedFilter, dominantMoodBetween, journalMonths } from "../week-journal.js";
import { mergeDemoTimelinePhotos } from "../demo.js";
import { observeScrollReveal } from "../motion.js";
import { frameStyle } from "../photo-memories.js";
import { YearStats, YearText, yearList } from "./YearReview.jsx";
import { setJournalMode } from "../journal.js";

// header: what the page heading shows now; list: the entries on screen (kept while the next daily feed loads);
// pending: null, "skeleton" (nothing worth keeping on screen) or "stale" (old entries under a veil).
let feed = { header: null, list: null, pending: null, painted: false };
const listeners = new Set();
const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
const read = () => feed;
function publish(patch) {
  feed = { ...feed, ...patch };
  flushSync(() => listeners.forEach(listener => listener()));
}
const useFeed = () => useSyncExternalStore(subscribe, read, read);

const dayLabel = date => formatLocalizedDate(parseDate(date), { weekday: "short", month: "long", day: "numeric", year: "numeric" });

function collectEntries(mode, month) {
  const data = readData();
  let entries;
  // Yearly: every year, written or not (a year without words still gets its open writing box), newest first.
  if (mode === "years") {
    return yearList(data).map(year => {
      const from = `${year}-01-01`, to = `${year}-12-31`;
      return { key: String(year), from, to, text: data.reviews?.[String(year)] || "", mood: dominantMoodBetween(from, to), label: t(`${year} 年`, String(year), String(year)) };
    });
  }
  if (mode === "weeks") {
    entries = Object.keys(data.weeklyOutputs || {})
      .filter(key => /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/.test(key))
      .map(key => {
        const { monday, sunday } = weekDatesFromKey(key);
        const from = isoDate(monday), to = isoDate(sunday);
        return { key, from, to, text: data.weeklyOutputs?.[key] || "", mood: dominantMoodBetween(from, to), label: formatWeekRange(key) };
      });
  } else {
    entries = Object.entries(data.logs || {}).filter(([, log]) => String(log.note || log.moodReason || "").trim())
      .map(([date, log]) => ({ key: date, from: date, to: date, text: log.note || log.moodReason || "", mood: log.mood, label: dayLabel(date) }));
  }
  return entries.filter(e => String(e.text).trim() || String(e.extra || "").trim())
    .filter(e => !month || (e.from.slice(0, 7) <= month && e.to.slice(0, 7) >= month))
    .sort((a, b) => b.from.localeCompare(a.from));
}

export async function loadJournalFeed(version) {
  const select = document.querySelector("#journalMonthFilter");
  if (select.value && !journalMonths().includes(select.value)) select.value = "";
  const mode = pageState.journalMode, month = document.querySelector("#journalMonthFilter").value;
  if (mode === "yearstats") { publish({ header: { mode, month: "", streak: 0, lang: pageState.currentLang }, pending: null, painted: true, list: { version, mode, month: "", visible: [], photos: [], hasMore: false } }); return; }
  const daily = mode === "timeline";
  const streak = daily ? (window.LifeLedgerAnalytics?.reflectionStreak?.(readData().logs, isoDate(new Date())) || 0) : 0;
  const header = { mode, month, streak, lang: pageState.currentLang };
  let entries = collectEntries(mode, month);
  let photos = [], photoError = false;
  // Only the daily feed fetches the month's photos up front. Weekly photos load on request; monthly reviews
  // never repeat daily media.
  if (daily) {
    const keep = feed.painted && feed.list && pageState.journalFeedFilterEntering;
    publish({ header, pending: keep ? "stale" : "skeleton" });
    const from = month ? `${month}-01` : "1970-01-01";
    const to = month ? isoDate(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0, 12)) : [isoDate(new Date()), entries[0]?.to || ""].sort().at(-1);
    try { photos = await pageState.photoMemories?.listRange(from, to) || []; } catch { photoError = true; }
    photos = mergeDemoTimelinePhotos(photos, from, to);
    if (version !== pageState.timelineRenderVersion) return;
    photos.forEach(photo => {
      if (!entries.some(e => e.key === photo.date)) entries.push({ key: photo.date, from: photo.date, to: photo.date, text: "", label: dayLabel(photo.date) });
    });
    entries.sort((a, b) => b.from.localeCompare(a.from));
  }
  const visible = entries.slice(0, pageState.journalVisibleCount);
  publish({
    header, pending: null, painted: true,
    list: { version, mode, month, visible, photos, photoError, appendFrom: pageState.journalFeedRevealFrom, hasMore: entries.length > visible.length },
  });
}

const t = (...args) => languageText(...args);

export function JournalFeedHeading() {
  const { header } = useFeed();
  if (!header) return (<><span className="kicker" id="journalFeedKicker"></span><h2 id="journalFeedTitle"></h2><p id="journalFeedDescription"></p></>);
  if (header.mode === "yearstats") return (
    <>
      <span className="kicker" id="journalFeedKicker">{t("一年，用数字看", "THE YEAR, IN NUMBERS", "DAS JAHR IN ZAHLEN")}</span>
      <h2 id="journalFeedTitle">{t("年度统计", "Year stats", "Jahreszahlen")}</h2>
      <p id="journalFeedDescription">{t("这一年记录下来的天数、习惯、支出、健康和心情。", "Days logged, habits, spending, health and mood for one year.", "Erfasste Tage, Gewohnheiten, Ausgaben, Gesundheit und Stimmung eines Jahres.")}</p>
    </>
  );
  const words = header.mode === "weeks" ? t("周度", "Weekly", "Wöchentlich") : header.mode === "years" ? t("年度", "Yearly", "Jährlich") : t("日度", "Daily", "Täglich");
  return (
    <>
      <span className="kicker" id="journalFeedKicker">{t("留下来的，都是生活", "LIFE, IN YOUR OWN WORDS", "DAS LEBEN, IN EIGENEN WORTEN")}</span>
      <h2 id="journalFeedTitle">{t(`${words}时间轴`, `${words} timeline`, `${words}e Zeitleiste`)}</h2>
      <p id="journalFeedDescription">
        {t("沿着时间向下读。文字在前，照片是偶尔的注脚。", "Read down through time. Your words lead; photos are little footnotes.", "Durch die Zeit nach unten lesen. Worte zuerst, Fotos als kleine Fußnoten.")}
        {header.streak >= 2 && (
          <p className="journal-feed-streak" role="status">{t(`连续 ${header.streak} 天有记录`, `${header.streak}-day reflection streak`, `${header.streak} Tage in Folge notiert`)}</p>
        )}
      </p>
    </>
  );
}

export function JournalMonthFilterLabel() {
  const { header } = useFeed();
  return <label htmlFor="journalMonthFilter" id="journalMonthFilterLabel">{header ? t("定位月份", "Go to month", "Monat wählen") : "Month"}</label>;
}

function showAllMonths() {
  document.querySelector("#journalMonthFilter").value = "";
  pageState.journalVisibleCount = 24;
  pulseJournalFeedFilter();
  void renderTimeline();
}
function loadMore() {
  pageState.journalFeedRevealFrom = pageState.journalVisibleCount;
  pageState.journalVisibleCount += 24;
  void renderTimeline();
}

export function JournalAllMonths() {
  const { header } = useFeed();
  return <button type="button" id="journalAllMonths" className="text-button" onClick={showAllMonths} hidden disabled={header ? !header.month : undefined}>{header ? t("全部月份", "All months", "Alle Monate") : "All months"}</button>;
}

export function JournalLoadMore() {
  const { list } = useFeed();
  return <button type="button" id="journalLoadMore" className="secondary-button" onClick={loadMore} hidden={!list?.hasMore}>{list ? t("继续向前翻", "Read further back", "Weiter zurücklesen") : "Load more"}</button>;
}

export function JournalFeed() {
  const { list, pending, painted } = useFeed();
  const host = useRef(null);
  useLayoutEffect(() => {
    if (!list || pending) return;
    if (list.mode === "yearstats") return;
    document.querySelector("#journalFeedPane")?.classList.toggle("journal-feed-pane--empty", !list.visible.length);
    finishJournalFeedFilterMotion();
    pageState.journalFeedRevealFrom = 0;
    observeScrollReveal(host.current);
  }, [list, pending]);
  if (list?.mode === "yearstats") return <div id="journalFeed" className="ll-paint-host ll-paint-host--ready"><YearStats /></div>;
  const ready = painted && pending !== "skeleton";
  const className = `ll-paint-host${ready ? " ll-paint-host--ready" : ""}${pending === "stale" ? " ll-paint-host--stale" : ""}`;
  return (
    <div id="journalFeed" className={className} aria-live="polite" data-feed-motion={list?.appendFrom > 0 && pending !== "skeleton" ? "append" : undefined} ref={host}>
      {pending === "skeleton" ? <div className="ll-skeleton ll-skeleton--feed" aria-hidden="true"></div> : list && <FeedEntries list={list} />}
      {pending === "stale" && <div className="ll-stale-veil" aria-hidden="true"><span className="ll-skeleton ll-skeleton--feed-stale"></span></div>}
    </div>
  );
}

function FeedEntries({ list }) {
  const { mode, month, visible, photos, photoError, appendFrom, version } = list;
  return (
    <>
      {photoError && <p role="status">{t("照片暂时无法读取，文字仍可浏览。", "Photos could not be loaded. Your writing is still available.", "Fotos konnten nicht geladen werden. Die Texte sind weiterhin verfügbar.")}</p>}
      {visible.length
        ? visible.map((entry, index) => (
          // Keyed per render: every feed render starts collapsed and re-runs the scroll reveal, as before.
          // Years are keyed by year only: a redraw keeps the box being written in.
          <FeedEntry key={mode === "years" ? entry.key : `${version}:${entry.key}`} entry={entry} mode={mode} appended={appendFrom > 0 && index >= appendFrom} images={photos.filter(p => p.date === entry.key)} />
        ))
        : <FeedEmpty mode={mode} month={month} />}
    </>
  );
}

function journalBlocks(text) {
  return String(text).split(/\n\s*\n/).map((block, i) => /^#{1,6}\s/.test(block)
    ? <h3 key={i}>{block.replace(/^#{1,6}\s*/, "")}</h3>
    : <p key={i}>{block}</p>);
}

function openEntry(mode, key) {
  if (mode === "weeks") return openWeekFromTimeline(key);
  if (mode === "years") { pageState.yearStatsYear = Number(key); return setJournalMode("yearstats"); }
  return openDrawer(key);
}

function FeedEntry({ entry, mode, appended, images }) {
  const extra = entry.extra && entry.extra !== entry.text ? journalBlocks(entry.extra) : null;
  return (
    <article className={`journal-feed-entry ll-scroll-reveal${appended ? " journal-feed-entry--append" : ""}`} data-key={entry.key}>
      <div className="feed-date">
        <time dateTime={entry.from}>{entry.key}</time>
        <span className={`feed-axis-dot ${feedMoodClass(entry.mood)}`} data-mood={entry.mood || undefined} aria-hidden="true"></span>
      </div>
      <section className="feed-paper">
        <header>
          <h3>{entry.label}</h3>
          {entry.mood && <span className={`feed-mood ${moodCalendarClass(entry.mood)}`} aria-label={moodLabel(entry.mood)} dangerouslySetInnerHTML={{ __html: moodCalendarIcon(entry.mood) }}></span>}
        </header>
        {mode === "years" ? <YearText year={entry.key} /> : <ClampedBody>{journalBlocks(entry.text)}{extra}</ClampedBody>}
        {images.length > 0 && (
          <div className="feed-photo-list">
            {images.map(photo => (
              <button type="button" data-feed-day={photo.date} aria-label={entry.label} key={photo.id || photo.url} onClick={() => openDrawer(photo.date)}>
                <img style={cssVars(frameStyle(photo))} src={photo.url} loading="lazy" alt="" />
              </button>
            ))}
          </div>
        )}
        {mode === "weeks" && <WeekPhotos from={entry.from} to={entry.to} />}
        <footer><button className="text-button" type="button" data-feed-open={entry.key} onClick={() => openEntry(mode, entry.key)}>{mode === "years" ? t("看这一年的统计 →", "This year's numbers →", "Zahlen dieses Jahres →") : t("打开记录 →", "Open entry →", "Eintrag öffnen →")}</button></footer>
      </section>
    </article>
  );
}

// Long entries are clamped; "Expand" shows only when the text overflows the clamp (measured after paint).
function ClampedBody({ children }) {
  const body = useRef(null);
  const [overflows, setOverflows] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => {
      const el = body.current;
      if (el) setOverflows(el.scrollHeight > el.clientHeight + 4);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <>
      <div className={`archive-writing feed-body-clamp${open ? " is-expanded" : ""}`} data-feed-body="" ref={body}>{children}</div>
      <button type="button" className="text-button feed-body-expand" data-feed-expand="" hidden={!overflows} onClick={() => setOpen(value => !value)}>
        {open ? t("收起", "Collapse", "Einklappen") : t("展开", "Expand", "Ausklappen")}
      </button>
    </>
  );
}

// "Photos from this week" loads that week's photos the first time it is opened.
function WeekPhotos({ from, to }) {
  const [photos, setPhotos] = useState(null); // null = not loaded, "loading", "error" or a list
  const toggle = async event => {
    if (!event.currentTarget.open || (photos && photos !== "error")) return;
    setPhotos("loading");
    try {
      setPhotos(mergeDemoTimelinePhotos(await pageState.photoMemories?.listRange(from, to) || [], from, to));
    } catch {
      setPhotos("error");
    }
  };
  let content = null;
  if (photos === "loading") content = t("读取照片…", "Loading photos…", "Fotos werden geladen…");
  else if (photos === "error") content = t("读取失败。收起后重试。", "Could not load. Close and reopen to retry.", "Laden fehlgeschlagen. Schließen und erneut öffnen.");
  else if (Array.isArray(photos)) {
    content = photos.length
      ? photos.map(photo => (
        <button type="button" data-date={photo.date} aria-label={photo.date} key={photo.id || photo.url} onClick={() => openDrawer(photo.date)}>
          <img src={photo.url} alt="" loading="lazy" />
          <span>{formatLocalizedDate(parseDate(photo.date), { month: "short", day: "numeric" })}</span>
        </button>
      ))
      : t("这一周没有照片。", "No photos this week.", "Keine Fotos in dieser Woche.");
  }
  return (
    <details className="feed-week-photos" data-from={from} data-to={to} onToggle={toggle}>
      <summary>{t("看看这一周的照片", "Photos from this week", "Fotos dieser Woche")}</summary>
      <div className="feed-photo-list">{content}</div>
    </details>
  );
}

function FeedEmpty({ mode, month }) {
  if (month) {
    return (
      <div className="journal-feed-filter-quiet ll-polished" role="status">
        <HairlineEmpty asset="./assets/hairline/search-empty.svg" title={t("这个月没有记录", "Nothing this month", "Nichts in diesem Monat")}
          help={t("试试「全部月份」，或换一个月看看。", "Try All months, or pick another month.", "„Alle Monate“ wählen oder einen anderen Monat.")} />
      </div>
    );
  }
  return (
    <div className="feed-empty ll-polished">
      <HairlineEmpty asset="./assets/hairline/empty-journal.svg" title={t("这里，留给以后的回看", "Room for the next chapter", "Platz für das nächste Kapitel")}
        help={t("这个范围还没有文字或照片。先在今天写下一段复盘吧。", "No writing or photos here yet. Start with today's reflection.", "Noch keine Texte oder Fotos. Beginne mit der heutigen Reflexion.")} />
      {mode === "timeline" && <button type="button" className="primary-button" id="journalEmptyWriteToday" onClick={goTodayJournal}>{t("去写今日复盘", "Write today's reflection", "Heutige Reflexion schreiben")}</button>}
      {mode === "weeks" && <button type="button" className="primary-button" id="journalEmptyOpenWeek" onClick={() => switchToView("week")}>{t("打开本周视图", "Open this week", "Diese Woche öffnen")}</button>}
    </div>
  );
}

globalThis.LifeLedgerViews = { ...globalThis.LifeLedgerViews, journalFeed: loadJournalFeed };
