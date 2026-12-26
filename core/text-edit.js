// Reconcile an editor's next input with a record changed by another editor/device.
// Appends/prepends are unambiguous. For overlapping replacements retain both texts;
// never silently discard the remote version or the user's pending draft.
export function reconcileTextEdit(base, edited, latest) {
  base = String(base || ""); edited = String(edited || ""); latest = String(latest || "");
  if (latest === base || latest === edited) return edited;
  if (edited === base) return latest;
  if (edited.startsWith(base)) return latest + edited.slice(base.length);
  if (base && edited.endsWith(base)) return edited.slice(0, -base.length) + latest;
  return latest && edited ? `${latest}\n\n${edited}` : latest || edited;
}

export function setEditorText(field, text) {
  if (field.value === text) return;
  const start = field.selectionStart, end = field.selectionEnd, direction = field.selectionDirection;
  const delta = text.length - field.value.length;
  field.value = text;
  // Only a focused field has a caret to keep; Safari can focus a field on setSelectionRange.
  if (Number.isInteger(start) && field.ownerDocument?.activeElement === field) field.setSelectionRange(Math.max(0, start + delta), Math.max(0, end + delta), direction);
}
