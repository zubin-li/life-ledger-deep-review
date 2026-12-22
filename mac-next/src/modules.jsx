// Layer ⑥: each module renders DIFFERENT content per size tier (bigger = more information, not bigger pixels).
// Behaviour from React Aria (④), look from tokens.css (⑤), springs from Motion (⑦), data from store (②).
// Colours: every module owns one tone from the current app palette (sage/amber/coral/blue/violet/cyan).
import { useEffect, useRef, useState } from "react";
import { motion, animate } from "motion/react";
import { Radio, RadioGroup, ToggleButton, Button, TextArea, TextField } from "react-aria-components";
import {
  Dumbbell, BookOpen, Droplets, Moon, Languages, Footprints, PenLine, Check, Plus,
  CloudSun, Mic, Sun, Leaf, Umbrella, Target, Heart, Sprout, Activity, CalendarDays, NotebookPen, Wallet, RefreshCw,
} from "lucide-react";
import { useStore, actions } from "./store.js";

const spring = { snappy: { type: "spring", stiffness: 520, damping: 34 }, soft: { type: "spring", stiffness: 240, damping: 28 } };
const tone = (t) => ({ "--w-solid": `var(--${t}-solid)`, "--w-soft": `var(--${t}-soft)` });

export const HABITS = [
  { id: "move", name: "运动", Icon: Dumbbell, t: "coral" },
  { id: "read", name: "阅读", Icon: BookOpen, t: "amber" },
  { id: "water", name: "喝水", Icon: Droplets, t: "cyan" },
  { id: "sleep", name: "早睡", Icon: Moon, t: "violet" },
  { id: "german", name: "德语", Icon: Languages, t: "sage" },
  { id: "walk", name: "散步", Icon: Footprints, t: "blue" },
  { id: "journal", name: "日记", Icon: PenLine, t: "amber" },
];
// Same three moods, colours and icons as the current app (很好 sun / 平静 leaf / 低落 umbrella).
export const MOODS = [
  { id: "good", label: "很好", Icon: Sun, c: "var(--mood-good)" },
  { id: "calm", label: "平静", Icon: Leaf, c: "var(--mood-calm)" },
  { id: "low", label: "低落", Icon: Umbrella, c: "var(--mood-low)" },
];
const moodColor = (id) => MOODS.find((m) => m.id === id)?.c;
const streak = (hist, today) => { let n = today ? 1 : 0; for (let k = hist.length - 1; k >= 0 && hist[k]; k--) n++; return n; };

// Card header per docs/DESIGN.md: tinted icon chip + title + optional right side.
const Head = ({ Icon, title, right }) => (
  <header className="m-head">{Icon && <span className="m-chip"><Icon size={14} strokeWidth={2.2} /></span>}<span className="m-title">{title}</span>{right}</header>
);

function CountUp({ value }) {
  const [n, setN] = useState(value); const from = useRef(value);
  useEffect(() => { const c = animate(from.current, value, { duration: 0.5, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setN(Math.round(v)) }); from.current = value; return () => c.stop(); }, [value]);
  return <>{n}</>;
}

/* ───────── 名言（深色主卡材质 + GitHub 横幅的鼠尾草波浪）S / M / L ───────── */
const QUOTES = [
  { t: "Great things are done by a series of small things brought together.", a: "Vincent van Gogh" },
  { t: "Nothing is worth more than this day.", a: "Johann Wolfgang von Goethe" },
  { t: "种一棵树最好的时间是十年前，其次是现在。", a: "谚语" },
];
function Waves() {
  const d = (amp, y) => `M0 ${y} c 150 -${amp} 450 -${amp} 600 0 s 450 ${amp} 600 0 c 150 -${amp} 450 -${amp} 600 0 s 450 ${amp} 600 0 V280 H0 Z`;
  return (
    <svg className="waves" viewBox="0 0 1200 280" preserveAspectRatio="none" aria-hidden>
      <path d={d(16, 222)} fill="var(--sage-line)" fillOpacity=".16" style={{ animationDuration: "26s" }} />
      <path d={d(12, 242)} fill="var(--sage-wave)" fillOpacity=".14" style={{ animationDuration: "19s" }} />
      <path d={d(9, 262)} fill="var(--sage-wave)" fillOpacity=".22" style={{ animationDuration: "33s" }} />
    </svg>
  );
}
export function Quote({ tier }) {
  const [k, setK] = useState(0); const q = QUOTES[k];
  return (
    <div className={`quote t-${tier}`}>
      <Waves />
      {tier === "L" && <div className="pills"><span>12月22日 · 星期二</span><span><CloudSun size={12} /> 2° · 凯泽斯劳滕</span></div>}
      <motion.blockquote key={k} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
        {q.t}
      </motion.blockquote>
      {tier !== "S" && <footer><span>{q.a}</span>
        <Button className="hero-btn" aria-label="换一句" onPress={() => setK((k + 1) % QUOTES.length)}><RefreshCw size={13} /></Button></footer>}
    </div>
  );
}

