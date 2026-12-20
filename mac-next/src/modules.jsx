// Layer ⑥: each module renders DIFFERENT content per size tier (bigger = more information, not bigger pixels).
// Behaviour from React Aria (④), look from tokens.css (⑤), springs from Motion (⑦), data from store (②).
import { useEffect, useRef, useState } from "react";
import { motion, animate } from "motion/react";
import { Radio, RadioGroup, ToggleButton, Button, TextArea, TextField } from "react-aria-components";
import {
  Dumbbell, BookOpen, Droplets, Moon, Languages, Footprints, PenLine, Check, Plus,
  CloudSun, Mic, Frown, Meh, Smile, Laugh, Annoyed,
} from "lucide-react";
import { useStore, actions } from "./store.js";

const spring = { snappy: { type: "spring", stiffness: 520, damping: 34 }, soft: { type: "spring", stiffness: 260, damping: 26 } };

export const HABITS = [
  { id: "move", name: "运动", Icon: Dumbbell, c: "var(--h-coral)" },
  { id: "read", name: "阅读", Icon: BookOpen, c: "var(--h-amber)" },
  { id: "water", name: "喝水", Icon: Droplets, c: "var(--h-sky)" },
  { id: "sleep", name: "早睡", Icon: Moon, c: "var(--h-indigo)" },
  { id: "german", name: "德语", Icon: Languages, c: "var(--h-teal)" },
  { id: "walk", name: "散步", Icon: Footprints, c: "var(--h-lime)" },
  { id: "journal", name: "日记", Icon: PenLine, c: "var(--h-pink)" },
];
const MOODS = [
  { id: 1, label: "很糟", Icon: Frown, c: "var(--mood-1)" },
  { id: 2, label: "低落", Icon: Annoyed, c: "var(--mood-2)" },
  { id: 3, label: "平静", Icon: Meh, c: "var(--mood-3)" },
  { id: 4, label: "不错", Icon: Smile, c: "var(--mood-4)" },
  { id: 5, label: "很棒", Icon: Laugh, c: "var(--mood-5)" },
];
const streak = (hist, today) => { let n = today ? 1 : 0; for (let k = hist.length - 1; k >= 0 && hist[k]; k--) n++; return n; };
const Head = ({ title, right }) => <header className="m-head"><span>{title}</span>{right}</header>;

function CountUp({ value }) {
  const [n, setN] = useState(value); const from = useRef(value);
  useEffect(() => { const c = animate(from.current, value, { duration: 0.45, onUpdate: (v) => setN(Math.round(v)) }); from.current = value; return () => c.stop(); }, [value]);
  return <>{n}</>;
}

function Ring({ pct, size, stroke = 9, color = "var(--h-lime)", children }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(28,28,30,.07)" strokeWidth={stroke} fill="none" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} initial={false} animate={{ strokeDashoffset: c * (1 - pct) }} transition={spring.soft}
          transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div className="ring-core">{children}</div>
    </div>
  );
}

