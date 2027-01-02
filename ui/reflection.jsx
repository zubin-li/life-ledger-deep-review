import { useLayoutEffect, useRef, useState } from "react";
import { reconcileTextEdit, setEditorText } from "../core/text-edit.js";

// One editable reflection (week, month): every keystroke is saved, so the store is the truth.
// While the field is focused or an IME is composing, outside updates (sync, voice, re-render) never
// replace the text on screen; the next committed input merges them (core/text-edit.js), so neither
// the text being typed nor another device's text is lost (M6-23). `show(text, reset)` lets the page decide
// between its empty card and the editor; reset is true only when the scope or language changed.
export function useReflection({ scope, saved, lang, read, write, show }) {
  const [draft, setDraft] = useState(saved);
  const focused = useRef(false), composing = useRef(false), draftScope = useRef(scope), composeScope = useRef("");
  const baseline = useRef(saved), own = useRef([]);
  useLayoutEffect(() => {
    if (draftScope.current !== scope || (!focused.current && !composing.current)) {
      draftScope.current = scope;
      composing.current = false;
      setDraft(saved);
      baseline.current = saved;
      own.current = [];
    }
  }, [scope, saved]);
  const shownFor = useRef("");
  useLayoutEffect(() => {
    const key = `${scope}|${lang}`;
    const changed = shownFor.current !== key;
    if (changed || (!focused.current && !composing.current)) show(saved, changed);
    shownFor.current = key;
  }, [scope, lang, saved]);
  const field = {
    value: draft,
    onChange() {},
    onFocus() { focused.current = true; },
    onBlur() {
      focused.current = false;
      if (composing.current) return;
      const latest = read();
      if (latest.scope === draftScope.current) { setDraft(latest.text); baseline.current = latest.text; }
      // No reset: an empty card may hold buttons (Dictate, Timeline); collapsing it on blur ate their click.
      show(latest.text);
    },
    onCompositionStart() { composing.current = true; composeScope.current = draftScope.current; },
    onCompositionEnd(event) {
      composing.current = false;
      // Scope switched mid-composition (Mac menu shortcut keeps focus): never write that text into the new scope.
      if (composeScope.current !== draftScope.current) {
        // The browser already put the committed text into the field; React state never saw it, so put back what is saved.
        const latest = read();
        if (latest.scope === draftScope.current) event.currentTarget.value = latest.text;
        return;
      }
      const latest = read();
      if (latest.scope !== scope) return;
      const text = reconcileTextEdit(baseline.current, event.currentTarget.value, latest.text, own.current);
      baseline.current = text; own.current = [...own.current.slice(-49), text];
      setEditorText(event.currentTarget, text);
      setDraft(text);
      write(scope, text);
      if (!focused.current) show(event.currentTarget.value);
    },
    onInput(event) {
      // Text set from code, as dictation does it, ends a word that is being composed; Chromium sends no event for that.
      if (!event.nativeEvent.isTrusted && !event.nativeEvent.isComposing) composing.current = false;
      setDraft(event.currentTarget.value);
      if (!composing.current && !event.nativeEvent.isComposing) {
        const latest = read();
        if (latest.scope !== scope) return;
        const text = reconcileTextEdit(baseline.current, event.currentTarget.value, latest.text, own.current);
        baseline.current = text; own.current = [...own.current.slice(-49), text];
        setEditorText(event.currentTarget, text);
        setDraft(text);
        write(scope, text);
      }
      if (!focused.current && !composing.current) show(event.currentTarget.value);
    },
  };
  return { draft, field };
}
