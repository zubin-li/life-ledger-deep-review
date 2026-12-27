// Long-range page: phases (data.planning) with their plan cards, ongoing plans (longTermGoals without a phase)
// and a long-term note. Rendered by React (was public/long-range.js); data rules live in core/planning.js.
import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { readData, updateData, useData, useViewTick } from "../data-store.js";
import { isoDate, parseDate } from "../../core/model.js";
import { repairPlanning, carryGoals, snapshot } from "../../core/planning.js";
import { languageText as t, tr } from "../i18n.js";
import { formatLocalizedDate } from "../week-journal.js";
import { renderWeeklyWorkspace } from "../page-render.js";
import { observeScrollReveal, restartClass } from "../motion.js";
import { Icon } from "../kit/Icon.jsx";
import { HairlineEmpty } from "../kit/HairlineEmpty.jsx";
import { PageArt } from "../kit/PageArt.jsx";

const plan = () => repairPlanning(readData().planning);
const goalsOf = () => readData().longTermGoals || [];
const today = () => isoDate(new Date());
const stamp = () => new Date().toISOString();
const newId = () => crypto.randomUUID();
const phaseById = value => plan().phases.find(p => p.id === value);
// The phase on view: the chosen one while it exists, else the pinned one, else the newest.
const viewedPhase = selected => (selected === undefined || (selected && !phaseById(selected)) ? (plan().currentPhaseId || plan().phases.at(-1)?.id || "") : selected);
const areas = () => ({ health: t("健康与能量", "Health & energy", "Gesundheit & Energie"), learning: t("学习与成长", "Learning & growth", "Lernen & Wachstum"), work: t("工作与创造", "Work & craft", "Arbeit & Gestalten"), life: t("生活与事务", "Life & admin", "Leben & Alltag") });
const areaName = value => areas()[value] || value || t("其他方向", "Other directions", "Weitere Bereiche");
const areaIcon = value => ({ health: "heart", learning: "book", work: "pen", life: "sunrise" })[value] || "target";
const dateLabel = value => !value ? t("未设置", "Not set", "Nicht festgelegt")
  : typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
    ? formatLocalizedDate(parseDate(value), { year: "numeric", month: "short", day: "numeric" }) : String(value);
const eventText = event => ({ created: t("开始了这个阶段", "Started this phase", "Phase begonnen"), edited: t("调整了阶段", "Updated the phase", "Phase angepasst"), closed: t("完成阶段回看并归档", "Reviewed and archived this phase", "Phase reflektiert und archiviert"), pinned: t("置为当前阶段", "Pinned as current phase", "Als aktuelle Phase angeheftet"), completed: t("完成计划", "Plan completed", "Plan abgeschlossen"), reopened: t("重新推进", "Plan reopened", "Plan wieder aufgenommen"), step: t("记录一步进展", "A step recorded", "Fortschritt erfasst"), carried: t("从上一阶段带入", "Carried from an earlier phase", "Aus einer früheren Phase übernommen"), paused: t("暂停推进", "Plan paused", "Plan pausiert") })[event.type] || t("更新了计划", "Plan updated", "Plan aktualisiert");

// Every change saves the whole planning object (stamped) and repaints the week page, which lists phase plans too.
function commit(change) {
  updateData(data => { change?.(data); data.planning = { ...plan(), updatedAt: Date.now() }; });
  renderWeeklyWorkspace();
}

