// Insights page: weekly cards distilled from screenshots/notes by an external pipeline (cloud edition only).
// Repaints when the page asks (LifeLedgerViews.render("insights")): on opening the page and after an import.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as I from "../../core/insights.js";
import { isoWeekKey } from "../../core/model.js";
import { dataReady, readData, updateData, useViewTick } from "../data-store.js";
import { languageText as t } from "../i18n.js";
import { showToast } from "../toast-store.js";
import { dateLocale } from "../week-journal.js";
import { imageUrl, purgeDeletedImages, storeImages } from "../insight-media.js";
import { afterRender, restartClass } from "../motion.js";
import { PageArt } from "../kit/PageArt.jsx";

const LAYOUT_KEY = "life-ledger-insights-layout";
const IC = {
  all: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  career: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  people: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  life: '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36z"/>',
  tips: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  society: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z"/>',
  quote: '<path d="M3 21c3 0 7-1 7-8V5c0-1.25-.76-2-2-2H4c-1.25 0-2 .75-2 2v6c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 0-1 1v3c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.76-2-2-2h-4c-1.25 0-2 .75-2 2v6c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/>',
  other: '<path d="M12 3l1.9 5.8L20 10.7l-5.8 1.9L12 18.5l-1.9-5.9L4 10.7l6.1-1.9z"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  timeline: '<path d="M12 3v18"/><circle cx="12" cy="7" r="2"/><circle cx="12" cy="17" r="2"/><path d="M15 7h6M3 17h6"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/>',
};
// Category → icon/colour by common words in zh/en/de; any other category still gets a stable colour.
const KINDS = [["career", /职业|工作|求职|career|job|work|beruf/i, "blue"], ["people", /人际|关系|relation|people|bezieh/i, "coral"], ["life", /人生|生活|life|leben|philos/i, "violet"],
  ["tips", /tips?|技巧|窍门|tipp/i, "amber"], ["society", /社会|society|gesell|news/i, "sage"], ["tool", /工具|tool|werkzeug/i, "blue"], ["quote", /摘句|金句|quote|zitat/i, "violet"]];
