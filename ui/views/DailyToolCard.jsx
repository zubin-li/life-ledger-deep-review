// Today page, lower right: the Reflection / Focus card (two pages side by side, switched by tabs, dots, arrow
// keys or a horizontal swipe), the larger writing window for the day note, and the mood-note dialog.
// The focus page's inner markup is still filled by the focus-timer script (ui/legacy/20-focus-timer.js), so it
// stays static here. Old code switches pages through setDailyToolPage(page) and opens the mood note through
// openMoodReasonDialog(date, mood); renderHomeJournal repaints "homeJournal".
/* global selectedPlanningDate, getLog, isFutureDate, isoDate, parseDate, formatDateChip, tr, languageText,
   moodLabel, moodCalendarIcon, dictateInto, photoMemories, renderAll, renderDrawer, showToast, hostedCloudMode */
import React, { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { dataReady, updateData, useViewTick } from "../data-store.js";
import { L, T, useLang } from "../kit/T.jsx";

const restart = (el, cls, ms) => el && globalThis.LifeLedgerInteraction?.restartClass(el, cls, ms);
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Which page shows, shared by the card and the old callers.
let toolPage = "journal";
const pageListeners = new Set();
const subscribePage = listener => { pageListeners.add(listener); return () => pageListeners.delete(listener); };
const showPage = page => { if (page !== toolPage) { toolPage = page; pageListeners.forEach(listener => listener()); } };
export function setDailyToolPage(page, options = {}) {
  showPage(page === "focus" ? "focus" : "journal");
  const viewport = document.querySelector("#dailyToolViewport");
  if (!viewport) return;
  const left = toolPage === "focus" ? viewport.clientWidth : 0;
  if (typeof viewport.scrollTo === "function") viewport.scrollTo({ left, behavior: options.smooth === false ? "auto" : "smooth" });
  else viewport.scrollLeft = left;
}
globalThis.LifeLedgerDailyTool = { setPage: setDailyToolPage, page: () => toolPage };
globalThis.setDailyToolPage = setDailyToolPage;

const ICON_JOURNAL = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5" /></svg>;
const ICON_FOCUS = <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>;
const ICON_MIC = <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>;

function JournalPage({ page, live }) {
  useViewTick("dayPlan");
  useViewTick("homeJournal");
  useLang();
  const section = useRef(null), note = useRef(null), popout = useRef(null), dictate = useRef(null), badge = useRef(null);
  const date = live ? selectedPlanningDate : "";
  const future = live && isFutureDate(date);
  const s = (key, fallback) => (live ? tr(key) : fallback);
  const dictateLabel = live ? languageText("语音记录", "Dictate", "Diktieren") : "Dictate";
  const openLabel = live ? languageText("展开查看全文", "Open larger", "Größer öffnen") : "Open in a larger window";
  useLayoutEffect(() => {
    if (!live) return;
    note.current.value = getLog(date).note || "";
    note.current.disabled = future;
    section.current.classList.toggle("future-locked", future);
  });
  useEffect(() => {
    const field = note.current;
    let pulse = 0;
    const overflow = () => {
      const over = field.scrollHeight > field.clientHeight + 2;
      field.classList.toggle("is-overflowing", over);
      popout.current.classList.toggle("is-hinting", over);
    };
    const input = () => {
      overflow();
      if (isFutureDate(selectedPlanningDate)) return;
      const day = selectedPlanningDate, text = field.value;
      updateData(data => { data.logs[day] = { ...getLog(day), note: text }; });
      clearTimeout(pulse);
      pulse = setTimeout(() => restart(badge.current, "is-saved", 900), 380);
    };
    const blur = () => { field.scrollTop = 0; overflow(); };
    const observer = new ResizeObserver(overflow);
    observer.observe(field);
    field.addEventListener("input", input);
    field.addEventListener("blur", blur);
    window.addEventListener("life-ledger-rendered", overflow);
    return () => {
      clearTimeout(pulse);
      observer.disconnect();
      field.removeEventListener("input", input);
      field.removeEventListener("blur", blur);
      window.removeEventListener("life-ledger-rendered", overflow);
    };
  }, []);
  // The hosted voice button (transcribe + refine, shown by initVoiceReflection) replaces the plain mic.
  const hostedVoice = live && hostedCloudMode;
  return (
    <section className="daily-tool-page daily-journal-card" id="journalToolPanel" role="tabpanel" aria-labelledby="journalToolTab" ref={section}
      aria-hidden={String(page !== "journal")} inert={page !== "journal"}>
      <div className="daily-goals-heading">
        <div>
          <span className="kicker"><T k="journal.kicker">{"JOURNAL & EVENTS"}</T></span>
          <h3><T k="journal.title">{"Daily Reflection"}</T></h3>
          <p><T k="journal.desc">{"Capture what happened, what moved, and what matters."}</T></p>
          <small id="journalPlanDate">{live ? formatDateChip(parseDate(date)) : ""}</small>
        </div>
        <div className="journal-heading-actions">
          <button className="voice-reflection-button" id="voiceReflectionButton" type="button" hidden>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="8" y="3" width="8" height="12" rx="4" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
            </svg>
            {" "}
            <span>{"Quick record"}</span>
          </button>
          {" "}
          <button className="journal-icon-button" id="journalDictate" type="button" ref={dictate} hidden={hostedVoice || undefined}
            aria-label={dictateLabel} title={live ? dictateLabel : undefined} onClick={() => dictateInto(note.current, dictate.current)}>
            {ICON_MIC}
          </button>
          {" "}
          <button className="journal-icon-button" id="journalPopoutButton" type="button" ref={popout}
            aria-label={openLabel} title={live ? openLabel : undefined} onClick={openJournalPopout}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
            </svg>
          </button>
          {" "}
          <span className="autosave" id="homeJournalSave" ref={badge}><T k="journal.autosaved">{"● autosaved"}</T></span>
        </div>
      </div>
      {" "}
      <textarea id="homeDayNote" ref={note}
        placeholder={s("journal.placeholder", "What happened today? What moved forward? What is worth remembering?")} />
      {" "}
      <p className="journal-availability" id="journalAvailability">{future ? tr("journal.futureLocked") : ""}</p>
    </section>
  );
}

export function DailyToolCard() {
  useViewTick("today");
  const live = dataReady();
  const page = useSyncExternalStore(subscribePage, () => toolPage, () => "journal");
  useLang();
  const frame = useRef(0);
  const s = (key, fallback) => (live ? tr(key) : fallback);
  const tab = (id, label) => ({
    className: page === id ? "active" : undefined, "aria-selected": String(page === id),
    "aria-label": live ? tr(id === "journal" ? "journal.showReflection" : "journal.showFocus") : undefined,
    onClick: () => setDailyToolPage(id),
  });
  const dot = id => ({
    className: page === id ? "active" : undefined, "aria-current": live ? String(page === id) : undefined,
    "aria-label": s(id === "journal" ? "journal.showReflection" : "journal.showFocus", id === "journal" ? "Show reflection" : "Show focus"),
    onClick: () => setDailyToolPage(id),
  });
  return (
    <article className="daily-goals-card daily-tool-card" data-tool-page={live ? page : undefined}>
      <header className="daily-tool-header">
        <div className="daily-tool-tabs" id="dailyToolTabs" role="tablist" aria-label={s("journal.switchAria", "Reflection and focus")}>
          <button id="journalToolTab" type="button" role="tab" aria-controls="journalToolPanel" data-daily-tool="journal" {...tab("journal")}>
            {ICON_JOURNAL}
            {" "}
            <span><T k="journal.tabReflection">{"Reflection"}</T></span>
          </button>
          {" "}
          <button id="focusToolTab" type="button" role="tab" aria-controls="focusToolPanel" data-daily-tool="focus" {...tab("focus")}>
            {ICON_FOCUS}
            {" "}
            <span><T k="journal.tabFocus">{"Focus"}</T></span>
          </button>
        </div>
        {" "}
        <button className="focus-mini-status" id="focusMiniStatus" type="button" hidden onClick={() => setDailyToolPage("focus")}>
          <span className="focus-mini-pulse" aria-hidden="true"></span>
          {" "}
          <strong id="focusMiniTime">{"25:00"}</strong>
          {" "}
          <small id="focusMiniLabel">{"Focus"}</small>
        </button>
      </header>
      <div className="daily-tool-viewport" id="dailyToolViewport" tabIndex="0"
        onScroll={event => {
          const viewport = event.currentTarget;
          cancelAnimationFrame(frame.current);
          frame.current = requestAnimationFrame(() => {
            if (viewport.clientWidth) showPage(viewport.scrollLeft >= viewport.clientWidth / 2 ? "focus" : "journal");
          });
        }}
        onKeyDown={event => {
          if (event.target !== event.currentTarget || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
          event.preventDefault();
          setDailyToolPage(event.key === "ArrowRight" ? "focus" : "journal");
        }}>
        <div className="daily-tool-track">
          <JournalPage page={page} live={live} />
          <FocusPage page={page} />
        </div>
      </div>
      <nav className="daily-tool-pagination" aria-label={s("journal.switchAria", "Switch reflection or focus")}>
        <button type="button" data-daily-tool-page="journal" {...dot("journal")}>
          <span></span>
        </button>
        {" "}
        <button type="button" data-daily-tool-page="focus" {...dot("focus")}>
          <span></span>
        </button>
      </nav>
    </article>
  );
}

// Static: ui/legacy/20-focus-timer.js fills it.
function FocusPage({ page }) {
  return (
    <section className="daily-tool-page daily-focus-page" id="focusToolPanel" role="tabpanel" aria-labelledby="focusToolTab"
      aria-hidden={String(page !== "focus")} inert={page !== "focus"}>
      <FocusOverview />
    </section>
  );
}
function FocusOverview() {
  return (
    <div className="focus-overview-card" id="focusOverview" aria-labelledby="focusOverviewTitle">
      <div className="focus-overview-copy">
        <span className="kicker" id="focusOverviewKicker"><T k="focus.kicker">{"FOCUS"}</T></span>
        {" "}
        <h2 id="focusOverviewTitle"><T k="focus.overviewTitle">{"Focus Time"}</T></h2>
        <p id="focusOverviewHint"><T k="focus.overviewHint">{"Choose one thing. Give it your full attention."}</T></p>
        <p className="focus-today-summary" id="focusTodaySummary">{"0 min focused today"}</p>
        <div className="focus-today-breakdown" id="focusTodayBreakdown" hidden></div>
        <div className="focus-quick-settings">
          <div className="focus-quick-presets" id="focusQuickPresets" role="group" aria-label="Quick timer length">
            <button type="button" data-quick-focus-preset="classic">{"25"}</button>
            {" "}
            <button type="button" data-quick-focus-preset="deep">{"50"}</button>
          </div>
          {" "}
          <span id="focusPresetSummary">{"25 min focus · 5 min break"}</span>
          {" "}
          <button className="focus-settings-button" id="openFocusTimer" type="button" aria-label="Focus settings">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="8" cy="17" r="2" />
            </svg>
            {" "}
            <span id="focusSettingsLabel"><T k="focus.settings">{"Settings"}</T></span>
          </button>
        </div>
      </div>
      <div className="focus-inline-timer" id="focusInlineTimer" style={{ "--focus-inline-progress": "0" }}>
        <span className="focus-inline-ring" aria-hidden="true">
          <i></i>
        </span>
        {" "}
        <div className="focus-inline-copy">
          <span id="focusInlinePhase">{"Ready"}</span>
          {" "}
          <strong id="focusInlineTime">{"25:00"}</strong>
          {" "}
          <small id="focusInlineLabel">{"Open focus"}</small>
        </div>
        <div className="focus-inline-actions">
          <button className="primary-button" id="focusQuickPrimary" type="button">{"Start focus"}</button>
          {" "}
          <button className="secondary-button" id="focusQuickFinish" type="button" hidden>{"Finish"}</button>
          {" "}
          <button className="text-button" id="focusQuickSkip" type="button" hidden>{"Skip break"}</button>
        </div>
      </div>
    </div>
  );
}

// Larger window for the day note: edits flow straight into the card's field (and from there into the log).
function openJournalPopout() {
  const note = document.querySelector("#homeDayNote"), dialog = document.querySelector("#journalPopout"), big = document.querySelector("#journalPopoutText");
  big.value = note.value; big.disabled = note.disabled; big.placeholder = note.placeholder;
  document.querySelector("#journalPopoutDate").textContent = formatDateChip(parseDate(selectedPlanningDate));
  dialog.showModal();
  if (!big.disabled) { big.focus(); big.setSelectionRange(big.value.length, big.value.length); }
}

export function JournalPopout() {
  useViewTick("today");
  useLang();
  const live = dataReady();
  const dialog = useRef(null), big = useRef(null), dictate = useRef(null);
  const label = live ? languageText("语音记录", "Dictate", "Diktieren") : "Dictate";
  useEffect(() => {
    const field = big.current, node = dialog.current;
    const input = () => {
      const note = document.querySelector("#homeDayNote");
      note.value = field.value;
      note.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const close = () => { dictate.current.recognition?.stop(); globalThis.LifeLedgerViews.render("homeJournal"); };
    field.addEventListener("input", input);
    node.addEventListener("close", close);
    return () => { field.removeEventListener("input", input); node.removeEventListener("close", close); };
  }, []);
  return (
    <dialog id="journalPopout" className="journal-popout" aria-labelledby="journalPopoutTitle" ref={dialog}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <form method="dialog" className="journal-popout-shell">
        <header>
          <div>
            <span className="kicker" id="journalPopoutKicker"><L zh="每日复盘" en="JOURNAL" de="TAGEBUCH">{"JOURNAL"}</L></span>
            <h2 id="journalPopoutTitle"><T k="journal.title">{"每日复盘"}</T></h2>
            <small id="journalPopoutDate"></small>
          </div>
          <div className="journal-popout-actions">
            <button className="journal-icon-button" id="journalPopoutDictate" type="button" ref={dictate}
              aria-label={label} title={live ? label : undefined} onClick={() => dictateInto(big.current, dictate.current)}>
              {ICON_MIC}
            </button>
            {" "}
            <button className="primary-button" id="journalPopoutDone" type="submit"><L zh="完成" en="Done" de="Fertig">{"完成"}</L></button>
          </div>
        </header>
        {" "}
        <textarea id="journalPopoutText" ref={big} />
      </form>
    </dialog>
  );
}

// Mood note: "why did today feel like this?", plus up to three day photos (photo-memories.js owns that part).
let pending = null; // { date, mood } while the dialog is open; the last one stays drawn while it fades out
let shown = null;
const pendingListeners = new Set();
const subscribePending = listener => { pendingListeners.add(listener); return () => pendingListeners.delete(listener); };
const setPending = next => { pending = next; if (next) shown = next; pendingListeners.forEach(listener => listener()); };

export function openMoodReasonDialog(date, mood) {
  if (!mood || isFutureDate(date)) return;
  setPending({ date, mood });
  const log = getLog(date);
  const text = document.querySelector("#moodReasonText");
  text.value = log.mood === mood ? log.moodReason || "" : "";
  void photoMemories?.load(date);
  document.querySelector("#moodReasonDialog").showModal();
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) setTimeout(() => text.focus({ preventScroll: true }), 60);
}
globalThis.openMoodReasonDialog = openMoodReasonDialog;
function closeMoodReasonDialog() {
  const dialog = document.querySelector("#moodReasonDialog");
  if (dialog.open) dialog.close();
  setPending(null);
}

const PHOTO_ICON = <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="3" /><circle cx="9" cy="11" r="2" /><path d="m5 18 5-4 3 2 3-3 3 5" /></svg>;
// Static: public/photo-memories.js fills and shows it.
function MoodPhotos() {
  return (
    <section className="mood-photo-section" id="moodPhotoSection" hidden>
      <div className="mood-photo-heading">
        <div>
          <strong id="moodPhotoTitle">{"照片记忆"}</strong>
          <small id="moodPhotoHelp">{"为这一天留下最多三张私人照片。"}</small>
        </div>
        <span id="moodPhotoCount">{"0 / 3"}</span>
      </div>
      <div className="mood-photo-list" id="moodPhotoList"></div>
      {" "}
      <button className="mood-photo-add" id="moodPhotoAdd" type="button">
        {PHOTO_ICON}
        <span>{"添加照片"}</span>
      </button>
      {" "}
      <input id="moodPhotoInput" type="file" accept="image/*" hidden />
      {" "}
      <p className="mood-photo-status" id="moodPhotoStatus" role="status" hidden></p>
    </section>
  );
}

export function MoodReasonDialog() {
  useViewTick("today");
  useLang();
  const live = dataReady();
  const open = useSyncExternalStore(subscribePending, () => shown, () => null);
  const mood = open?.mood || "平静";
  const text = useRef(null);
  const kind = mood === "低落" ? "low" : mood === "平静" ? "calm" : "good";
  const save = event => {
    event.preventDefault();
    if (!pending) return;
    const { date, mood: picked } = pending, reason = text.current.value.trim();
    updateData(data => { data.logs[date] = { ...getLog(date), mood: picked, moodReason: reason }; });
    closeMoodReasonDialog();
    renderAll();
    if (document.querySelector("#dayDrawer").classList.contains("open")) renderDrawer();
    showToast(tr("toast.moodReason"));
  };
  return (
    <dialog id="moodReasonDialog" className="mood-reason-dialog" onCancel={event => { event.preventDefault(); closeMoodReasonDialog(); }}>
      <form method="dialog" id="moodReasonForm" onSubmit={save}>
        <header>
          <div>
            <span className="kicker" id="moodReasonKicker"><T k="moodReason.kicker">{"MOOD NOTE"}</T></span>
            <h2 id="moodReasonTitle">{live ? tr("moodReason.title", { mood: moodLabel(mood) }) : "为什么今天感觉很好？"}</h2>
          </div>
          <button className="icon-button close-mood-reason" type="button" aria-label={live ? tr("moodReason.close") : "关闭"} onClick={closeMoodReasonDialog}>{"×"}</button>
        </header>
        <div className="mood-reason-body">
          <div className="mood-reason-selection">
            {open
              ? <span id="moodReasonIcon" aria-hidden="true" data-mood={kind} dangerouslySetInnerHTML={{ __html: moodCalendarIcon(mood) }} />
              : <span id="moodReasonIcon" aria-hidden="true">{"☀"}</span>}
            <div>
              <strong id="moodReasonMood">{open ? moodLabel(mood) : "很好"}</strong>
              <small id="moodReasonDate">{open ? formatDateChip(parseDate(open.date)) : ""}</small>
            </div>
          </div>
          <p id="moodReasonHelp"><T k="moodReason.help">{"这完全是可选的。留下一句话，未来回看时会更容易理解这一天。"}</T></p>
          {" "}
          <label htmlFor="moodReasonText">
            <span id="moodReasonLabel"><T k="moodReason.label">{"今天为什么会有这样的感受？"}</T></span>
            <textarea id="moodReasonText" maxLength="800" ref={text} placeholder={live ? tr("moodReason.placeholder") : "例如：完成了一件拖了很久的事情……"} />
          </label>
          {" "}
          <MoodPhotos />
        </div>
        <footer>
          <button className="secondary-button close-mood-reason" id="skipMoodReason" type="button" onClick={closeMoodReasonDialog}><T k="moodReason.skip">{"暂不记录"}</T></button>
          <button className="primary-button" id="saveMoodReason" type="submit"><T k="moodReason.save">{"保存原因"}</T></button>
        </footer>
      </form>
    </dialog>
  );
}