function GoalCard({ goal, readOnly, onEdit }) {
  const [open, setOpen] = useState(false);
  const card = useRef(null);
  const steps = Array.isArray(goal.steps) ? goal.steps : [];
  const done = steps.filter(s => s.done).length;
  const overdue = goal.reviewDate && goal.reviewDate < today() && (goal.status || "active") === "active";
  const nextOpen = steps.find(s => !s.done);
  // The collapsed/expanded classes are toggled in place so the scroll-reveal class on the card survives.
  useLayoutEffect(() => {
    card.current.classList.toggle("horizon-goal--collapsed", !open);
    card.current.classList.toggle("horizon-goal--expanded", open);
  }, [open, goal.status]);
  const toggle = ev => { if (ev.target.closest("[data-step],[data-edit-goal],[data-goal-steps-toggle]")) return; ev.preventDefault(); setOpen(!open); };
  const tick = s => {
    commit(() => {
      s.done = !s.done; s.doneAt = s.done ? stamp() : ""; goal.updatedAt = Date.now();
      goal.events = [...(goal.events || []), { type: "step", date: stamp(), detail: `${s.done ? "✓" : "↩"} ${s.text}` }];
    });
  };
  const stepButton = s => (
    <li key={s.id}>
      <button type="button" data-step={s.id} aria-pressed={String(Boolean(s.done))} disabled={readOnly} onClick={() => tick(s)}>
        <span className="horizon-step-check" aria-hidden="true">{s.done ? "✓" : null}</span>
        <span>{s.text}</span>
        {s.doneAt ? <time>{dateLabel(s.doneAt.slice(0, 10))}</time> : null}
      </button>
    </li>
  );
  return (
    <article ref={card} className={`horizon-goal horizon-goal--collapsed ll-scroll-reveal ${goal.status === "completed" ? "is-complete" : ""}`} data-goal={goal.id}>
      <header className="horizon-goal-head" data-goal-toggle="" tabIndex={0} role="button" aria-expanded={open ? "true" : "false"}
        onClick={toggle} onKeyDown={ev => { if (ev.key === "Enter" || ev.key === " ") toggle(ev); }}>
        <span className="horizon-area-icon"><Icon name={areaIcon(goal.area)} /></span>
        <div className="horizon-goal-head-copy"><span className="horizon-area-label">{areaName(goal.area)}</span><h3>{goal.name}</h3></div>
        {steps.length ? <div className="horizon-step-progress"><span>{`${done} / ${steps.length}`}</span><div aria-hidden="true"><i style={{ width: `${done / steps.length * 100}%` }}></i></div></div> : null}
      </header>
      {nextOpen ? <ul className="horizon-steps horizon-steps--next">{stepButton(nextOpen)}</ul> : null}
      {/* Always there, so a goal without steps can still be opened and edited (M6-5). */}
      {(
        <div className="horizon-goal-expanded" hidden={!open}>
          {steps.length ? <ul className="horizon-steps">{steps.map(stepButton)}</ul> : null}
          {goal.nextAction ? <p className="horizon-next"><span>{t("下一小步", "NEXT SMALL STEP", "NÄCHSTER KLEINER SCHRITT")}</span>{goal.nextAction}</p> : null}
          <footer>
            <span className={overdue ? "is-due" : ""}>{`${overdue ? t("该回看一下了 · ", "Time to review · ", "Zeit für einen Rückblick · ") : ""}${goal.reviewDate ? dateLabel(goal.reviewDate) : t("按自己的节奏推进", "At your own pace", "Im eigenen Tempo")}`}</span>
            {readOnly ? null : <button type="button" className="text-button" data-edit-goal={goal.id} onClick={() => onEdit({ kind: "goal", id: goal.id, area: "work" })}>{t("编辑", "Edit", "Bearbeiten")}</button>}
          </footer>
          {(goal.events || []).length ? (
            <details className="horizon-goal-history"><summary>{t("推进记录", "Progress history", "Fortschrittsverlauf")}</summary>
              {[...goal.events].reverse().map((event, i) => <p key={i}><time>{dateLabel(String(event.date).slice(0, 10))}</time>{` · ${eventText(event)}${event.detail ? ` · ${event.detail}` : ""}`}</p>)}
            </details>
          ) : null}
        </div>
      )}
      {steps.length ? <button type="button" className="text-button horizon-goal-steps-toggle" data-goal-steps-toggle="" onClick={() => setOpen(!open)}>{t("全部步骤", "All steps", "Alle Schritte")}</button> : null}
    </article>
  );
}