const COLORS = ["blue", "sage", "violet", "amber", "coral"];
function kind(cat) {
  const k = KINDS.find(([, re]) => re.test(cat || "")); if (k) return { icon: k[0], color: k[2] };
  let h = 0; for (const ch of cat || "") h = (h * 31 + ch.charCodeAt(0)) | 0;
  return { icon: "other", color: COLORS[Math.abs(h) % 5] };
}
const VERDICT = { "成立": "sage", "部分成立": "amber", "不成立": "coral", "证据不足": "muted" };
// Small line drawings, one per section: [ink strokes, tone strokes] on a 64×48 canvas.
const ART = {
  career: ['<path d="M6 42h52"/><rect x="10" y="20" width="26" height="18" rx="3"/><path d="M18 20v-4h10v4M10 28h26"/>', '<path d="M40 34l6-8 5 4 7-10"/><path d="M54 20h4v4"/>'],
  people: ['<path d="M6 42h52"/><circle cx="18" cy="20" r="5"/><path d="M9 38a9 9 0 0 1 18 0"/><circle cx="36" cy="22" r="4.5"/><path d="M28 38a8 8 0 0 1 16 0"/>', '<path d="M44 8h14a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-8l-4 3v-3h-2a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3z"/>'],
  life: ['<path d="M4 42h56"/><path d="M8 42l14-20 8 10 6-6 16 16"/>', '<circle cx="46" cy="14" r="5"/><path d="M46 4v3M56 14h-3M53 7l-2 2"/>'],
  tips: ['<path d="M4 42h56"/><path d="M26 34h12M27 38h10"/><path d="M32 8a11 11 0 0 1 7 19.5c-1.5 1.3-2 2.6-2 4.5H27c0-1.9-.5-3.2-2-4.5A11 11 0 0 1 32 8z"/>', '<path d="M12 12l3 3M52 12l-3 3M10 24h4M50 24h4M32 2v2"/>'],
  society: ['<path d="M4 42h56"/><path d="M10 42V24h10v18M24 42V14h12v28M40 42V28h12v14"/><path d="M28 20h4M28 26h4M28 32h4"/>', '<path d="M44 12a8 8 0 1 0 0-.1"/><path d="M36 12h16M44 4c3 4 3 12 0 16"/>'],
  tool: ['<path d="M4 42h56"/><path d="M14 36l14-14"/><path d="M30 14a7 7 0 0 0 8 9l-2 2-6-1-1-6z"/><rect x="8" y="34" width="8" height="5" rx="1.5" transform="rotate(-45 12 36)"/>', '<circle cx="46" cy="26" r="6"/><path d="M46 16v3M46 33v3M36 26h3M53 26h3M39 19l2 2M51 31l2 2M53 19l-2 2M41 31l-2 2"/>'],
  quote: ['<path d="M4 42h56"/><path d="M32 16c-6-4-14-4-20-2v24c6-2 14-2 20 2 6-4 14-4 20-2V14c-6-2-14-2-20 2zM32 16v24"/>', '<path d="M18 6c-2 1-3 3-3 5h3v3h-4v-3M28 6c-2 1-3 3-3 5h3v3h-4v-3"/>'],
  other: ['<path d="M4 42h56"/><rect x="14" y="14" width="36" height="24" rx="4"/><path d="M20 22h16M20 28h22"/>', '<path d="M50 6l1.5 4.5L56 12l-4.5 1.5L50 18l-1.5-4.5L44 12l4.5-1.5z"/>'],
  "成立": ['<path d="M4 42h56"/><path d="M32 6l16 6v10c0 10-7 16-16 20-9-4-16-10-16-20V12z"/>', '<path d="M25 23l5 5 9-10"/>'],
  "部分成立": ['<path d="M4 42h56"/><path d="M32 8v32M22 40h20M14 14h36"/>', '<path d="M14 14l-6 12h12zM50 14l-6 16h12z"/><path d="M8 26a6 3 0 0 0 12 0M44 30a6 3 0 0 0 12 0"/>'],
  "不成立": ['<path d="M4 42h56"/><circle cx="26" cy="22" r="12"/><path d="M35 31l10 10"/>', '<path d="M21 17l10 10M31 17L21 27"/>'],
  "证据不足": ['<path d="M4 42h56"/><circle cx="32" cy="22" r="14" stroke-dasharray="3 4"/>', '<path d="M27 18a5 5 0 0 1 10 1c0 3-5 4-5 7M32 31h.01"/>'],
};
const VNOTE = {
  "成立": () => t("核查后结论站得住，可以放心参考。", "Checked and holds up.", "Geprüft, hält stand."),
  "部分成立": () => t("有道理，但要注意适用边界。", "Has a point, within limits.", "Stimmt teilweise; Grenzen beachten."),
  "不成立": () => t("核查后不成立：有用的可以保留，误导的直接删掉。", "Does not hold up: keep what is useful, delete what misleads.", "Hält nicht stand: Nützliches behalten, Irreführendes löschen."),
  "证据不足": () => t("证据不够，暂不下结论。", "Not enough evidence yet.", "Zu wenig Belege."),
};

