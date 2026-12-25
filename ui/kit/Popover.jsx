// Floating surfaces (menus, pickers) on React Aria: Escape and outside interaction close them (useOverlay keeps a
// stack, so the innermost one closes first), focus is kept inside and returned to the trigger (FocusScope), and
// arrow/Home/End keys move between items. The caller keeps its own element, classes and positioning.
import React from "react";
import { FocusScope, useFocusManager, useOverlay } from "react-aria";

// closeOnBlur: tabbing out of the surface closes it too.
export function useDismiss(ref, open, onClose, { closeOnBlur = false } = {}) {
  const { overlayProps } = useOverlay({ isOpen: open, onClose, isDismissable: true, shouldCloseOnBlur: closeOnBlur }, ref);
  return overlayProps;
}

function ArrowKeys({ children, selector }) {
  const focus = useFocusManager();
  const accept = node => !selector || node.matches(selector);
  const onKeyDown = event => {
    const move = { ArrowDown: "focusNext", ArrowUp: "focusPrevious", Home: "focusFirst", End: "focusLast" }[event.key];
    if (!move) return;
    event.preventDefault();
    focus[move]({ wrap: true, accept });
  };
  return <div style={{ display: "contents" }} onKeyDown={onKeyDown}>{children}</div>;
}

// Wrap the items of an open menu: focus moves in on open, cycles with the arrow keys and goes back on close.
export function MenuFocus({ open, children, selector }) {
  if (!open) return children;
  return (
    <FocusScope contain restoreFocus autoFocus>
      <ArrowKeys selector={selector}>{children}</ArrowKeys>
    </FocusScope>
  );
}