/* ───────── 今日进度 S / M ───────── */
export function Progress({ tier }) {
  const done = useStore((s) => s.done); const history = useStore((s) => s.history);
  const n = HABITS.filter((h) => done[h.id]).length;
  const week = Array.from({ length: 6 }, (_, k) => HABITS.filter((h) => history[h.id][29 + k]).length).concat(n);
  return (
    <div className={`progress t-${tier}`}>
      <Ring pct={n / HABITS.length} size={tier === "S" ? 96 : 104}>
        <b><CountUp value={n} /></b><small>/{HABITS.length}</small>
      </Ring>
      <div className="progress-side">
        <Head title="今日进度" />
        {tier === "S" ? <p className="muted">{n === HABITS.length ? "全部完成" : `还差 ${HABITS.length - n} 项`}</p> : (
          <div className="bars">
            {week.map((v, k) => (
              <div key={k} className={`bar ${k === 6 ? "today" : ""}`}>
                <motion.i initial={false} animate={{ height: `${(v / 7) * 100}%` }} transition={spring.soft} />
                <span>{"一二三四五六日"[k]}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────── 名言 S / M / L ───────── */
export function Quote({ tier }) {
  const quotes = [
    { t: "种一棵树最好的时间是十年前，其次是现在。", a: "谚语" },
    { t: "我们反复做的事情造就了我们。卓越不是一种行为，而是一种习惯。", a: "Will Durant" },
  ];
  const [k, setK] = useState(0); const q = quotes[k];
  return (
    <div className={`quote t-${tier}`}>
      <span className="quote-mark">“</span>
      <motion.p key={k} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>{tier === "S" ? quotes[0].t : q.t}</motion.p>
      {tier !== "S" && <footer><span>— {q.a}</span>
        {tier === "L" && <Button className="ghost" onPress={() => setK((k + 1) % quotes.length)}>换一句</Button>}</footer>}
    </div>
  );
}

/* ───────── 心情 S / M / T / L ───────── */
function MoodDots({ big }) {
  const mood = useStore((s) => s.mood);
  return (
    <RadioGroup aria-label="今天的心情" orientation="horizontal" value={mood ? String(mood) : null}
      onChange={(v) => actions.setMood(Number(v))} className={`mood-dots ${big ? "big" : ""}`}>
      {MOODS.map((m) => (
        <Radio key={m.id} value={String(m.id)} className="mood-dot" style={{ "--c": m.c }} aria-label={m.label}>
          {({ isSelected }) => (<>
            {isSelected && <motion.span layoutId={`mood-sel-${big}`} className="mood-sel" transition={spring.snappy} />}
            <m.Icon size={big ? 22 : 18} strokeWidth={2} />
            {big && <small>{m.label}</small>}
          </>)}
        </Radio>
      ))}
    </RadioGroup>
  );
}
function MoodMonth({ days }) {
  const mood = useStore((s) => s.mood);
  const all = [...days, mood];
  return (
    <div className="mood-month" aria-label="本月心情"><span className="mm-label">12 月</span>
      {Array.from({ length: 31 }, (_, d) => <i key={d} style={{ background: all[d] ? `var(--mood-${all[d]})` : undefined }} className={d === days.length ? "today" : ""} />)}
    </div>
  );
}
export function Mood({ tier }) {
  const mood = useStore((s) => s.mood); const month = useStore((s) => s.moodMonth); const note = useStore((s) => s.note);
  const cur = MOODS.find((m) => m.id === mood);
  const title = <Head title="心情" right={cur && <em style={{ color: cur.c }}>{cur.label}</em>} />;
  return (
    <div className={`mood t-${tier}`} style={{ "--tint": cur ? cur.c : "transparent" }}>
      {title}
      <MoodDots big={tier !== "S" && tier !== "T"} />
      {tier === "M" && <div className="mood-week">{month.slice(-6).concat(mood).map((v, k) => <i key={k} style={{ background: v ? `var(--mood-${v})` : undefined }} />)}<span>近 7 天</span></div>}
      {(tier === "T" || tier === "L") && <>
        <TextField aria-label="一句备注" value={note} onChange={actions.setNote} className="note"><TextArea placeholder="为什么是这个心情？一句就好" rows={2} /></TextField>
        <MoodMonth days={month} />
      </>}
    </div>
  );
}

/* ───────── 基础目标（习惯） S / M / W / L / X ───────── */
function HabitToggle({ h, layout }) {
  const done = useStore((s) => s.done[h.id]); const hist = useStore((s) => s.history[h.id]);
  return (
    <ToggleButton isSelected={done} onChange={() => actions.toggleHabit(h.id)} className={`habit ${layout}`} style={{ "--c": h.c }} aria-label={h.name}>
      <motion.span className="habit-fill" initial={false} animate={{ scale: done ? 1 : 0, opacity: done ? 1 : 0 }} transition={spring.soft} />
      <span className="habit-icon"><h.Icon size={layout === "chip" ? 18 : 17} strokeWidth={2} /></span>
      {layout !== "chip" && <span className="habit-text"><b>{h.name}</b>{layout !== "tile-min" && <small>连续 {streak(hist, done)} 天</small>}</span>}
      {layout === "row" && <span className="habit-week">{hist.slice(-6).concat(done).map((v, k) => <i key={k} className={v ? "on" : ""} />)}</span>}
      <motion.span className="habit-check" initial={false} animate={{ scale: done ? 1 : 0.6, opacity: done ? 1 : 0 }} transition={spring.snappy}><Check size={12} strokeWidth={3} /></motion.span>
    </ToggleButton>
  );
}
export function Habits({ tier }) {
  const done = useStore((s) => s.done);
  const n = HABITS.filter((h) => done[h.id]).length;
  const next = HABITS.find((h) => !done[h.id]);
  const head = <Head title="基础目标" right={<span className="count">{n}/{HABITS.length}</span>} />;
  if (tier === "S") return (
    <div className="habits t-S">{head}
      {next ? <><HabitToggle h={next} layout="tile" /><p className="muted">下一个 · 点一下完成</p></> : <p className="all-done">今天全部完成 🎉</p>}
    </div>
  );
  const layout = { M: "chip", W: "tile", L: "tile", X: "row" }[tier];
  return (
    <div className={`habits t-${tier}`}>{head}
      <div className={`habit-grid g-${tier}`}>{HABITS.map((h) => <HabitToggle key={h.id} h={h} layout={layout} />)}</div>
    </div>
  );
}

/* ───────── 习惯走势 S / M / L ───────── */
export function Trend({ tier }) {
  const history = useStore((s) => s.history); const done = useStore((s) => s.done);
  const day = (k) => HABITS.filter((h) => (k === 35 ? done[h.id] : history[h.id][k])).length / HABITS.length;
  const last7 = Array.from({ length: 7 }, (_, k) => day(29 + k));
  const avg = Math.round((last7.reduce((a, b) => a + b, 0) / 7) * 100);
  if (tier === "S") return <div className="trend t-S"><Head title="习惯走势" /><b className="big-num">{avg}<small>%</small></b><p className="muted">近 7 天完成率</p></div>;
  if (tier === "M") return (
    <div className="trend t-M"><Head title="习惯走势" right={<span className="count">7 天 · {avg}%</span>} />
      <svg viewBox="0 0 300 70" preserveAspectRatio="none" className="spark">
        <defs><linearGradient id="tg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--h-lime)" stopOpacity=".35" /><stop offset="1" stopColor="var(--h-lime)" stopOpacity="0" /></linearGradient></defs>
        <path d={`M0 70 ${last7.map((v, k) => `L${k * 50} ${66 - v * 60}`).join(" ")} L300 70Z`} fill="url(#tg)" />
        <motion.path d={last7.map((v, k) => `${k ? "L" : "M"}${k * 50} ${66 - v * 60}`).join(" ")} fill="none" stroke="var(--h-lime)" strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
      </svg>
    </div>
  );
  return (
    <div className="trend t-L"><Head title="习惯走势 · 近 5 周" right={<span className="count">{avg}%</span>} />
      <div className="heat">{Array.from({ length: 36 }, (_, k) => <i key={k} style={{ opacity: 0.12 + day(k) * 0.88 }} />)}</div>
    </div>
  );
}

/* ───────── 每日日程 S / M / T ───────── */
const EVENTS = [
  { t: "09:30", end: "10:00", name: "站会", c: "var(--h-sky)" },
  { t: "11:00", end: "12:00", name: "德语课", c: "var(--h-teal)" },
  { t: "14:00", end: "15:30", name: "项目评审", c: "var(--h-coral)" },
  { t: "18:30", end: "19:30", name: "健身", c: "var(--h-amber)" },
];
export function Agenda({ tier }) {
  if (tier === "S") return <div className="agenda t-S"><Head title="下一个日程" /><b className="ev-name">{EVENTS[2].name}</b><p className="muted">{EVENTS[2].t}–{EVENTS[2].end} · 还有 1 小时 20 分</p></div>;
  return (
    <div className={`agenda t-${tier}`}><Head title="今天 · 4 个日程" />
      <ol className="timeline">{EVENTS.map((e, k) => (
        <li key={k} style={{ "--c": e.c }} className={k === 2 ? "now" : k < 2 ? "past" : ""}><time>{e.t}</time><span><b>{e.name}</b>{tier === "T" && <small>{e.t}–{e.end}</small>}</span></li>
      ))}</ol>
    </div>
  );
}

/* ───────── 每日复盘 S / M / L ───────── */
export function Review({ tier }) {
  const review = useStore((s) => s.review);
  return (
    <div className={`review t-${tier}`}><Head title="每日复盘" right={<Button className="icon-btn" aria-label="语音"><Mic size={15} /></Button>} />
      {tier === "S" ? <p className="muted">{review || "今天最值得记住的一件事？"}</p> :
        <TextField aria-label="每日复盘" value={review} onChange={actions.setReview} className="review-field"><TextArea placeholder="今天最值得记住的一件事？" /></TextField>}
    </div>
  );
}

/* ───────── 支出 S / M ───────── */
export function Spend({ tier }) {
  const amt = useStore((s) => s.spendToday);
  const cats = [{ n: "餐饮", v: 12, c: "var(--h-coral)" }, { n: "交通", v: 4.5, c: "var(--h-sky)" }, { n: "日用", v: 7, c: "var(--h-amber)" }];
  return (
    <div className={`spend t-${tier}`}><Head title="今日支出" right={<Button className="icon-btn add" aria-label="记一笔" onPress={() => actions.addSpend(5)}><Plus size={15} /></Button>} />
      <b className="big-num">€{amt.toFixed(2)}</b>
      {tier === "S" ? <p className="muted">本月 €612</p> : <>
        <div className="cat-bar">{cats.map((c) => <i key={c.n} style={{ flex: c.v, background: c.c }} />)}</div>
        <div className="cat-legend">{cats.map((c) => <span key={c.n}><i style={{ background: c.c }} />{c.n}</span>)}<span className="muted">本月 €612 / €900</span></div>
      </>}
    </div>
  );
}

/* ───────── 天气 S / M ───────── */
export function Weather({ tier }) {
  const temps = [2, 3, 5, 7, 8, 6, 4];
  const pts = temps.map((t, k) => `${k ? "L" : "M"}${k * (tier === "S" ? 30 : 60)} ${40 - t * 4}`).join(" ");
  return (
    <div className={`weather t-${tier}`}>
      <Head title="天气" right={<CloudSun size={18} color="var(--h-amber)" />} />
      <b className="big-num">7°<small> 多云</small></b>
      <svg viewBox={`0 0 ${tier === "S" ? 180 : 360} 44`} className="temp-curve" preserveAspectRatio="none"><path d={pts} fill="none" stroke="var(--h-amber)" strokeWidth="2" strokeLinecap="round" /></svg>
      <div className="temp-times"><span>9时</span><span>15时 8°</span><span>21时</span></div>
    </div>
  );
}

export const MODULES = {
  progress: { title: "今日进度", tiers: ["S", "M"], C: Progress },
  quote: { title: "名言", tiers: ["S", "M", "L"], C: Quote },
  mood: { title: "心情", tiers: ["S", "M", "T", "L"], C: Mood },
  habits: { title: "基础目标", tiers: ["S", "M", "W", "L", "X"], C: Habits },
  trend: { title: "习惯走势", tiers: ["S", "M", "L"], C: Trend },
  agenda: { title: "每日日程", tiers: ["S", "M", "T"], C: Agenda },
  review: { title: "每日复盘", tiers: ["S", "M", "L"], C: Review },
  spend: { title: "支出", tiers: ["S", "M"], C: Spend },
  weather: { title: "天气", tiers: ["S", "M"], C: Weather },
};
