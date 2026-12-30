// A window left open overnight moves to the new day and week. The Week page's rule (#113): a text belongs to the
// week it was started in; once that edit is over, the next one belongs to the current week.
import { pageState } from "./page.js";
import { isoDate, isoWeekKey } from "../core/model.js";
import { updateData } from "./data-store.js";
import { renderAll } from "./page-render.js";

let shownToday = isoDate(new Date()), shownWeek = isoWeekKey(new Date());
let edited = null; // the Week page field with text being typed, from its first input until it is over
let dictating = () => false;

// The field check covers a page or card that was hidden while its field still had the cursor.
const editingWeek = () => dictating() || Boolean(edited && document.activeElement === edited && edited.getClientRects().length);

// M5-2: if Today was showing yesterday's date, it now shows today, so a morning check-in or mood is not filed under
// yesterday. A deliberately chosen other date or week stays.
export function followNewDay() {
  const now = isoDate(new Date()), week = isoWeekKey(new Date());
  const newWeek = week !== shownWeek && !editingWeek();
  if (now === shownToday && !newWeek) return;
  const wasOnToday = now !== shownToday && pageState.selectedPlanningDate === shownToday;
  shownToday = now;
  if (newWeek) {
    if (pageState.selectedWorkspaceWeek === shownWeek) pageState.selectedWorkspaceWeek = week;
    shownWeek = week;
  }
  if (wasOnToday) {
    pageState.cursor = new Date();
    pageState.cursor.setHours(12, 0, 0, 0);
    pageState.selectedPlanningDate = now;
  }
  renderAll();
}

// The user picked a week: it stays until the calendar moves on from the week it was picked in.
export function chooseWeek(key) {
  pageState.selectedWorkspaceWeek = key;
  shownWeek = isoWeekKey(new Date());
  edited = null;
}

// Dictation is one edit from the button press to its last text. Returns the writer for that text.
export function startWeekDictation(active, append) {
  edited = null;
  followNewDay();
  dictating = active;
  const week = pageState.selectedWorkspaceWeek;
  return text => {
    if (pageState.selectedWorkspaceWeek === week) { append(text); return; }
    updateData(data => { const before = (data.weeklyOutputs[week] || "").trimEnd(); data.weeklyOutputs[week] = before ? `${before}\n${text.trim()}` : text.trim(); });
  };
}

export function bindWeekEdits() {
  const field = event => event.target.closest?.("#weekView textarea, #weekView input");
  // Before a new edit takes effect, so its first character is already in the right week.
  for (const type of ["focusin", "keydown", "beforeinput"]) document.addEventListener(type, event => { if (field(event)) followNewDay(); }, true);
  // Dictated text arrives as an input event from code (isTrusted false); clearing the text ends the edit.
  document.addEventListener("input", event => { if (event.isTrusted && field(event)) edited = field(event).value ? field(event) : null; });
  for (const type of ["submit", "focusout"]) document.addEventListener(type, event => { if (event.target.closest?.("#weekView")) edited = null; });
}