/* ───────── 今日进度：七色分段圆环（每段 = 一个习惯的颜色）S / M ───────── */
function HabitRing({ size }) {
  const done = useStore((s) => s.done);
  const stroke = 10, r = (size - stroke) / 2, c = 2 * Math.PI * r, gap = 7, seg = c / HABITS.length - gap;
  return (
    <svg width={size} height={size} className="hring" aria-hidden>
      {HABITS.map((h, k) => {
        const rot = -90 + (360 / HABITS.length) * k + (gap / 2 / c) * 360;
        return (
          <g key={h.id} transform={`rotate(${rot} ${size / 2} ${size / 2})`}>
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`var(--${h.t}-soft)`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${seg} ${c}`} />
            <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`var(--${h.t}-solid)`} strokeWidth={stroke} strokeLinecap="round"
              initial={false} animate={{ strokeDasharray: `${done[h.id] ? seg : 0} ${c}` }} transition={spring.soft} />
          </g>
        );
      })}
    </svg>
  );
}
export function Progress({ tier }) {
  const done = useStore((s) => s.done); const history = useStore((s) => s.history);
  const n = HABITS.filter((h) => done[h.id]).length;
  const week = Array.from({ length: 6 }, (_, k) => HABITS.filter((h) => history[h.id][29 + k]).length).concat(n);
  const size = 104;
  return (
    <div className={`progress t-${tier}`}>
      <div className="ring-wrap" style={{ width: size, height: size }}>
        <HabitRing size={size} />
        <div className="ring-core"><b><CountUp value={n} /></b><small>/{HABITS.length}</small></div>
      </div>
      <div className="progress-side">
        <Head Icon={Target} title="今日进度" />
        {tier === "S" ? <p className="muted">{n === HABITS.length ? "今天全部完成" : `还差 ${HABITS.length - n} 项`}</p> : (
          <div className="bars" aria-label="近 7 天完成数">
            {week.map((v, k) => (
              <div key={k} className={`bar ${k === 6 ? "today" : ""}`}>
                <span className="track"><motion.i initial={false} animate={{ height: `${Math.max(v / 7, 0.06) * 100}%` }} transition={spring.soft} /></span>
                <small>{"二三四五六日一"[k]}</small>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────── 心情：沿用 很好 / 平静 / 低落 三档与原配色 S / M / T / L ───────── */
function MoodPicker({ big }) {
  const mood = useStore((s) => s.mood);
  return (
    <RadioGroup aria-label="今天的心情" orientation="horizontal" value={mood} onChange={actions.setMood} className={`mood-pick ${big ? "big" : ""}`}>
      {MOODS.map((m) => (
        <Radio key={m.id} value={m.id} className="mood-opt" style={{ "--c": m.c }} aria-label={m.label}>
          {({ isSelected }) => (<>
            {isSelected && <motion.span layoutId={`mood-sel-${big}`} className="mood-sel" transition={spring.snappy} />}
            <span className="mood-ic"><m.Icon size={big ? 18 : 16} strokeWidth={2} /></span>
            <small>{m.label}</small>
          </>)}
        </Radio>
      ))}
    </RadioGroup>
  );
}
function MoodSquares({ days, today, cols, label }) {
  return (
    <div className="mood-squares" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }} aria-label={label}>
      {label && <span className="mm-label">{label}</span>}
      {[...days, today].map((v, d) => (
        <i key={d} className={d === days.length ? "today" : ""} style={{ background: v ? moodColor(v) : undefined }} />
      ))}
    </div>
  );
}
export function Mood({ tier }) {
  const mood = useStore((s) => s.mood); const month = useStore((s) => s.moodMonth); const note = useStore((s) => s.note);
  const cur = MOODS.find((m) => m.id === mood);
  return (
    <div className={`mood t-${tier}`} style={{ "--tint": cur ? cur.c : "transparent" }}>
      <Head Icon={Heart} title="心情" right={<em style={{ color: cur?.c }}>{cur ? cur.label : "今天怎么样？"}</em>} />
      <MoodPicker big={tier !== "S" && tier !== "T"} />
      {tier === "M" && <MoodSquares days={month.slice(-6)} today={mood} cols={7} label="近 7 天" />}
      {(tier === "T" || tier === "L") && <>
        <TextField aria-label="一句备注" value={note} onChange={actions.setNote} className="note"><TextArea placeholder="为什么是这个心情？一句就好" rows={2} /></TextField>
        <MoodSquares days={month} today={mood} cols={tier === "L" ? 11 : 7} label="12 月" />
      </>}
    </div>
  );
}

/* ───────── 基础目标：一眼全部，点一下由角落圆弧铺满 S / M / W / L / X ───────── */
function HabitToggle({ h, layout }) {
  const done = useStore((s) => s.done[h.id]); const hist = useStore((s) => s.history[h.id]);
  return (
    <ToggleButton isSelected={done} onChange={() => actions.toggleHabit(h.id)} className={`habit ${layout}`} style={tone(h.t)} aria-label={h.name}>
      <motion.span className="habit-bloom" initial={false} animate={{ scale: done ? 1 : 0.28 }} transition={spring.soft} />
      <span className="habit-icon"><h.Icon size={16} strokeWidth={2.1} /></span>
      {layout !== "chip" && <span className="habit-text"><b>{h.name}</b><small>{done ? "已完成" : "未完成"} · 连续 {streak(hist, done)} 天</small></span>}
      {layout === "chip" && <small className="chip-name">{h.name}</small>}
      {layout === "row" && <span className="habit-week">{hist.slice(-6).concat(done).map((v, k) => <i key={k} className={v ? "on" : ""} />)}</span>}
      <span className="habit-check"><motion.span initial={false} animate={{ scale: done ? 1 : 0 }} transition={spring.snappy}><Check size={11} strokeWidth={3.2} /></motion.span></span>
    </ToggleButton>
  );
}
export function Habits({ tier }) {
  const done = useStore((s) => s.done);
  const n = HABITS.filter((h) => done[h.id]).length;
  const next = HABITS.find((h) => !done[h.id]);
  const head = <Head Icon={Sprout} title="每日基础" right={<span className="serif-count"><CountUp value={n} /><small>/{HABITS.length}</small></span>} />;
  if (tier === "S") return (
    <div className="habits t-S">{head}
      {next ? <HabitToggle h={next} layout="tile" /> : <p className="all-done">今天全部完成</p>}
    </div>
  );
  const layout = { M: "chip", W: "tile", L: "tile", X: "row" }[tier];
  return (
    <div className={`habits t-${tier}`}>{head}
      <div className={`habit-grid g-${tier}`}>{HABITS.map((h) => <HabitToggle key={h.id} h={h} layout={layout} />)}</div>
    </div>
  );
}

/* ───────── 习惯走势（大号 = GitHub 贡献格风格）S / M / L ───────── */
export function Trend({ tier }) {
  const history = useStore((s) => s.history); const done = useStore((s) => s.done);
  const day = (k) => HABITS.filter((h) => (k === 35 ? done[h.id] : history[h.id][k])).length / HABITS.length;
  const last7 = Array.from({ length: 7 }, (_, k) => day(29 + k));
  const avg = Math.round((last7.reduce((a, b) => a + b, 0) / 7) * 100);
  const head = (r) => <Head Icon={Activity} title="习惯走势" right={r} />;
  if (tier === "S") return <div className="trend t-S">{head()}<b className="serif-num">{avg}<small>%</small></b><p className="muted">近 7 天完成率</p></div>;
  if (tier === "M") {
    const P = last7.map((v, k) => [k * 50, 62 - v * 54]);
    const line = P.map(([x, y], k) => (k ? `S${x - 25} ${y} ${x} ${y}` : `M${x} ${y}`)).join(" ");
    return (
      <div className="trend t-M">{head(<span className="count">近 7 天 · {avg}%</span>)}
        <svg viewBox="0 0 300 70" preserveAspectRatio="none" className="spark">
          <defs><linearGradient id="tg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--sage-solid)" stopOpacity=".32" /><stop offset="1" stopColor="var(--sage-solid)" stopOpacity="0" /></linearGradient></defs>
          <path d={`${line} L300 70 L0 70Z`} fill="url(#tg)" />
          <motion.path d={line} fill="none" stroke="var(--sage-solid)" strokeWidth="2.4" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }} />
        </svg>
      </div>
    );
  }
  const lvl = (v) => (v === 0 ? 0 : v < 0.35 ? 1 : v < 0.6 ? 2 : v < 0.85 ? 3 : 4);
  return (
    <div className="trend t-L">{head(<span className="count">近 5 周 · {avg}%</span>)}
      <div className="heat">{Array.from({ length: 36 }, (_, k) => <i key={k} className={`l${lvl(day(k))}`} />)}</div>
      <div className="heat-key"><span>少</span>{[0, 1, 2, 3, 4].map((l) => <i key={l} className={`l${l}`} />)}<span>多</span></div>
    </div>
  );
}

/* ───────── 每日日程 S / M / T ───────── */
const EVENTS = [
  { t: "09:30", end: "10:00", name: "站会", tn: "blue" },
  { t: "11:00", end: "12:00", name: "德语课", tn: "sage" },
  { t: "14:00", end: "15:30", name: "项目评审", tn: "coral" },
  { t: "18:30", end: "19:30", name: "健身", tn: "amber" },
];
export function Agenda({ tier }) {
  if (tier === "S") return <div className="agenda t-S"><Head Icon={CalendarDays} title="下一个日程" /><b className="ev-name">{EVENTS[2].name}</b><p className="muted">{EVENTS[2].t}–{EVENTS[2].end} · 还有 1 小时 20 分</p></div>;
  return (
    <div className={`agenda t-${tier}`}><Head Icon={CalendarDays} title="今天" right={<span className="count">4 个日程</span>} />
      <ol className="timeline">{EVENTS.map((e, k) => (
        <li key={k} style={tone(e.tn)} className={k === 2 ? "now" : k < 2 ? "past" : ""}><time>{e.t}</time><span><b>{e.name}</b>{tier === "T" && <small>{e.t}–{e.end}</small>}</span></li>
      ))}</ol>
    </div>
  );
}

/* ───────── 每日复盘 S / M / L ───────── */
export function Review({ tier }) {
  const review = useStore((s) => s.review);
  return (
    <div className={`review t-${tier}`}><Head Icon={NotebookPen} title="每日复盘" right={<Button className="icon-btn" aria-label="语音"><Mic size={14} /></Button>} />
      {tier === "S" ? <p className="muted">{review || "今天最值得记住的一件事？"}</p> :
        <TextField aria-label="每日复盘" value={review} onChange={actions.setReview} className="review-field"><TextArea placeholder="今天最值得记住的一件事？" /></TextField>}
    </div>
  );
}

/* ───────── 支出 S / M ───────── */
export function Spend({ tier }) {
  const amt = useStore((s) => s.spendToday);
  const cats = [{ n: "餐饮", v: 12, t: "coral" }, { n: "交通", v: 4.5, t: "blue" }, { n: "日用", v: 7, t: "amber" }];
  return (
    <div className={`spend t-${tier}`}><Head Icon={Wallet} title="今日支出" right={<Button className="icon-btn add" aria-label="记一笔" onPress={() => actions.addSpend(5)}><Plus size={14} /></Button>} />
      <b className="serif-num">€{amt.toFixed(2)}</b>
      {tier === "S" ? <p className="muted">本月 €612 / €900</p> : <>
        <div className="cat-bar">{cats.map((c) => <i key={c.n} style={{ flex: c.v, background: `var(--${c.t}-solid)` }} />)}</div>
        <div className="cat-legend">{cats.map((c) => <span key={c.n}><i style={{ background: `var(--${c.t}-solid)` }} />{c.n}</span>)}<span className="muted">本月 €612 / €900</span></div>
      </>}
    </div>
  );
}

/* ───────── 天气 S / M ───────── */
export function Weather({ tier }) {
  const temps = [1, 2, 4, 6, 7, 5, 3];
  const W = tier === "S" ? 180 : 360, step = W / 6;
  const P = temps.map((t, k) => [k * step, 38 - t * 4]);
  const line = P.map(([x, y], k) => (k ? `S${x - step / 2} ${y} ${x} ${y}` : `M${x} ${y}`)).join(" ");
  return (
    <div className={`weather t-${tier}`}>
      <Head Icon={CloudSun} title="天气" right={<span className="count">凯泽斯劳滕</span>} />
      <b className="serif-num">2°<small> 多云 · 最高 7°</small></b>
      <svg viewBox={`0 0 ${W} 44`} className="temp-curve" preserveAspectRatio="none">
        <path d={`${line} L${W} 44 L0 44Z`} fill="var(--blue-soft)" fillOpacity=".7" />
        <path d={line} fill="none" stroke="var(--blue-solid)" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <div className="temp-times"><span>06</span><span>12</span><span>18</span><span>24</span></div>
    </div>
  );
}

// tone = the module's colour from the current palette; dark = night material (hero).
export const MODULES = {
  quote: { title: "名言", tiers: ["S", "M", "L"], C: Quote, dark: true },
  progress: { title: "今日进度", tiers: ["S", "M"], C: Progress, tone: "sage" },
  mood: { title: "心情", tiers: ["S", "M", "T", "L"], C: Mood, tone: "amber" },
  habits: { title: "每日基础", tiers: ["S", "M", "W", "L", "X"], C: Habits, tone: "sage" },
  trend: { title: "习惯走势", tiers: ["S", "M", "L"], C: Trend, tone: "sage" },
  agenda: { title: "每日日程", tiers: ["S", "M", "T"], C: Agenda, tone: "blue" },
  review: { title: "每日复盘", tiers: ["S", "M", "L"], C: Review, tone: "violet" },
  spend: { title: "支出", tiers: ["S", "M"], C: Spend, tone: "coral" },
  weather: { title: "天气", tiers: ["S", "M"], C: Weather, tone: "cyan" },
};
export { tone };