// Steps keep their id, done mark and date when their text is unchanged, and also when a line was only reworded in
// place (a typo fix must not reopen a finished step, M6-28). A line whose old text still appears elsewhere moved.
// A reword keeps most of the old text at its start and end ("Buy shoes" → "Buy running shoes"); a different step
// in the same place does not, and must not inherit the old step's done mark.
function reworded(a, b) {
  let p = 0, q = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  while (q < a.length - p && q < b.length - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++;
  return p + q >= Math.min(a.length, b.length) * 0.75; // "Pay rent" → "Pay taxes" shares only half: a new step
}
export function keepSteps(old, lines) {
  const used = new Set();
  const same = lines.map(text => { const hit = old.find(s => s.text === text && !used.has(s.id)); if (hit) used.add(hit.id); return hit; });
  return lines.map((text, i) => {
    if (same[i]) return same[i];
    const there = old[i];
    if (there && !used.has(there.id) && !lines.includes(there.text) && reworded(there.text, text)) { used.add(there.id); return { ...there, text }; }
    return { id: newId(), text, done: false };
  });
}

function QuietEmpty({ title, help }) {
  return <div className="horizon-quiet-empty ll-polished"><HairlineEmpty empty={false} asset="./assets/hairline/horizon-plans-quiet.svg" title={title} help={help} /></div>;
}

// The phase/plan editor. One <dialog> in <body>, created on first use; each opening gets fresh fields (key).
function HorizonDialog({ open, onClose, selectedPhase, onSaved }) {
  const dialog = useRef(null);
  useLayoutEffect(() => { if (!open.closed) dialog.current.showModal(); }, [open.n]);
  const close = () => { dialog.current.close(); onClose(); };
  let title = "", body = null, submit = () => {};
  if (open.kind === "phase") {
    const p = phaseById(open.id), last = phaseById(selectedPhase), date = today(), pinned = plan().currentPhaseId === p?.id;
    title = t(p ? "编辑阶段" : "开始一个新阶段", p ? "Edit phase" : "Start a new phase", p ? "Phase bearbeiten" : "Neue Phase beginnen");
    body = <>
      <label>{t("阶段名称", "Phase name", "Name der Phase")}<input name="name" required maxLength={160} defaultValue={p?.name ?? ""} placeholder={t("例如：把生活节奏找回来", "e.g. Find a steadier rhythm", "z. B. Einen ruhigeren Rhythmus finden")} /></label>
      <div className="horizon-form-pair"><label>{t("开始日期", "Start", "Beginn")}<input name="startDate" type="date" max="9999-12-31" required defaultValue={p?.startDate || date} /></label><label>{t("结束／回看日期", "End / review date", "Ende / Rückblick")}<input name="endDate" type="date" max="9999-12-31" required defaultValue={p?.endDate || date} /></label></div>
      <label>{t("这一阶段，什么最重要？", "What matters in this phase?", "Was ist in dieser Phase wichtig?")}<textarea name="focus" rows={3} maxLength={10000} defaultValue={p?.focus ?? ""}></textarea></label>
      <label className="horizon-choice"><input name="pin" type="checkbox" defaultChecked={!p || pinned} disabled={p?.status === "closed"} /><span>{t("置为当前阶段；不自动结束其他阶段", "Pin as current; other phases are not automatically closed", "Als aktuell anheften; andere Phasen nicht automatisch schließen")}</span></label>
      {!p && last ? <label className="horizon-choice"><input name="carry" type="checkbox" /><span>{t("带入所看阶段未完成的计划，回看日改为新阶段结束日", "Carry unfinished plans from the viewed phase; review dates become the new end date", "Offene Pläne der angezeigten Phase übernehmen; Rückblickdatum wird das neue Enddatum")}</span></label> : null}
    </>;
    submit = f => {
      if (f.endDate.value < f.startDate.value) { f.endDate.setCustomValidity(t("结束日期不能早于开始日期", "End must not precede start", "Das Ende darf nicht vor dem Beginn liegen")); f.endDate.reportValidity(); return; }
      const now = Date.now(), id = p?.id || newId();
      if (!f.name.value.trim()) return;
      onSaved(id); close();
      commit(db => {
        const old = plan();
        // The phase as it is now, not as it was when the dialog opened: a sync meanwhile must not be undone (M6-4).
        const cur = old.phases.find(item => item.id === id) || p;
        const data = { ...(cur || {}), id, name: f.name.value.trim(), focus: f.focus.value.trim(), startDate: f.startDate.value, endDate: f.endDate.value, status: cur?.status || "active", updatedAt: now, createdAt: cur?.createdAt || now, events: [...(cur?.events || []), { type: cur ? "edited" : "created", date: stamp(), detail: cur ? `${cur.startDate} → ${cur.endDate} / ${f.startDate.value} → ${f.endDate.value}` : "" }] };
        db.planning = { ...old, phases: [...old.phases.filter(item => item.id !== data.id), data], currentPhaseId: f.pin.checked && data.status !== "closed" ? data.id : old.currentPhaseId === data.id ? "" : old.currentPhaseId };
        if (f.carry?.checked && last) db.longTermGoals = [...goalsOf(), ...carryGoals(goalsOf(), last.id, data, newId, stamp())];
      });
    };
  } else if (open.kind === "close") {
    const p = phaseById(open.id);
    title = t("回看这一阶段", "Review this phase", "Diese Phase reflektieren");
    body = p && <>
      <p>{`${p.name} · ${dateLabel(p.startDate)} — ${dateLabel(p.endDate)}`}</p>
      <label>{t("留下什么？下一阶段想怎样？", "What stays? What changes next?", "Was bleibt? Was soll sich ändern?")}<textarea name="review" rows={6} maxLength={10000}></textarea></label>
      <p className="horizon-form-help">{t("归档会保存计划与步骤的当时快照。未完成的计划不会自动删除或顺延。", "Archiving keeps a snapshot of plans and steps. Unfinished plans are not deleted or automatically extended.", "Das Archiv speichert Pläne und Schritte als Momentaufnahme. Offenes wird nicht gelöscht oder automatisch verlängert.")}</p>
    </>;
    submit = f => {
      if (!p) return;
      const now = stamp(), review = f.review.value.trim();
      close();
      commit(db => {
        // Write into the phase that is stored now; the one captured at opening may have been replaced by a sync (M6-4).
        const old = plan(), cur = old.phases.find(item => item.id === p.id);
        if (!cur) return;
        const closed = { ...cur, status: "closed", closedAt: now, review, snapshot: snapshot(goalsOf().filter(g => g.phaseId === p.id)), updatedAt: Date.now(), events: [...(cur.events || []), { type: "closed", date: now, detail: review }] };
        db.planning = { ...old, phases: old.phases.map(item => (item.id === p.id ? closed : item)), currentPhaseId: old.currentPhaseId === p.id ? "" : old.currentPhaseId };
      });
    };
  } else {
    const goal = goalsOf().find(g => g.id === open.id), p = phaseById(selectedPhase), unbound = open.unbound;
    const phases = plan().phases.filter(x => x.status !== "closed" || x.id === goal?.phaseId);
    const wanted = goal ? (goal.phaseId || "") : (unbound ? "" : selectedPhase);
    title = t(goal ? "编辑计划" : "添加计划", goal ? "Edit plan" : "Add a plan", goal ? "Plan bearbeiten" : "Plan hinzufügen");
    body = <>
      <label>{t("我想做到什么？", "What would you like to do?", "Was möchtest du erreichen?")}<input name="name" required maxLength={160} defaultValue={goal?.name ?? ""} /></label>
      <div className="horizon-form-pair">
        <label>{t("所属阶段", "Phase", "Phase")}<select name="phaseId" defaultValue={phases.some(x => x.id === wanted) ? wanted : ""}>
          <option value="">{t("长期事项 · 不绑阶段", "Ongoing · no phase", "Dauerhaft · ohne Phase")}</option>
          {phases.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select></label>
        <label>{t("领域（也可自定义）", "Area (or your own)", "Bereich (auch eigene möglich)")}<input name="area" list="horizonAreas" maxLength={80} defaultValue={areaName(goal?.area || open.area)} /><datalist id="horizonAreas">{Object.values(areas()).map(a => <option key={a} value={a}></option>)}</datalist></label>
      </div>
      <label>{t("下一小步", "Next small step", "Der nächste kleine Schritt")}<textarea name="nextAction" rows={2} maxLength={2000} defaultValue={goal?.nextAction ?? ""}></textarea></label>
      <label>{t("步骤 · 每行一个，最多 20 项", "Steps · one per line, up to 20", "Schritte · einer je Zeile, bis zu 20")}<textarea name="steps" rows={4} maxLength={8000} defaultValue={(goal?.steps || []).map(s => s.text).join("\n")}></textarea></label>
      <div className="horizon-form-pair"><label>{t("开始日期", "Start", "Beginn")}<input name="startDate" type="date" defaultValue={goal ? (goal.startDate || "") : unbound ? today() : (p?.startDate || today())} /></label><label>{t("回看／截止日期", "Review / due date", "Rückblick / Fälligkeit")}<input name="reviewDate" type="date" defaultValue={goal ? (goal.reviewDate || "") : unbound ? "" : (p?.endDate || "")} /></label></div>
      <label>{t("状态", "Status", "Status")}<select name="status" defaultValue={goal?.status || "active"}>{["active", "paused", "completed"].map(status => <option key={status} value={status}>{tr(`longTerm.${status}`)}</option>)}</select></label>
    </>;
    submit = f => {
      const lines = f.steps.value.split("\n").map(s => s.trim()).filter(Boolean);
      if (lines.length > 20) { f.steps.setCustomValidity(t("最多 20 个步骤", "Up to 20 steps", "Bis zu 20 Schritte")); f.steps.reportValidity(); return; }
      if (f.startDate.value && f.reviewDate.value && f.reviewDate.value < f.startDate.value) { f.reviewDate.setCustomValidity(t("回看日期不能早于开始日期", "Review date must not precede start", "Rückblickdatum darf nicht vor dem Beginn liegen")); f.reviewDate.reportValidity(); return; }
      const area = Object.entries(areas()).find(([, label]) => label === f.area.value)?.[0] || f.area.value.trim() || "life";
      if (!f.name.value.trim()) return;
      const id = goal?.id || newId();
      close();
      commit(db => {
        // The plan as stored now (a sync may have ticked steps since the dialog opened, M6-4).
        const cur = goalsOf().find(g => g.id === id) || goal;
        // Steps left as shown keep the stored list (a step another device added meanwhile stays); edited steps are
        // matched to the stored ones, and stored steps the dialog never showed are kept too (M6-4).
        const shown = (goal?.steps || []).map(s => s.text), shownIds = new Set((goal?.steps || []).map(s => s.id));
        const edited = shown.join("\n") !== lines.join("\n");
        const kept = keepSteps(cur?.steps || [], lines);
        const steps = !edited ? (cur?.steps || []) : [...kept, ...(cur?.steps || []).filter(s => !shownIds.has(s.id) && !kept.some(k => k.id === s.id))];
        const now = stamp(), status = f.status.value;
        const type = !cur ? "created" : status === "completed" && cur.status !== "completed" ? "completed" : status === "paused" ? "paused" : cur.status === "completed" && status === "active" ? "reopened" : "edited";
        const data = { ...(cur || {}), id, name: f.name.value.trim(), area, phaseId: f.phaseId.value, nextAction: f.nextAction.value.trim(), startDate: f.startDate.value, reviewDate: f.reviewDate.value, status, steps, createdAt: cur?.createdAt || Date.now(), updatedAt: Date.now(), completedAt: status === "completed" ? (cur?.completedAt || now) : "", events: [...(cur?.events || []), { type, date: now, detail: "" }] };
        db.longTermGoals = [...goalsOf().filter(g => g.id !== id), data];
      });
    };
  }
  return createPortal(
    <dialog className="horizon-dialog" id="horizonDialog" aria-labelledby="horizonDialogTitle" ref={dialog} onClose={onClose}>
      <form id="horizonForm" key={open.n} onInput={ev => ev.currentTarget.querySelectorAll("input,textarea").forEach(f => f.setCustomValidity(""))} onSubmit={ev => { ev.preventDefault(); submit(ev.currentTarget.elements); }}>
        <header><h2 id="horizonDialogTitle">{title}</h2><button type="button" className="icon-button" data-close="" aria-label={t("关闭", "Close", "Schließen")} onClick={close}>×</button></header>
        {body}
        <p id="horizonFormError" role="alert"></p>
        <footer><button type="button" className="secondary-button" data-close="" onClick={close}>{t("取消", "Cancel", "Abbrechen")}</button><button type="submit" className="primary-button">{t("保存", "Save", "Speichern")}</button></footer>
      </form>
    </dialog>,
    document.body,
  );
}

function Workspace({ selected, select, edit }) {
  const host = useRef(null), plans = useRef(null), note = useRef(null), switched = useRef(false);
  const data = plan();
  const selectedPhase = viewedPhase(selected);
  const current = phaseById(data.currentPhaseId), p = phaseById(selectedPhase), closed = p?.status === "closed";
  const phaseGoals = closed && Array.isArray(p.snapshot) ? snapshot(p.snapshot) : goalsOf().filter(g => g.phaseId && g.phaseId === p?.id);
  const ongoing = goalsOf().filter(g => !g.phaseId || !phaseById(g.phaseId));
  // Phase board (user 10/21): every running phase side by side — one large, two in two columns, more in a grid.
  // An archived phase joins the board while it is being looked at. Click a phase to show its plans below.
  const archived = data.phases.filter(x => x.status === "closed");
  const board = data.phases.filter(x => x.status !== "closed").sort((x, y) => (y.id === data.currentPhaseId) - (x.id === data.currentPhaseId) || x.startDate.localeCompare(y.startDate));
  if (closed && p) board.push(p);
  useLayoutEffect(() => {
    if (switched.current) { switched.current = false; restartClass(plans.current, "is-switched", 700); }
    observeScrollReveal(host.current);
    const field = note.current;
    if (field && document.activeElement !== field && field.value !== data.note) field.value = data.note;
  });
  const pick = (ev, id) => { if (ev.target.closest("button,select,a") || selectedPhase === id) return; switched.current = true; select(id); };
  const pin = x => commit(db => {
    const old = plan(); // the stored phase, not the rendered copy (M6-4)
    db.planning = { ...old, currentPhaseId: x.id, phases: old.phases.map(i => (i.id === x.id ? { ...i, events: [...(i.events || []), { type: "pinned", date: stamp(), detail: "" }], updatedAt: Date.now() } : i)) };
  });
  const phaseCard = x => {
    const xc = x.status === "closed", goals = xc && Array.isArray(x.snapshot) ? x.snapshot : goalsOf().filter(g => g.phaseId === x.id), done = goals.filter(g => g.status === "completed").length;
    const steps = goals.flatMap(g => g.steps || []), pct = steps.length ? Math.round(steps.filter(s => s.done).length / steps.length * 100) : goals.length ? Math.round(done / goals.length * 100) : 0;
    const xdue = !xc && x.endDate < today(), label = xc ? t("已归档", "Archived", "Archiviert") : xdue ? t("已到回看日期", "Review date reached", "Rückblickdatum erreicht") : x.startDate > today() ? t("尚未开始", "Upcoming", "Noch nicht begonnen") : t("推进中", "In progress", "In Arbeit");
    const pinned = data.currentPhaseId === x.id, sel = p?.id === x.id;
    return (
      <section key={x.id} className={`horizon-phase-card${sel ? " is-selected" : ""}${xc ? " is-archived" : ""}`} data-phase-card={x.id} tabIndex={0} role="button" aria-pressed={String(sel)} aria-label={x.name}
        onClick={ev => pick(ev, x.id)} onKeyDown={ev => { if (ev.target === ev.currentTarget && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); pick(ev, x.id); } }}>
        <div className="horizon-phase-top"><span className="horizon-eyebrow">{pinned ? t("当前阶段", "CURRENT PHASE", "AKTUELLE PHASE") : xc ? t("已归档阶段", "ARCHIVED PHASE", "ARCHIVIERTE PHASE") : t("阶段方向", "PHASE FOCUS", "PHASENFOKUS")}</span><span className="horizon-phase-state">{label}</span></div>
        <h3>{x.name}</h3><p className="horizon-phase-focus">{x.focus || t("把这个阶段最想推进的事情写下来。", "Write down what matters in this phase.", "Festhalten, was in dieser Phase zählt.")}</p>
        <div className="horizon-phase-progress" aria-label={`${pct}%`}><i style={{ width: `${pct}%` }}></i></div>
        <div className="horizon-phase-meta"><span>{`${dateLabel(x.startDate)} — ${dateLabel(x.endDate)}`}</span><span>{`${done} / ${goals.length} ${t("计划已完成", "plans completed", "Pläne abgeschlossen")}`}</span></div>
        <div className="horizon-phase-actions">{!xc ? <>
          <button type="button" className="secondary-button" data-phase-edit={x.id} onClick={() => edit({ kind: "phase", id: x.id })}>{xdue ? t("调整／延长", "Adjust / extend", "Anpassen / verlängern") : t("编辑", "Edit", "Bearbeiten")}</button>
          <button type="button" className="text-button" data-phase-close={x.id} onClick={() => edit({ kind: "close", id: x.id })}>{t("回看与归档", "Review & archive", "Reflektieren & archivieren")}</button>
          {!pinned ? <button type="button" className="text-button" data-phase-pin={x.id} onClick={() => pin(x)}>{t("置为当前", "Pin as current", "Als aktuell anheften")}</button> : null}
        </> : null}</div>
        {xc ? <div className="horizon-phase-review"><strong>{t("阶段回看", "Phase reflection", "Phasenrückblick")}</strong><p>{x.review || t("没有额外文字。", "No additional writing.", "Kein zusätzlicher Text.")}</p><button type="button" className="secondary-button" data-phase-next="" onClick={() => edit({ kind: "phase" })}>{t("开始下一阶段", "Start the next phase", "Nächste Phase beginnen")}</button></div> : null}
      </section>
    );
  };
  const planTitle = t("阶段计划", "Plans for this phase", "Pläne für diese Phase");
  return (
    <div id="longRangeWorkspace" ref={host}>
      <div className="horizon-pin"><span className="horizon-pin-icon"><Icon name="target" /></span><span><small>{t("当前阶段 · 始终置顶", "CURRENT PHASE · PINNED", "AKTUELLE PHASE · ANGEHEFTET")}</small><strong>{current?.name || t("先确定这一阶段的重点", "Choose the focus for this phase", "Den Fokus für diese Phase wählen")}</strong></span>{current ? <button className="text-button" id="horizonBackCurrent" type="button" onClick={() => select(data.currentPhaseId)}>{t("查看", "View", "Ansehen")}</button> : null}</div>
      <header className="horizon-heading"><PageArt name="horizon-plans-quiet" /><div><span className="kicker">{t("把目光放远，也把下一步放近", "A LONG VIEW. A SMALL NEXT STEP.", "WEITER DENKEN. KLEIN ANFANGEN.")}</span><h2>{t("这一阶段，为重要的事留位置。", "Make room for what matters.", "Raum für das Wesentliche.")}</h2><p>{t("不必一次完成。知道重点，然后慢慢靠近。", "Not all at once. Know your focus, then move towards it.", "Nicht alles auf einmal. Den Fokus kennen und ihm näherkommen.")}</p></div><button type="button" className="primary-button" id="horizonNewPhase" onClick={() => edit({ kind: "phase" })}>{t("＋ 新阶段", "＋ New phase", "＋ Neue Phase")}</button></header>
      {board.length ? <div className="horizon-phase-board" data-count={Math.min(board.length, 3)}>{board.map(phaseCard)}</div> : (
        <section className="horizon-phase-card horizon-phase-card--intro"><div className="horizon-phase-empty ll-polished">
          <HairlineEmpty empty={false} asset="./assets/hairline/horizon-phase-empty.svg" title={t("接下来几个月，你想靠近什么？", "What would you like to move towards?", "Was möchtest du in den nächsten Monaten erreichen?")} help={t("定一个有起止日期的阶段，再把方向拆成几张计划卡。原有长期事项都保留在下面。", "Set a dated phase, then give each direction a plan card. Existing ongoing plans are kept below.", "Eine Phase mit Anfang und Ende festlegen, dann Richtungen als Plankarten gestalten. Vorhandene Pläne bleiben unten erhalten.")} />
          <button type="button" className="primary-button" id="horizonEmptyStartPhase" onClick={() => edit({ kind: "phase" })}>{t("开始第一个阶段", "Start your first phase", "Erste Phase beginnen")}</button>
        </div></section>
      )}
      {archived.length ? <label className="horizon-archive-select"><span>{`${t("已归档阶段", "Archived phases", "Archivierte Phasen")} · ${archived.length}`}</span>
        <select id="horizonPhaseSelect" key={closed ? p.id : ""} defaultValue={closed ? p.id : ""} onChange={ev => select(ev.target.value || data.currentPhaseId)}>
          <option value="">{t("查看已归档…", "View archived…", "Archiv ansehen …")}</option>
          {archived.map(phase => <option key={phase.id} value={phase.id}>{phase.name}</option>)}
        </select></label> : null}
      <section className="horizon-section" ref={plans}><header><div><span className="kicker">{t("几条方向，慢慢推进", "A FEW DIRECTIONS, SMALL STEPS", "WENIGE RICHTUNGEN, KLEINE SCHRITTE")}</span><h3>{p ? `${planTitle} · ` : planTitle}{p ? <span className="horizon-plan-phase">{p.name}</span> : null}</h3></div>
        {!closed ? <button type="button" className="secondary-button" id="horizonAddPlan" onClick={() => edit(p ? { kind: "goal", area: "work" } : { kind: "phase" })}>{t("＋ 添加计划", "＋ Add plan", "＋ Plan hinzufügen")}</button> : null}</header>
        <div className="horizon-goal-grid">{phaseGoals.length
          ? phaseGoals.sort((a, b) => areaName(a.area).localeCompare(areaName(b.area))).map(g => <GoalCard key={g.id} goal={g} readOnly={closed} onEdit={edit} />)
          : <QuietEmpty title={t("先写一件小事", "Start with one small thing", "Mit einer kleinen Sache beginnen")} help={t("可以从健康、学习、工作或生活中的一件小事开始。", "Start with something in health, learning, work or life.", "Mit etwas für Gesundheit, Lernen, Arbeit oder Alltag beginnen.")} />}</div>
      </section>
      <section className="horizon-section horizon-ongoing"><header><div><span className="kicker">{t("不绑阶段，也不会忘", "BEYOND A SINGLE PHASE", "ÜBER EINE PHASE HINAUS")}</span><h3>{t("长期事项", "Ongoing plans", "Dauerhafte Vorhaben")}</h3></div><button type="button" className="text-button" id="horizonAddOngoing" onClick={() => edit({ kind: "goal", area: "life", unbound: true })}>{t("＋ 添加事项", "＋ Add item", "＋ Vorhaben hinzufügen")}</button></header>
        <div className="horizon-goal-grid">{ongoing.length
          ? ongoing.map(g => <GoalCard key={g.id} goal={g} readOnly={false} onEdit={edit} />)
          : <QuietEmpty title={t("长期事项也可以单独放", "Ongoing items live here too", "Dauerhafte Vorhaben auch hier")} help={t("报税、未来安排或暂时不属于某个阶段的计划，可以放在这里。", "Tax filing, future dates or plans not tied to a phase belong here.", "Steuererklärung, spätere Termine oder Pläne ohne feste Phase finden hier Platz.")} />}</div>
      </section>
      <div className="horizon-writing-grid"><section className="horizon-note"><header><span className="kicker">{t("随手放在这里", "KEEP IT HERE", "HIER FESTHALTEN")}</span><h3>{t("长期便笺", "A longer-term note", "Eine längerfristige Notiz")}</h3></header>
        <label className="sr-only" htmlFor="horizonNoteText">{t("长期便笺正文", "Long-term note text", "Text der langfristigen Notiz")}</label>
        <textarea id="horizonNoteText" ref={note} maxLength={30000} rows={7} placeholder={t("未来想做的事、还没成形的念头……", "Future ideas, things not quite formed yet…", "Ideen für später, noch unfertige Gedanken …")} defaultValue={data.note}
          onInput={ev => { const text = ev.target.value; updateData(db => { db.planning = { ...plan(), note: text, updatedAt: Date.now() }; }); }}></textarea>
        <small id="horizonNoteStatus" role="status">{t("跨阶段保留 · 自动保存", "Kept across phases · autosaved", "Bleibt über Phasen hinweg · automatisch gespeichert")}</small></section></div>
      <details className="horizon-phase-history"><summary>{t("阶段推进记录", "Phase history", "Phasenverlauf")}</summary>{p
        ? [...p.events].reverse().map((event, i) => <p key={i}><time>{dateLabel(String(event.date).slice(0, 10))}</time><strong>{eventText(event)}</strong><span>{event.detail}</span></p>)
        : t("开始阶段后，这里会留下日期与调整记录。", "Dates and changes appear here once you start a phase.", "Nach dem Start erscheinen hier Daten und Änderungen.")}</details>
    </div>
  );
}

export function LongRangeView() {
  useData();
  const shown = useViewTick("longrange"); // drawn from the first visit on (renderLongRange), like the old script
  const [selected, select] = useState(undefined);
  const [dialog, setDialog] = useState(null);
  const edit = what => setDialog(prev => ({ ...what, n: (prev?.n || 0) + 1 }));
  return (
    <section className="view longrange-workspace" id="longrangeView">
      {shown ? <Workspace selected={selected} select={select} edit={edit} /> : <div id="longRangeWorkspace"></div>}
      {dialog ? <HorizonDialog open={dialog} onClose={() => setDialog(d => d && { ...d, closed: true })} selectedPhase={viewedPhase(selected)} onSaved={select} /> : null}
    </section>
  );
}
