// Today page, lower right: the Reflection / Focus card (two pages side by side, switched by tabs, dots, arrow
// keys or a horizontal swipe), the larger writing window for the day note, and the mood-note dialog.
// The focus page is ./Focus.jsx. Old code switches pages through setDailyToolPage(page) and opens the mood note through
// openMoodReasonDialog(date, mood); renderHomeJournal repaints "homeJournal".
import { CardHead } from "./TodayWidgetShells.jsx";
import { pageState } from "../page.js";
import React, { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { cssVars, dataReady, updateData, useViewTick } from "../data-store.js";
import { MAX_PER_DAY } from "../photo-media.js";
import { frameOf, frameStyle, photoActions, photoText, usePhotoView } from "../photo-memories.js";
import { L, T, useLang } from "../kit/T.jsx";
import { FocusMiniStatus, FocusOverview } from "./Focus.jsx";
import { isFutureDate, dictateInto, openVoiceReflection } from "../today-actions.js";
import { useVoiceView, voiceText } from "../voice-checkin.js";
import { tr, languageText } from "../i18n.js";
import { parseDate, isoDate } from "../../core/model.js";
import { formatDateChip, moodLabel } from "../page-language.js";
import { moodCalendarIcon } from "../calendar-review.js";
import { showToast } from "../toast-store.js";
import { renderDrawer } from "./DayDrawer.jsx";
import { renderAll } from "../page-render.js";
import { getLog } from "../habit-model.js";
import { reconcileTextEdit, syncEditorInput } from "../../core/text-edit.js";
import { Tabs } from "../kit/Tabs.jsx";
import { restartClass } from "../motion.js";

const restart = (el, cls, ms) => el && restartClass(el, cls, ms);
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

// The day whose note the field shows: everything that writes there or takes text from there goes by it, not by the
// selected day. Before the first drawing with data it is the selected one.
export const shownDay = field => field.dataset.date || pageState.selectedPlanningDate;
function JournalPage({ page, live }) {
  useViewTick("dayPlan");
  useViewTick("homeJournal");
  useLang();
  const section = useRef(null), note = useRef(null), popout = useRef(null), dictate = useRef(null), badge = useRef(null);
  const date = live ? pageState.selectedPlanningDate : "";
  const future = live && isFutureDate(date);
  const s = (key, fallback) => (live ? tr(key) : fallback);
  const dictateLabel = live ? languageText("语音记录", "Dictate", "Diktieren") : "Dictate";
  const openLabel = live ? languageText("展开查看全文", "Open larger", "Größer öffnen") : "Open in a larger window";
  useLayoutEffect(() => {
    if (!live) return;
    const field = note.current, composing = field.dataset.composing === "1", day = shownDay(field);
    if (!composing || day !== date) { // a redraw must not cut off a word that an input method is still composing
      if (composing) { // the day changed under it: what is in the field stays with the day it was written for
        field.dataset.composing = "dropped";
        const saved = field.dataset.baseline;
        let head = 0; while (head < saved.length && saved[head] === field.value[head]) head++;
        if (field.value.length >= saved.length && field.value.endsWith(saved.slice(head))) { // not if the word replaced saved text
          const text = syncEditorInput(field, getLog(day).note);
          updateData(data => { data.logs[day] = { ...getLog(day), note: text }; });
        }
      }
      field.dataset.date = date; // after the text of the other day was saved as that day's
      field.value = field.dataset.baseline = getLog(date).note || "";
    }
    field.disabled = future;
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
    const input = event => {
      if (event?.isComposing || field.dataset.composing === "1") return;
      // A word from another day: WebKit still puts its end into the field, Chromium just forgets it. Anything else is new text.
      if ((field.dataset.composing === "dropped" || field.dataset.composeDate !== shownDay(field)) && ["deleteCompositionText", "insertFromComposition"].includes(event?.inputType)) return;
      field.dataset.composing = "";
      overflow();
      const day = shownDay(field);
      if (isFutureDate(day)) return;
      const text = syncEditorInput(field, getLog(day).note); // the note may have changed meanwhile (sync)
      updateData(data => { data.logs[day] = { ...getLog(day), note: text }; });
      clearTimeout(pulse);
      pulse = setTimeout(() => restart(badge.current, "is-saved", 900), 380);
    };
    const blur = () => { field.scrollTop = 0; overflow(); };
    const observer = new ResizeObserver(overflow);
    observer.observe(field);
    const start = () => { field.dataset.composing = "1"; field.dataset.composeDate = shownDay(field); };
    const end = () => {
      const dropped = field.dataset.composing === "dropped"; // another day came, even if this one is back
      field.dataset.composing = "";
      if (!dropped && field.dataset.composeDate === shownDay(field)) input();
      else field.value = field.dataset.baseline = getLog(shownDay(field)).note || ""; // the end of a word from another day
    };
    field.addEventListener("compositionstart", start);
    field.addEventListener("compositionend", end);
    field.addEventListener("input", input);
    field.addEventListener("blur", blur);
    window.addEventListener("life-ledger-rendered", overflow);
    return () => {
      clearTimeout(pulse);
      observer.disconnect();
      field.removeEventListener("compositionstart", start);
      field.removeEventListener("compositionend", end);
      field.removeEventListener("input", input);
      field.removeEventListener("blur", blur);
      window.removeEventListener("life-ledger-rendered", overflow);
    };
  }, []);
  // The hosted voice button (transcribe + refine, shown by initVoiceReflection) replaces the plain mic.
  const hostedVoice = live && pageState.hostedCloudMode;
  return (
    <section className="daily-tool-page daily-journal-card" id="journalToolPanel" role="tabpanel" aria-labelledby="journalToolTab" ref={section}
      aria-hidden={String(page !== "journal")} inert={page !== "journal"}>
      <div className="daily-goals-heading">
        <CardHead id="tools">
          <span className="kicker"><T k="journal.kicker">{"JOURNAL & EVENTS"}</T></span>
          <h3><T k="journal.title">{"Daily Reflection"}</T></h3>
          <p><T k="journal.desc">{"Capture what happened, what moved, and what matters."}</T></p>
          <small id="journalPlanDate">{live ? formatDateChip(parseDate(date)) : ""}</small>
        </CardHead>
        <div className="journal-heading-actions">
          <VoiceButton />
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
  const dot = id => ({
    className: page === id ? "active" : undefined, "aria-current": live ? String(page === id) : undefined,
    "aria-label": s(id === "journal" ? "journal.showReflection" : "journal.showFocus", id === "journal" ? "Show reflection" : "Show focus"),
    onClick: () => setDailyToolPage(id),
  });
  return (
    <article className="daily-goals-card daily-tool-card" data-tool-page={live ? page : undefined}>
      <header className="daily-tool-header">
        <Tabs label={s("journal.switchAria", "Reflection and focus")} selected={page} onSelect={setDailyToolPage} boxProps={{ className: "daily-tool-tabs", id: "dailyToolTabs" }}
          items={[["journal", "journalToolTab", "journalToolPanel", ICON_JOURNAL, "journal.tabReflection", "Reflection", "journal.showReflection"],
            ["focus", "focusToolTab", "focusToolPanel", ICON_FOCUS, "journal.tabFocus", "Focus", "journal.showFocus"]].map(([key, id, controls, icon, k, label, aria]) => ({
            key, id, controls, "data-daily-tool": key, "aria-label": live ? tr(aria) : undefined,
            content: <>{icon}{" "}<span><T k={k}>{label}</T></span></> }))} />
        {" "}
        <FocusMiniStatus />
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

function FocusPage({ page }) {
  return (
    <section className="daily-tool-page daily-focus-page" id="focusToolPanel" role="tabpanel" aria-labelledby="focusToolTab"
      aria-hidden={String(page !== "focus")} inert={page !== "focus"}>
      <FocusOverview />
    </section>
  );
}

// Larger window for the day note: edits flow straight into the card's field (and from there into the log).
function openJournalPopout() {
  const note = document.querySelector("#homeDayNote"), dialog = document.querySelector("#journalPopout"), big = document.querySelector("#journalPopoutText");
  const day = shownDay(note), saved = getLog(day).note || "";
  // The card may not show the newest note yet.
  big.value = reconcileTextEdit(note.dataset.baseline, note.value, saved); big.disabled = note.disabled; big.placeholder = note.placeholder;
  big.dataset.date = day;
  big.dataset.baseline = saved;
  document.querySelector("#journalPopoutDate").textContent = formatDateChip(parseDate(day));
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
    const input = event => {
      if (event?.isComposing || field.dataset.composing === "1") return;
      const date = field.dataset.date;
      if (!date || isFutureDate(date)) return;
      const text = syncEditorInput(field, getLog(date).note);
      updateData(data => { data.logs[date] = { ...getLog(date), note: text }; });
      globalThis.LifeLedgerViews.render("homeJournal");
    };
    const close = () => { dictate.current.recognition?.stop(); globalThis.LifeLedgerViews.render("homeJournal"); };
    const start = () => { field.dataset.composing = "1"; field.dataset.composeDate = field.dataset.date; };
    const end = () => { field.dataset.composing = ""; if (field.dataset.composeDate === field.dataset.date) input(); };
    field.addEventListener("compositionstart", start);
    field.addEventListener("compositionend", end);
    field.addEventListener("input", input);
    node.addEventListener("close", close);
    return () => { field.removeEventListener("compositionstart", start); field.removeEventListener("compositionend", end); field.removeEventListener("input", input); node.removeEventListener("close", close); };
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
  text.value = log.moodReason || "";
  void pageState.photoMemories?.load(date);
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
// Quick record: the hosted edition's voice reflection for the selected day (ui/voice-checkin.js).
function VoiceButton() {
  const v = useVoiceView(), t = voiceText;
  return (
    <button className="voice-reflection-button" id="voiceReflectionButton" type="button" hidden={!v.enabled} disabled={v.enabled && !v.available} aria-label={v.enabled ? t("button") : undefined} title={v.enabled ? t(v.available ? "button" : "unavailable") : undefined} onClick={openVoiceReflection}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="8" y="3" width="8" height="12" rx="4" />
        <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
      </svg>
      {" "}
      <span>{t("button")}</span>
    </button>
  );
}

// Drag inside a thumbnail to move what the frame shows (same model as the Today photo wall's focus point).
function dragFocus(event, photo) {
  const img = event.currentTarget;
  if (event.button !== 0) return;
  event.preventDefault();
  img.setPointerCapture?.(event.pointerId);
  const start = { cx: event.clientX, cy: event.clientY, ...frameOf(photo) };
  const box = img.getBoundingClientRect();
  let moved = false, x = start.x, y = start.y;
  const move = e => {
    // dragging right reveals more of the left side, like moving the photo under the frame
    x = Math.min(100, Math.max(0, start.x - (e.clientX - start.cx) / box.width * 100));
    y = Math.min(100, Math.max(0, start.y - (e.clientY - start.cy) / box.height * 100));
    moved = true;
    img.style.objectPosition = `${x}% ${y}%`;
  };
  const up = () => {
    img.removeEventListener("pointermove", move);
    img.removeEventListener("pointerup", up);
    img.removeEventListener("pointercancel", up);
    if (moved) photoActions()?.reframe(photo, { x, y });
  };
  img.addEventListener("pointermove", move);
  img.addEventListener("pointerup", up);
  img.addEventListener("pointercancel", up);
}

function MoodPhotos() {
  const v = usePhotoView(), t = photoText;
  const input = useRef(null);
  return (
    <section className="mood-photo-section" id="moodPhotoSection" hidden={!v.enabled}>
      <div className="mood-photo-heading">
        <div>
          <strong id="moodPhotoTitle">{t("title")}</strong>
          <small id="moodPhotoHelp">{v.enabled ? t(v.local ? "helpLocal" : "help") : t("unavailable")}</small>
        </div>
        <span id="moodPhotoCount">{t("count", { count: v.photos.length })}</span>
      </div>
      <div className="mood-photo-list" id="moodPhotoList">
        {v.photos.map(photo => {
          const f = frameOf(photo), fit = f.fit === "contain" ? "fitFill" : "fitWhole";
          return (
            <figure key={`${photo.id}:${f.x}:${f.y}:${f.fit}`} className={`mood-photo-thumb${f.fit === "contain" ? " is-fit" : ""}`} data-photo-id={photo.id} title={t("frameHint")}>
              <img src={photo.url} alt="" width={photo.width || 720} height={photo.height || 720} loading="lazy" draggable="false" style={cssVars(frameStyle(photo))} onPointerDown={event => dragFocus(event, photo)} />
              <button type="button" className="mood-photo-fit" aria-label={t(fit)} title={t(fit)} onClick={() => photoActions()?.reframe(photo, { fit: f.fit === "contain" ? "cover" : "contain" })}>{f.fit === "contain" ? "⤢" : "⤡"}</button>
              <button type="button" className="mood-photo-remove" aria-label={t("delete")} title={t("delete")} onClick={() => photoActions()?.removePhoto(photo.id)}>×</button>
            </figure>
          );
        })}
      </div>
      {" "}
      <button className="mood-photo-add" id="moodPhotoAdd" type="button" disabled={v.busy || v.photos.length >= MAX_PER_DAY} onClick={() => input.current.click()}>
        {PHOTO_ICON}
        <span>{t("add")}</span>
      </button>
      {" "}
      <input id="moodPhotoInput" type="file" accept="image/*" hidden ref={input} onChange={async event => { const file = event.target.files?.[0]; if (!file) return; await photoActions()?.upload(file); event.target.value = ""; }} />
      {" "}
      <p className={`mood-photo-status${v.error ? " error" : ""}`} id="moodPhotoStatus" role="status" hidden={!v.status}>{v.status}</p>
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
