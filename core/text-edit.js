// Reconcile an editor's next input with a record changed by another editor/device (M6-23/M5-32).
// Never silently drops either side: a clean append/prepend merges, an echo of this editor's own
// earlier save is ignored, anything else keeps both texts (remote first, then what is being typed).
export function reconcileTextEdit(base, edited, latest, ownSaves = []) {
  base = String(base || ""); edited = String(edited || ""); latest = String(latest || "");
  if (latest === base || latest === edited || ownSaves.includes(latest)) return edited;
  if (edited === base) return latest;
  if (base && latest.startsWith(base) && edited.startsWith(base)) return latest + edited.slice(base.length);
  if (base && latest.endsWith(base) && edited.endsWith(base)) return edited.slice(0, -base.length) + latest;
  return latest && edited ? `${latest}\n\n${edited}` : latest || edited;
}

// ponytail: last 50 texts per field, enough to recognise a sync echo while one person types. With the day they belong
// to (data-date): a field goes on with another day, whose note may well say the same as one saved here before.
const ownSaves = new WeakMap();
// The stored text is no longer the one the field last saved or took over: an older text of its own, arriving now,
// is a change like any other and no echo.
export const forgetSaves = field => ownSaves.delete(field);
// Shared input step for every live text editor: merge with the stored text, show it, remember it.
export function syncEditorInput(field, latest) {
  const own = ownSaves.get(field) || [], day = field.dataset.date;
  const text = reconcileTextEdit(field.dataset.baseline, field.value, latest, own.filter(save => save.day === day).map(save => save.text));
  setEditorText(field, text);
  field.dataset.baseline = text;
  ownSaves.set(field, [...own.slice(-49), { day, text }]);
  return text;
}

export function setEditorText(field, text) {
  if (field.value === text) return;
  const start = field.selectionStart, end = field.selectionEnd, direction = field.selectionDirection;
  const delta = text.length - field.value.length;
  field.value = text;
  // Only a focused field has a caret to keep; Safari can focus a field on setSelectionRange.
  if (Number.isInteger(start) && field.ownerDocument?.activeElement === field) field.setSelectionRange(Math.max(0, start + delta), Math.max(0, end + delta), direction);
}
