import React, { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { createStore } from "./store.js";

function Goal({ goal, bridge, week }) {
  const row = useRef(null);
  const previous = useRef(goal.done);
  useLayoutEffect(() => {
    if (previous.current !== goal.done && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.LifeLedgerInteraction.restartClass(row.current, "just-toggled", 340);
    }
    row.current.classList.toggle("done", goal.done);
    previous.current = goal.done;
  }, [goal.done]);
  const act = action => bridge.act(week, goal.id, action);
  // Keep the class prop constant: the effect owns done and transient motion classes.
  return <div ref={row} className="weekly-goal" data-id={goal.id}>
    <button className="weekly-goal-check" data-action="toggle" aria-label={bridge.tr(goal.done ? "toast.habitOff" : "toast.habitOn")} onClick={() => act("toggle")}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5L19 8" /></svg></button>
    <button className="weekly-goal-text" data-action="toggle" onClick={() => act("toggle")}>{goal.text}</button>
    <button className="weekly-goal-delete" data-action="delete" aria-label={bridge.tr("dialog.delete")} onClick={() => act("delete")}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
  </div>;
}

export function Week({ bridge, store, targets }) {
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [draft, setDraft] = useState("");
  const [outputDraft, setOutputDraft] = useState(data.output);
  const focused = useRef(false), composing = useRef(false), draftWeek = useRef(data.key), composeWeek = useRef("");
  useLayoutEffect(() => {
    if (draftWeek.current !== data.key || (!focused.current && !composing.current)) {
      draftWeek.current = data.key;
      composing.current = false;
      setOutputDraft(data.output);
    }
  }, [data.key, data.output]);
  const empty = useRef(null), doneArt = useRef(null), textarea = useRef(null), voice = useRef(null);
  const { tr, languageText: L } = bridge;
  const range = bridge.range(data.key), done = data.goals.filter(goal => goal.done).length;
  const progress = `${done} / ${data.goals.length}`;
  useLayoutEffect(() => { bridge.afterCommit(); }, [data.key, data.lang, data.revision]);
  // Empty card vs editor: always re-decide on week/language change; content changes (sync, voice)
  // only while the field is not being edited, so typing never swaps the editor away.
  const emptyFor = useRef("");
  useLayoutEffect(() => {
    const scope = `${data.key}|${data.lang}`;
    const changed = emptyFor.current !== scope;
    if (changed || (!focused.current && !composing.current)) bridge.syncEmpty(data.output, changed);
    emptyFor.current = scope;
  }, [data.key, data.lang, data.output]);
  useLayoutEffect(() => { bridge.syncOutput(outputDraft); }, [data.key, outputDraft, data.lang, data.revision]);
  useLayoutEffect(() => { bridge.attachVoice(textarea.current, voice.current); }, []);
  useLayoutEffect(() => {
    if (empty.current) bridge.hydrateGoals(empty.current, data.key);
    if (doneArt.current) bridge.mountDone(doneArt.current);
  }, [data.goals, data.key, data.lang, data.revision]);
  const portal = (name, children) => targets[name] ? createPortal(children, targets[name]) : null;
  return <>
    <div className="weekly-goal-list" id="weeklyGoalList">
      {data.goals.map(goal => <Goal key={`${data.key}:${goal.id}`} goal={goal} bridge={bridge} week={data.key} />)}
      {!data.goals.length && <div className="weekly-goals-empty ll-polished" ref={empty}>
        <div className="hairline-empty ll-empty-enter ll-empty" data-ll-enter="1">
          <div className="hairline-mount is-empty" data-hairline-src="./assets/hairline/empty-week-goals.svg" aria-hidden="true" />
          <strong>{tr("week.goalsTitleProgress", { done: 0, total: 0 })}</strong>
          <p>{L("先写一件真正重要的事。", "Put one important thing here.", "Lege eine wirklich wichtige Sache hinein.")}</p>
        </div>
        <button type="button" className="primary-button" id="weekEmptyAddFirstGoal" onClick={() => requestAnimationFrame(() => {
          const input = document.getElementById("weeklyGoalInput"); input.scrollIntoView({ block: "nearest" }); input.focus({ preventScroll: true });
        })}>{L("添加第一个本周目标", "Add your first weekly goal", "Erstes Wochenziel hinzufügen")}</button>
      </div>}
      {data.goals.length > 0 && done === data.goals.length && <div className="ll-week-all-done ll-empty ll-empty-enter">
        <div className="ll-art" ref={doneArt} /><strong>{L("本周目标已全部完成", "All weekly goals done", "Alle Wochenziele erledigt")} · {progress}</strong>
      </div>}
    </div>
    <form className="weekly-goal-inline-add" id="weeklyGoalForm" onSubmit={event => {
      event.preventDefault(); bridge.add(data.key, draft); setDraft("");
    }}><input id="weeklyGoalInput" maxLength="100" placeholder={tr("week.goalPlaceholder")} aria-label={L("添加本周目标", "Add weekly goal", "Wochenziel hinzufügen")} value={draft} onChange={event => setDraft(event.target.value)} /></form>
    {portal("heading", <><span className="kicker" id="weekPageKicker">{L("把一周，过成自己的节奏", "A WEEK AT YOUR OWN PACE", "DEINE WOCHE. DEIN RHYTHMUS.")}</span><h1 id="weekPageTitle">{range}</h1><p className="week-plan-lede" id="weekPlanLede">{L("安排这一周，写下这一周。", "Make room for the week. Put it into words.", "Plane deine Woche. Halte sie fest.")}</p></>)}
    {portal("navigation", <><button className="icon-button" id="previousWorkspaceWeek" type="button" aria-label={tr("week.previous")} onClick={() => bridge.navigate(-1)}>‹</button><button className="secondary-button" id="currentWorkspaceWeek" type="button" onClick={() => bridge.navigate(0)}>{tr("week.relativeCurrent")}</button><button className="icon-button" id="nextWorkspaceWeek" type="button" aria-label={tr("week.next")} onClick={() => bridge.navigate(1)}>›</button></>)}
    {portal("reflection", <><p className="inspector-week-range" id="inspectorWeekRange">{range}</p>
      <textarea id="weeklyOutputText" ref={textarea} aria-label={L("本周复盘", "Weekly reflection", "Wochenrückblick")} placeholder={L("这一周，什么值得记住？\n什么想继续，什么想改变？", "What is worth remembering this week?\nWhat will you keep, and what will you change?", "Was bleibt von dieser Woche?\nWas möchtest du beibehalten, was ändern?")} value={outputDraft} onChange={() => {}}
        onFocus={() => { focused.current = true; }}
        onBlur={() => {
          focused.current = false;
          if (composing.current) return;
          // Every keystroke is already saved, so the store is the truth: adopt a sync that landed while typing.
          const latest = bridge.read();
          if (latest.key === draftWeek.current) setOutputDraft(latest.output);
          // No reset: the card holds the Dictate and Timeline buttons; collapsing it on blur ate their click.
          bridge.syncEmpty(latest.output);
        }}
        onCompositionStart={() => { composing.current = true; composeWeek.current = draftWeek.current; }}
        onCompositionEnd={event => {
          composing.current = false;
          // Week switched mid-composition (Mac menu shortcut keeps focus): never write that text into the new week.
          if (composeWeek.current !== draftWeek.current) return;
          setOutputDraft(event.currentTarget.value);
          bridge.write(data.key, event.currentTarget.value);
          if (!focused.current) bridge.syncEmpty(event.currentTarget.value);
        }}
        onInput={event => {
          setOutputDraft(event.currentTarget.value);
          if (!composing.current && !event.nativeEvent.isComposing) bridge.write(data.key, event.currentTarget.value);
          if (!focused.current && !composing.current) bridge.syncEmpty(event.currentTarget.value);
        }} />
      <button ref={voice} type="button" className="field-voice-button" aria-label={L("语音输入", "Dictate", "Diktieren")}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg><span>{L("语音输入", "Dictate", "Diktieren")}</span></button>
      <div className="week-review-footer"><span className="inspector-week-autosave" id="inspectorWeekAutosave">{tr("review.autosaved")}</span><button type="button" className="text-button" id="weekArchiveLink" onClick={bridge.archive}>{L("在时间轴中回看 →", "View in Timeline →", "In der Zeitleiste ansehen →")}</button><span className="inspector-week-status" id="weeklyOutputStatus" hidden>{data.output.trim() ? tr("week.outputStatus", { count: data.output.trim().length }) : tr("week.outputEmpty")}</span></div>
    </>)}
    {portal("title", tr("week.goalsTitleProgress", { done, total: data.goals.length }))}
    {portal("reviewHeading", L("本周复盘", "This week’s reflection", "Rückblick dieser Woche"))}
    {portal("progress", progress)}{portal("range", tr("week.range", { range }))}{portal("relative", bridge.relative(data.key))}
    {portal("basket", range)}{portal("number", range)}
  </>;
}

export function mountWeek(bridge, host = document.querySelector("#weeklyGoalsPane")) {
  if (!host) return;
  const selectors = { heading: ".week-page-header > div:first-child", navigation: ".week-navigation", reflection: ".week-review-content", title: "#weeklyGoalsTitle", reviewHeading: "#inspectorWeekHeading", progress: "#weeklyGoalProgress", range: "#weekRange", relative: "#weekRelativeLabel", basket: "#basketWeekLabel", number: "#currentWeekNumber" };
  const targets = Object.fromEntries(Object.entries(selectors).map(([key, selector]) => [key, document.querySelector(selector)]));
  Object.values(targets).forEach(node => { if (node) { node.replaceChildren(); node.dataset.reactOwned = ""; } });
  host.dataset.reactOwned = "";
  const store = createStore(bridge.read), root = createRoot(host);
  root.render(<Week bridge={bridge} store={store} targets={targets} />);
  return { notify: store.notify, unmount: () => root.unmount() };
}
