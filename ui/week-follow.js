// A window left open overnight moves to the new day and week. That changes only what is shown (#113): every edit on
// the Week page keeps the week it was started in and is written there, whatever the page shows by then.
//   - The reflection and the goal field: from the first input until submitted, cleared or left, and never before a word
//     that an input method is composing is finished. Until then their card stays on that week. An unsubmitted goal stays with its week (drafts in week.jsx).
//   - Dictation, in the browser or in the voice dialog: from the button press to its last text (dictationWriter).
import { pageState } from "./page.js";
import { isoDate, isoWeekKey, monthKey, parseDate } from "../core/model.js";
import { updateData } from "./data-store.js";
import { renderAll, renderWeeklyWorkspace } from "./page-render.js";

let shownToday = isoDate(new Date()), shownWeek = isoWeekKey(new Date());
const edits = { reflection: null, goal: null }; // { week, over } of the text being typed in that card
let dictating = false; // the browser listens for the weekly reflection
let composingIn = null; // the field in which an input method is composing a word, on any page

const cardOf = target => target?.id === "weeklyOutputText" ? "reflection" : target?.id === "weeklyGoalInput" || target?.id === "weeklyGoalForm" ? "goal" : "";
// The cursor is in a text: that text is being edited, before the first new character. The week always comes from
// cardWeek(), never from the field: opening a week focuses the field before it is redrawn.
function goOnWith(field) {
  const card = cardOf(field);
  if (card && field.value) edits[card] = { week: cardWeek(card), over: false };
}

// The calendar shows the month that has just ended. It moves on once nobody is writing that month's review.
let monthWaits = null; // { cursor, time } as it was then: whoever chooses a month in the meantime changes one of them
let composingMonth = ""; // the month shown when the word in composingIn was begun
// The cursor counts also while the user is in another window: document.activeElement stays the field.
const writingMonth = () => document.body.dataset.activeView === "review" && (document.activeElement?.id === "reviewText"
  || (composingIn?.id === "reviewText" && composingMonth === monthKey(pageState.cursor)));

export const cardWeek = card => edits[card]?.week ?? pageState.selectedWorkspaceWeek;
export const weekDictating = () => dictating;

// M5-2: if Today was showing yesterday's date, it now shows today, so a morning check-in or mood is not filed under
// yesterday. A deliberately chosen other date, week or month stays. A card whose edit is over follows the page again here and
// not at once: a card that changes under a click would swallow it.
export function followNewDay() {
  const now = isoDate(new Date()), week = isoWeekKey(new Date());
  let changed = now !== shownToday || week !== shownWeek;
  for (const card of Object.keys(edits)) if (edits[card]?.over) {
    changed ||= edits[card].week !== pageState.selectedWorkspaceWeek;
    edits[card] = null;
  }
  if (now !== shownToday && pageState.selectedPlanningDate === shownToday) {
    pageState.selectedPlanningDate = now;
    if (monthKey(pageState.cursor) === shownToday.slice(0, 7)) {
      pageState.cursor = parseDate(shownToday); // never the 15th, where every step to a month ends
      monthWaits = { cursor: pageState.cursor, time: +pageState.cursor };
    }
  }
  if (monthWaits && (pageState.cursor !== monthWaits.cursor || +pageState.cursor !== monthWaits.time)) monthWaits = null;
  if (monthWaits && (monthKey(pageState.cursor) === now.slice(0, 7) || !writingMonth())) {
    pageState.cursor = parseDate(now);
    monthWaits = null;
    changed = true;
  }
  if (!changed) return;
  if (pageState.selectedWorkspaceWeek === shownWeek) pageState.selectedWorkspaceWeek = week;
  shownToday = now;
  shownWeek = week;
  renderAll();
}

// The user picked a week, which stays. Only the current week moves on with the calendar.
export function chooseWeek(key) {
  pageState.selectedWorkspaceWeek = key;
  shownWeek = isoWeekKey(new Date());
  edits.reflection = edits.goal = composingIn = null;
  renderWeeklyWorkspace(); // also for the week already on screen: a card may still have been on another one
  setTimeout(() => goOnWith(document.activeElement)); // once drawn: the Mac menu leaves the cursor where it is
}

// The Week page goes out of sight, perhaps with the cursor still in a field: what was typed there is finished.
export function leaveWeekPage() {
  for (const [card, edit] of Object.entries(edits)) if (edit && card !== cardOf(composingIn)) edit.over = true;
}

// `listening`: the browser's own dictation, whose button is in the reflection card (the voice dialog has its own).
export function dictationWriter(field, append, listening = false) {
  if (edits.reflection && cardOf(composingIn) !== "reflection") edits.reflection.over = true;
  if (listening) dictating = true; // before the page moves, so that the editor stays open while the browser listens
  followNewDay();
  const week = cardWeek("reflection");
  return text => {
    if (field.dataset.week === week) { append(text); return; }
    updateData(data => { const before = (data.weeklyOutputs[week] || "").trimEnd(); data.weeklyOutputs[week] = before ? `${before}\n${text.trim()}` : text.trim(); });
  };
}
export function endWeekDictation() { dictating = false; }

export function bindWeekEdits() {
  // Before a new edit takes effect, so its first character is already in the right week.
  // An input method starts with compositionstart, in WebKit even before the key.
  // focus and blur, not focusin and focusout: only those are sure to come when the user goes to another window and back.
  for (const type of ["focus", "keydown", "compositionstart", "beforeinput"]) document.addEventListener(type, event => { if (cardOf(event.target)) followNewDay(); }, true);
  let cursorIn = null; // not document.activeElement: that stays the field when the user goes to another window
  document.addEventListener("focus", event => { cursorIn = event.target; goOnWith(event.target); }, true);
  // Over once the cursor has left or the field is empty, but not while a word is composed in it: WebKit empties the field
  // in between, and the word may be finished only after the cursor has left. An event that comes later than that does not
  // start the edit again.
  const edited = field => {
    const card = cardOf(field);
    if (card) edits[card] = { week: cardWeek(card), over: field !== composingIn && (field !== cursorIn || !field.value) };
  };
  for (const type of ["compositionstart", "compositionend"]) document.addEventListener(type, event => { composingIn = type === "compositionstart" ? event.target : null; composingMonth = monthKey(pageState.cursor); edited(event.target); });
  // Dictated text arrives as an input event from code (isTrusted false). It ends the word, which not every browser says.
  document.addEventListener("input", event => {
    if (event.isTrusted) edited(event.target);
    else if (event.target === composingIn && !event.isComposing) { composingIn = null; edited(event.target); }
  });
  for (const type of ["submit", "blur"]) document.addEventListener(type, event => {
    if (type === "blur") cursorIn = null;
    const edit = edits[cardOf(event.target)];
    if (edit && event.target !== composingIn) edit.over = true;
  }, type === "blur"); // blur does not bubble
}
