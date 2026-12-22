// Shell (layer ① stand-in: sidebar + toolbar) and the board (layer ③ react-grid-layout).
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { motion, AnimatePresence } from "motion/react";
import GridLayout, { useContainerWidth } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import { Button, DialogTrigger, Popover, Dialog, ToggleButton, Tooltip, TooltipTrigger } from "react-aria-components";
import { LayoutGrid, CheckSquare, Flag, ListTree, Euro, TrendingUp, Repeat, Settings, Plus, Undo2, RotateCcw, X, ChevronLeft } from "lucide-react";
import { useStore, actions, tierOf, snapToTiers, TIERS } from "./store.js";
import { MODULES, tone } from "./modules.jsx";
import "./tokens.css";
import "./app.css";

const TIER_NAME = { S: "小", M: "中", T: "竖", L: "大", W: "长条", X: "整行" };

function Sidebar() {
  const groups = [[["今日", LayoutGrid], ["本周", CheckSquare], ["长期", Flag]], [["时间线", ListTree], ["记账", Euro], ["复盘", TrendingUp]], [["习惯", Repeat]]];
  return (
    <nav className="sidebar">
      <div className="brand"><span className="logo"><Sprout2 /></span><span><b>Life Ledger</b><small>DEEP REVIEW</small></span><ChevronLeft size={14} className="collapse" /></div>
      {groups.map((g, gi) => (
        <div key={gi} className="nav-group">{g.map(([n, I]) => (
          <a key={n} className={n === "今日" ? "on" : ""}>{n === "今日" && <motion.span layoutId="nav-on" className="nav-on" />}<I size={16} strokeWidth={1.9} /><span>{n}</span></a>
        ))}</div>
      ))}
      <div className="side-quote"><p>Nothing is worth more than this day.</p><small>Goethe</small></div>
      <a className="bottom"><Settings size={16} strokeWidth={1.9} /><span>设置</span></a>
    </nav>
  );
}
const Sprout2 = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="13" cy="4" r="1.6" /><path d="M8 21l3-6 3 2v4M11 15l-1-5 4 2 3 1M10 10l-3 2" /></svg>);

function Library() {
  const hidden = useStore((s) => s.hidden);
  return (
    <DialogTrigger>
      <Button className="tb-btn"><Plus size={15} />添加模块</Button>
      <Popover placement="bottom end" className="pop">
        <Dialog className="library" aria-label="组件库">
          <h4>组件库</h4>
          {hidden.length === 0 && <p className="muted">所有模块都已在今日页上。移除的模块会回到这里。</p>}
          {hidden.map((id) => (
            <div key={id} className="lib-row"><b>{MODULES[id].title}</b>
              <span>{MODULES[id].tiers.map((t) => <Button key={t} className="chip" onPress={() => actions.show(id, t)}>{TIER_NAME[t]}</Button>)}</span>
            </div>
          ))}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

function EditBar({ id, tier }) {
  return (
    <div className="edit-bar no-drag" onPointerDown={(e) => e.stopPropagation()}>
      {MODULES[id].tiers.map((t) => (
        <Button key={t} className={`size-chip ${t === tier ? "on" : ""}`} aria-label={`尺寸：${TIER_NAME[t]}`} onPress={() => actions.resize(id, t)}>{TIER_NAME[t]}</Button>
      ))}
      <Button className="remove" aria-label="移除模块" onPress={() => actions.hide(id)}><X size={13} strokeWidth={2.6} /></Button>
    </div>
  );
}

// Pointer glow + lift like the current app's decorateMotionSurfaces (CSS reads --mx/--my).
const glow = (e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`); e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`); };

function Board({ editing }) {
  const layout = useStore((s) => s.layout);
  const { width, containerRef, mounted } = useContainerWidth();
  const items = layout.map((it) => ({ ...it, constraints: [snapToTiers(MODULES[it.i].tiers)] }));
  return (
    <div ref={containerRef} className={`board ${editing ? "editing" : ""}`}>
      {mounted && (
        <GridLayout width={width} layout={items}
          gridConfig={{ cols: 4, rowHeight: 158, margin: [18, 18], containerPadding: [0, 0] }}
          dragConfig={{ enabled: editing, cancel: ".no-drag", enableUserSelectHack: false }}
          resizeConfig={{ enabled: editing, handles: ["se"] }}
          onDragStart={() => actions.remember()} onResizeStart={() => actions.remember()}
          onLayoutChange={actions.setLayout}
          onDragStop={(l) => { actions.setLayout(l); actions.settle(); }} onResizeStop={(l) => { actions.setLayout(l); actions.settle(); }}>
          {layout.map((it) => {
            const tier = tierOf(it.w, it.h); const { C } = MODULES[it.i];
            return (
              <div key={it.i} className={`card ${MODULES[it.i].dark ? "dark" : ""}`} style={MODULES[it.i].tone ? tone(MODULES[it.i].tone) : undefined}
                onPointerMove={glow}>
                {editing && <EditBar id={it.i} tier={tier} />}
                <motion.div key={tier} className="card-body" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.22 }}>
                  <C tier={tier} />
                </motion.div>
              </div>
            );
          })}
        </GridLayout>
      )}
    </div>
  );
}

function App() {
  const [editing, setEditing] = useState(false);
  const canUndo = useStore((s) => s.past.length > 0);
  useEffect(() => {
    const k = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.target.closest("textarea,input")) { e.preventDefault(); actions.undo(); }
      if (e.key === "Escape") setEditing(false);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);
  return (
    <div className="app">
      <Sidebar />
      <main>
        <header className="toolbar">
          <div><h1>今日</h1><p>12月22日 星期二 · 已保存在本机</p></div>
          <div className="tb-actions">
            <AnimatePresence>{editing && (
              <motion.div className="tb-edit" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}>
                <Button className="tb-btn" isDisabled={!canUndo} onPress={actions.undo}><Undo2 size={15} />撤销</Button>
                <Button className="tb-btn" onPress={actions.reset}><RotateCcw size={15} />恢复默认</Button>
                <Library />
              </motion.div>
            )}</AnimatePresence>
            <ToggleButton isSelected={editing} onChange={setEditing} className="tb-btn primary"><LayoutGrid size={15} />{editing ? "完成" : "编辑布局"}</ToggleButton>
          </div>
        </header>
        {editing && <p className="edit-hint">拖动卡片换位置 · 拖右下角改大小（自动吸附到允许的尺寸）· 点尺寸或 × 也行 · ⌘Z 撤销 · Esc 完成</p>}
        <Board editing={editing} />
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
