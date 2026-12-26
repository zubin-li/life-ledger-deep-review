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