// The markup strings above are this file's own constants, never user text.
const Icon = ({ name, className = "" }) => (
  <svg className={`ins-ic ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: IC[name] }} />
);
function Art({ name, className = "" }) {
  const a = ART[name] || ART.other;
  return (
    <svg className={`ins-art ${className}`} viewBox="0 0 64 48" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.3" dangerouslySetInnerHTML={{ __html: a[0] }} />
      <g stroke="var(--tone, var(--accent))" strokeWidth="1.6" dangerouslySetInnerHTML={{ __html: a[1] }} />
    </svg>
  );
}
const Hairline = () => <PageArt name="insights-first-week" hideArt />;

function weekLabel(key) {
  const n = I.weeksBetween(isoWeekKey(new Date()), key), [a, b] = I.weekRange(key);
  const fmt = d => d.toLocaleDateString(dateLocale(), { month: "short", day: "numeric" });
  const rel = n === 0 ? t("本周", "This week", "Diese Woche") : n === 1 ? t("上周", "Last week", "Letzte Woche") : n > 1 ? t(`${n} 周前`, `${n} weeks ago`, `vor ${n} Wochen`) : key;
  return { rel, range: `${fmt(a)} – ${fmt(b)}`, current: n === 0 };
}

function VerdictBar({ items, filter }) {
  const counts = Object.keys(VERDICT).map(v => [v, items.filter(i => i.review?.verdict === v).length]).filter(x => x[1]);
  const total = counts.reduce((s, x) => s + x[1], 0); if (!total) return null;
  return (
    <>
      <div className="ins-vbar">{counts.map(([v, n], i) => (
        <button key={v} type="button" data-verdict={v} style={{ "--w": n / total, "--d": `${i * 80}ms` }} data-tone={VERDICT[v]} className={filter.verdict === v ? "is-active" : ""} aria-label={`${v} ${n}`}></button>
      ))}</div>
      <div className="ins-vlegend" role="group" aria-label={t("按结论筛选", "Filter by verdict", "Nach Urteil filtern")}>
        {counts.map(([v, n]) => (
          <button key={v} type="button" data-verdict={v} data-tone={VERDICT[v]} className={`ins-vchip${filter.verdict === v ? " is-active" : ""}`} aria-pressed={filter.verdict === v}><b></b>{v}<small>{n}</small></button>
        ))}
        <span className="ins-vhint">{t("点一下只看这一类", "Tap to show only these", "Antippen zum Filtern")}</span>
      </div>
    </>
  );
}

// Screenshots load when near the viewport; a missing file marks its button.
function Shot({ m, j, onOpen }) {
  const img = useRef(null);
  const [src, setSrc] = useState(null), [loaded, setLoaded] = useState(false), [missing, setMissing] = useState(false);
  useEffect(() => {
    const load = () => imageUrl(m.thumb || m.id).then(u => u ? setSrc(u) : setMissing(true));
    if (typeof IntersectionObserver === "undefined") { load(); return; }
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { io.disconnect(); load(); } }), { rootMargin: "400px" });
    io.observe(img.current);
    return () => io.disconnect();
  }, [m.thumb, m.id]);
  const kb = Math.round(m.original / 1024);
  return (
    <button type="button" className={`insight-shot${missing ? " is-missing" : ""}`} data-shot={j} style={{ aspectRatio: m.w && m.h ? `${m.w}/${m.h}` : "3/4" }}
      aria-label={`${t("查看原图", "View original", "Original ansehen")} ${j + 1}`} onClick={onOpen}>
      <img ref={img} alt="" data-media={m.thumb || m.id} data-full={m.id} src={src || undefined} className={loaded ? "is-loaded" : undefined} onLoad={() => setLoaded(true)} />
      {m.shrunk && <em title={t(`原文件 ${kb} KB，可能是照片，已压缩`, `Original ${kb} KB, likely a photo; shrunk`, `Original ${kb} KB, wohl ein Foto; verkleinert`)}>{t("已压缩", "shrunk", "verkleinert")}</em>}
    </button>
  );
}

function Card({ i, n, kept, leaving, filter, act }) {
  const r = i.review, f = i.fact, k = kind(i.category), bad = r?.verdict === "不成立";
  const rows = r ? [[t("归纳是否成立", "Does the conclusion follow", "Folgt der Schluss"), r.generalisation], [t("适用边界", "Where it applies", "Gilt wann"), r.boundary], [t("背后反映", "What it reveals", "Was dahintersteckt"), r.meaning]].filter(x => x[1]) : [];
  const imgs = i.images || [];
  return (
    <article className={`insight-card${i.top ? " is-top" : ""}${bad ? " is-false" : ""}`} data-id={i.id} data-tone={k.color} style={{ "--i": Math.min(n, 10) }}>
      <Art name={k.icon} className="insight-art" />
      <div className="insight-meta">
        {i.category && <span className="insight-cat"><Icon name={k.icon} />{i.category}</span>}
        {i.credibility && <span>{i.credibility}</span>}
        {i.top && <span className="insight-star"><Icon name="other" />{t("重点", "Top", "Top")}</span>}
      </div>
      <h3>{i.title}</h3>
      {i.core && <p className="insight-core">{i.core}</p>}
      {i.quote && <blockquote>{i.quote}</blockquote>}
      {imgs.length > 0 && <div className="insight-shots">{imgs.map((m, j) => <Shot key={j} m={m} j={j} onOpen={event => act.openShot(event.currentTarget)} />)}</div>}
      {r && (
        <div className="insight-review">
          <div className="insight-review-head">
            {t("辨证分析", "Critical check", "Kritische Prüfung")}
            {r.verdict && <button type="button" className={`insight-verdict${filter.verdict === r.verdict ? " is-active" : ""}`} data-verdict={r.verdict} data-tone={VERDICT[r.verdict] || "muted"}
              title={t("只看这一类", "Show only these", "Nur diese zeigen")} onClick={() => act.verdict(r.verdict, true)}>{r.verdict}</button>}
            {r.flaws.map((x, j) => <span key={j} className="insight-flaw">{x}</span>)}
          </div>
          {rows.map(([k2, v]) => <p key={k2}><b>{k2}：</b>{v}</p>)}
        </div>
      )}
      {f && (
        <p className="insight-fact"><b>{t("核实", "Fact check", "Faktencheck")}：{f.status}</b> {f.note}
          {f.url && <>{" "}<a href={f.url} target="_blank" rel="noopener noreferrer">{t("来源", "Source", "Quelle")}</a></>}</p>
      )}
      {bad && (!kept || leaving) && (
        <div className={`insight-ask${leaving ? " is-leaving" : ""}`}>
          <Art name="不成立" className="insight-ask-art" />
          <span>{t("这条核查后不成立，要删掉吗？", "This did not hold up. Delete it?", "Hält nicht stand. Löschen?")}</span>
          <button type="button" className="is-danger" data-delete="" onClick={() => act.remove([i.id])}>{t("删除", "Delete", "Löschen")}</button>
          <button type="button" data-keep="" onClick={() => act.keep(i.id)}>{t("保留", "Keep", "Behalten")}</button>
        </div>
      )}
      <div className="insight-foot">
        {i.capturedAt && <time className="insight-date" dateTime={i.capturedAt}><Icon name="calendar" />{t(`截图于 ${i.capturedAt}`, `Captured ${i.capturedAt}`, `Aufgenommen ${i.capturedAt}`)}</time>}
        <button type="button" className="insight-del" data-delete="" aria-label={t("删除这条", "Delete this insight", "Diese Erkenntnis löschen")} title={t("删除", "Delete", "Löschen")} onClick={() => act.remove([i.id])}><Icon name="trash" /></button>
      </div>
    </article>
  );
}

// Lightbox: fits the screen; click the image (or Z) for 1:1 pixels; click outside / Esc closes; ←/→ step.
function Lightbox({ box, setBox }) {
  const dlg = useRef(null), img = useRef(null);
  const [src, setSrc] = useState("");
  const { list, at, zoomed } = box;
  const step = d => setBox(b => ({ ...b, at: (b.at + d + b.list.length) % b.list.length, zoomed: false, open: true }));
  const zoom = () => setBox(b => ({ ...b, zoomed: !b.zoomed }));
  useEffect(() => { let live = true; setSrc(""); imageUrl(list[at].id).then(u => live && setSrc(u)); return () => { live = false; }; }, [list, at]);
  useLayoutEffect(() => { if (box.open && !dlg.current.open) dlg.current.showModal(); }, [box.open, box.seq]);
  // Keys on document, as the focused button may be gone after a step.
  useEffect(() => {
    const onKey = ev => {
      if (!dlg.current?.open || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") { ev.preventDefault(); step(ev.key === "ArrowRight" ? 1 : -1); }
      else if (ev.key === "z") zoom();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  const onClick = ev => {
    if (ev.target.closest(".insight-lightbox-stage img")) { zoom(); return; }
    if (ev.target.closest("[data-lb-close]") || !ev.target.closest(".insight-lightbox-bar")) dlg.current.close();
  };
  const width = zoomed && img.current ? `${img.current.naturalWidth / (window.devicePixelRatio || 1)}px` : undefined;
  return createPortal(
    <dialog ref={dlg} id="insightLightbox" className="insight-lightbox" onClick={onClick} onClose={() => setBox(b => ({ ...b, open: false }))}>
      <div className={`insight-lightbox-stage${zoomed ? " is-zoomed" : ""}`}><img key={at} ref={img} alt="" decoding="sync" src={src || undefined} style={width ? { width } : undefined} /></div>
      <div className="insight-lightbox-bar">
        {list.length > 1 && <button type="button" data-lb="-1" aria-label="‹" onClick={() => step(-1)}>‹</button>}
        <span>{at + 1} / {list.length}</span>
        {list.length > 1 && <button type="button" data-lb="1" aria-label="›" onClick={() => step(1)}>›</button>}
        <button type="button" className="is-wide" data-lb-zoom="" onClick={ev => { ev.stopPropagation(); zoom(); }}>{zoomed ? t("适应屏幕", "Fit", "Einpassen") : t("原尺寸", "1:1", "1:1")}</button>
        <button type="button" data-lb-close="" aria-label={t("关闭", "Close", "Schließen")}>✕</button>
      </div>
    </dialog>,
    document.body,
  );
}

const readLayout = () => { try { return localStorage.getItem(LAYOUT_KEY) === "flat" ? "flat" : "timeline"; } catch { return "timeline"; } };

export function InsightsWorkspace() {
  const tick = useViewTick("insights");
  const [filter, setFilter] = useState({ cat: "", verdict: "", q: "" });
  const [layout, setLayout] = useState(readLayout);
  const [leaving, setLeaving] = useState(() => new Set());   // deleted cards still shown while they collapse
  const [keeping, setKeeping] = useState(() => new Set());   // delete prompts fading out after "Keep"
  const [paint, setPaint] = useState({ n: 0, animate: true });
  const [box, setBox] = useState(null);
  const host = useRef(null), body = useRef(null), qTimer = useRef(0);
  const repaint = animate => setPaint(p => ({ n: p.n + 1, animate }));
  // Once, the first time the page paints real data (the core and the cloud mode are ready by then) (M6-22).
  const purged = useRef(false);
  useEffect(() => {
    if (!tick || purged.current || !dataReady()) return;
    purged.current = true;
    purgeDeletedImages(I.data(readData())).catch(() => {});
  }, [tick]);

  const d = tick ? I.data(readData()) : I.empty();
  const live = w => (d.weeks[w]?.items || []).filter(i => !d.deleted[i.id] || leaving.has(i.id));
  const weeks = Object.keys(d.weeks).sort().reverse(), all = weeks.flatMap(live);
  const cats = [...new Set(all.map(i => i.category).filter(Boolean))];
  const cat = cats.includes(filter.cat) ? filter.cat : "";
  const q = filter.q.toLowerCase();
  const shown = weeks.flatMap(w => live(w).slice().sort((a, b) => (b.top - a.top) || String(b.capturedAt || "").localeCompare(String(a.capturedAt || ""))))
    .filter(i => (!cat || i.category === cat) && (!filter.verdict || i.review?.verdict === filter.verdict)
      && (!q || [i.title, i.core, i.quote, i.category, i.capturedAt, i.review?.generalisation, i.review?.boundary, i.review?.meaning].join(" ").toLowerCase().includes(q)));
  const view = { ...filter, cat };

  useLayoutEffect(() => { if (tick) { if (filter.cat !== cat) setFilter(f => ({ ...f, cat })); repaint(true); globalThis.dispatchEvent(new Event("insights-rendered")); } }, [tick]);
  useLayoutEffect(() => {
    const list = body.current; if (!list) return;
    if (paint.animate) restartClass(list, "is-animating"); else list.classList.remove("is-animating");
  }, [paint.n]);

  const act = {
    verdict(v, fromCard) {
      setFilter(f => ({ ...f, verdict: f.verdict === v ? "" : v })); repaint(true);
      if (fromCard) requestAnimationFrame(() => body.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    },
    remove(ids) {
      updateData(s => ids.forEach(id => I.remove(s, id)));
      const cards = ids.map(id => host.current.querySelector(`.insight-card[data-id="${CSS.escape(id)}"]`)).filter(Boolean);
      setLeaving(new Set(ids));
      afterRender(() => {
        if (!host.current?.isConnected) return;
        const heights = cards.map(c => c.isConnected ? c.offsetHeight : 0);
        return () => cards.forEach((c, k) => {
          if (!c.isConnected) return;
          c.style.height = heights[k] + "px";
          requestAnimationFrame(() => { if (c.isConnected) restartClass(c, "is-leaving"); });
        });
      });
      setTimeout(() => { setLeaving(new Set()); repaint(false); window.LifeLedgerViews.render("weekInsights"); }, cards.length ? 380 : 0);
      showToast(ids.length > 1 ? t(`已删除 ${ids.length} 条`, `Deleted ${ids.length}`, `${ids.length} gelöscht`) : t("已删除 1 条", "Deleted 1 insight", "1 gelöscht"), {
        actionLabel: t("撤销", "Undo", "Rückgängig"),
        onAction: () => { updateData(s => ids.forEach(id => I.restore(s, id))); repaint(true); window.LifeLedgerViews.render("weekInsights"); },
      });
    },
    keep(id) {
      updateData(s => I.keep(s, id));
      setKeeping(k => new Set(k).add(id));
      setTimeout(() => setKeeping(k => { const next = new Set(k); next.delete(id); return next; }), 300);
    },
    openShot(button) {
      // Gallery over every visible screenshot in page order, so ←/→ also cross cards (like Photos).
      const shots = [...host.current.querySelectorAll(".insight-shot")];
      setBox(b => ({ list: shots.map(s => ({ id: s.querySelector("img").dataset.full })), at: shots.indexOf(button), zoomed: false, open: true, seq: (b?.seq || 0) + 1 }));
    },
  };
  const setCat = c => { setFilter(f => ({ ...f, cat: c })); repaint(true); };
  const chooseLayout = next => { setLayout(next); globalThis.LifeLedgerCore.devicePrefs.setPref(LAYOUT_KEY, next); repaint(true); };
  async function importFile(event) {
    const file = event.target.files?.[0]; if (!file) return;
    let json;
    try {
      json = JSON.parse(await file.text());
      I.parse(json); // validate before storing any image
    } catch { showToast(t("文件格式不对，需要 life-ledger-insights 格式", "Not a life-ledger-insights file", "Keine life-ledger-insights-Datei")); return; }
    showToast(t("正在导入，原图保存中…", "Importing, saving originals…", "Importiere, Originale werden gespeichert…"));
    const { images, big, failed } = await storeImages(json);
    const r = updateData(s => I.importInto(s, json, Date.now(), images));
    const extra = [big ? t(`${big} 张超过 1MB（可能是照片），已压缩`, `${big} over 1 MB (likely photos), shrunk`, `${big} über 1 MB (wohl Fotos), verkleinert`) : "", failed ? t(`${failed} 张没保存成功`, `${failed} could not be saved`, `${failed} nicht gespeichert`) : ""].filter(Boolean).join("；");
    showToast(t(`已导入 ${r.week}：${r.count} 条`, `Imported ${r.week}: ${r.count} items`, `${r.week} importiert: ${r.count}`) + (extra ? ` · ${extra}` : ""));
    window.LifeLedgerViews.render("insights"); window.LifeLedgerViews.render("weekInsights");
  }
  const importButton = (
    <label className="ins-import"><Icon name="upload" /><span>{t("导入", "Import", "Importieren")}</span><input type="file" accept="application/json,.json" hidden onChange={importFile} /></label>
  );
  const lightbox = box && <Lightbox box={box} setBox={setBox} />;
  if (!tick) return <div id="insightsWorkspace"></div>;
  if (!weeks.length) return (
    <div id="insightsWorkspace" ref={host}>
      <div className="insights-empty">
        <div className="ins-hero-art"><Hairline /></div>
        <strong>{t("还没有洞见", "No insights yet", "Noch keine Einblicke")}</strong>
        <p>{t("导入每周生成的 JSON 文件（格式见 README），原图会一起保存。", "Import a weekly JSON file (format in README); original images are kept.", "Wöchentliche JSON-Datei importieren (Format im README); Originalbilder bleiben erhalten.")}</p>
        {importButton}
      </div>
      {lightbox}
    </div>
  );

  const latest = live(weeks[0]), L0 = weekLabel(weeks[0]);
  const count = c => all.filter(i => !c || i.category === c).length;
  const v = view.verdict, k = view.cat ? kind(view.cat) : null;
  const banner = (view.cat || v) && (
    <div className="ins-banner" data-tone={v ? VERDICT[v] : k.color}>
      <Art name={v || k.icon} className="ins-banner-art" />
      <div>
        <strong>{[view.cat, v].filter(Boolean).join(" · ")}</strong>
        <p>{v ? VNOTE[v]?.() || "" : (n => t(`全部 ${n} 条，按周排列`, `${n} in total`, `${n} insgesamt`))(all.filter(i => i.category === view.cat).length)}</p>
      </div>
      {v === "不成立" && shown.length > 1 && <button type="button" className="ins-del-all" data-delete-all="" onClick={() => act.remove(shown.map(i => i.id))}><Icon name="trash" />{t(`删除这 ${shown.length} 条`, `Delete these ${shown.length}`, `Diese ${shown.length} löschen`)}</button>}
      <button type="button" className="ins-banner-x" data-clear="" aria-label={t("清除筛选", "Clear filter", "Filter löschen")} onClick={() => { setFilter(f => ({ ...f, cat: "", verdict: "" })); repaint(true); }}>✕</button>
    </div>
  );
  const card = (i, n) => <Card key={i.id} i={i} n={n} kept={d.marks[i.id]?.kept} leaving={keeping.has(i.id)} filter={view} act={act} />;
  return (
    <div id="insightsWorkspace" ref={host}>
      <header className="ins-hero">
        <div className="ins-hero-art"><Hairline /></div>
        <div className="ins-hero-main">
          <span className="ins-kicker">{t("最新一周", "Latest week", "Neueste Woche")}</span>
          <h2>{L0.rel} <small>{L0.range}</small></h2>
          <div className="ins-signals">
            <span><Icon name="all" /><b>{latest.length}</b>{t("条", "items", "Einträge")}</span>
            <span><Icon name="other" /><b>{latest.filter(i => i.top).length}</b>{t("条重点", "top", "Top")}</span>
            <span><Icon name="image" /><b>{latest.reduce((s, i) => s + (i.images?.length || 0), 0)}</b>{t("张原图", "originals", "Originale")}</span>
          </div>
          <div className={`ins-verdicts${v ? " has-filter" : ""}`} onClick={ev => { const b = ev.target.closest("[data-verdict]"); if (b) act.verdict(b.dataset.verdict); }}><VerdictBar items={all} filter={view} /></div>
        </div>
      </header>
      <div className="insights-toolbar">
        <div className="insights-chips" role="tablist">
          {["", ...cats].map(c => {
            const kc = c ? kind(c) : { icon: "all", color: "ink" };
            return <button key={c} type="button" role="tab" className={`ins-chip${view.cat === c ? " is-active" : ""}`} data-cat={c} data-tone={kc.color} aria-selected={view.cat === c} onClick={() => setCat(c)}>
              <Icon name={kc.icon} /><span>{c || t("全部", "All", "Alle")}</span><small>{count(c)}</small></button>;
          })}
        </div>
        <div className="insights-filters">
          <div className="ins-seg" role="group" aria-label={t("排列", "Layout", "Anordnung")}>
            <i className="ins-seg-thumb" data-pos={layout === "flat" ? 1 : 0}></i>
            <button type="button" data-layout="timeline" aria-pressed={layout === "timeline"} onClick={() => chooseLayout("timeline")}><Icon name="timeline" />{t("时间轴", "Timeline", "Zeitachse")}</button>
            <button type="button" data-layout="flat" aria-pressed={layout === "flat"} onClick={() => chooseLayout("flat")}><Icon name="grid" />{t("不分周", "All at once", "Ohne Wochen")}</button>
          </div>
          <label className="ins-search"><Icon name="search" /><input type="search" data-f="q" defaultValue={filter.q} placeholder={t("搜索…", "Search…", "Suchen…")}
            onInput={ev => { const value = ev.target.value; clearTimeout(qTimer.current); qTimer.current = setTimeout(() => { setFilter(f => ({ ...f, q: value })); repaint(false); }, 160); }} /></label>
          {importButton}
        </div>
      </div>
      <div className="ins-body" ref={body}>
        {banner || null}
        <p className="insights-count">{t(`${shown.length} 条`, `${shown.length} items`, `${shown.length} Einträge`)}</p>
        {!shown.length ? (
          <div className="ins-none"><Art name={v || "other"} className="ins-none-art" /><p>{t("没有符合筛选的洞见", "No insights match these filters", "Keine passenden Erkenntnisse")}</p></div>
        ) : layout === "flat" ? (
          <div className="insights-grid">{shown.map(card)}</div>
        ) : (
          <div className="ins-timeline">{weeks.map((w, wn) => {
            const items = shown.filter(i => i.id.startsWith(w + ":")); if (!items.length) return null;
            const L = weekLabel(w);
            return (
              <section key={w} className={`ins-week${L.current ? " is-current" : ""}`} style={{ "--wi": Math.min(wn, 4) }}>
                <header className="ins-week-head"><i className="ins-dot"></i><strong>{L.rel}</strong><span>{L.range}</span><span className="ins-week-count">{items.length} {t("条", "items", "Einträge")}</span></header>
                <div className="insights-grid">{items.map(card)}</div>
              </section>
            );
          })}</div>
        )}
      </div>
      {lightbox}
    </div>
  );
}
