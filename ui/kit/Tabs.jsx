// Segmented tab bar on React Aria: roving focus, arrow/Home/End keys and tab semantics come from useTabList/useTab;
// the markup stays a container of plain <button>s so existing classes, ids and data attributes keep working.
import React, { useRef } from "react";
import { useTab, useTabList } from "react-aria";
import { Item, useTabListState } from "react-stately";

function Tab({ item, tabs, spec }) {
  const ref = useRef(null);
  const { key: _key, ...tabProps } = useTab({ key: item.key }, tabs, ref).tabProps;
  const selected = tabs.selectedKey === item.key;
  const { key: _spec, id, controls, className, content, ...rest } = spec;
  const classes = [className, selected && "active"].filter(Boolean).join(" ") || undefined;
  return (
    <button {...tabProps} {...rest} ref={ref} type="button" id={id} aria-controls={controls}
      aria-selected={String(selected)} className={classes}>{content}</button>
  );
}

// items: [{ key, content, id?, controls?, className?, ...extra button attributes }]
// onSelect(key) runs for clicks and arrow keys; selected is controlled by the caller.
// manual: arrow keys only move focus; Enter/Space/click selects (for tabs that open something heavy).
export function Tabs({ items, selected, onSelect, label, manual = false, as: Box = "div", boxProps = {} }) {
  const ref = useRef(null);
  const specs = new Map(items.map(spec => [spec.key, spec]));
  const tabs = useTabListState({
    children: items.map(spec => <Item key={spec.key}>{spec.key}</Item>),
    selectedKey: selected,
    onSelectionChange: key => { if (key !== selected) onSelect(key); },
  });
  const { tabListProps } = useTabList({ "aria-label": label, keyboardActivation: manual ? "manual" : "automatic" }, tabs, ref);
  return (
    <Box {...tabListProps} {...boxProps} ref={ref}>
      {[...tabs.collection].map((item, i) => (
        <React.Fragment key={item.key}>
          {i > 0 && " "}
          <Tab item={item} tabs={tabs} spec={specs.get(item.key)} />
        </React.Fragment>
      ))}
    </Box>
  );
}
