// Sidebar: brand, page navigation (user order, phone "More" sheet), daily quote, profile chip and sync
// status. The phone layout turns the same nav into the bottom tab bar (CSS).
import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { shell, shellActions } from "../shell-store.js";
import { openCloudBaseAuth } from "./CloudbaseAuth.jsx";
import { openProfileDialog } from "../profile-settings.js";

const ICONS = { today: "▦", week: "✓", longrange: "⚑", timeline: "⋮", insights: "✦", ledger: "€", review: "↗", habits: "⌁" };
const pick = (lang, zh, en, de) => (lang === "zh" ? zh : lang === "de" ? de : en);
const BOOK = <svg viewBox="0 0 24 24"><path d="M6 4.5h11a2 2 0 0 1 2 2v13H8a2 2 0 0 1-2-2v-13Z" /><path d="M8 4.5v15M11 9h5m-5 4h5" /></svg>;

function NavLabel({ view, lang, t }) {
  const full = t(`nav.${view}`);
  const short = lang === "de" ? { habits: "Gewohnh.", insights: "Einbl." }[view] : "";
  return <>
    <span className="nav-icon">{ICONS[view]}</span>
    <span className="nav-label">{short ? <><span className="nav-label-full">{full}</span><span className="nav-label-short" aria-hidden="true">{short}</span></> : full}</span>
  </>;
}

function Avatar({ s }) {
  if (s.avatar) {
    const f = s.avatarPreview || { x: s.fx, y: s.fy, zoom: s.fz };
    const style = { objectPosition: `${f.x}% ${f.y}%`, transformOrigin: `${f.x}% ${f.y}%`, transform: f.zoom > 1 ? `scale(${f.zoom})` : "" };
    return <span className="avatar has-photo" id="sidebarAvatar" aria-hidden="true"><img src={s.avatar} alt="" draggable={false} style={style} /></span>;
  }
  return <span className="avatar" id="sidebarAvatar" aria-hidden="true">{s.hasName ? Array.from(s.name)[0].toLocaleUpperCase() : BOOK}</span>;
}

export function Sidebar() {
  const s = useSyncExternalStore(shell.subscribe, shell.getSnapshot, shell.getSnapshot);
  const t = shellActions.t;
  const order = [...(s.hosted ? [] : ["insights"]), ...s.order.split(","), "habits"];
  const tabs = s.tabs.split(",");
  const [moreOpen, setMoreOpen] = useState(false);
  const items = useRef({});
  const more = useRef(null);
  const previous = useRef(s.view);
  const pressed = useRef("");

  useLayoutEffect(() => { document.body.classList.toggle("sidebar-collapsed", s.collapsed); }, [s.collapsed]);
  // Press and landing pulses go on after React has written the new active class, which would otherwise
  // replace a class added at click time. No pulse on first paint.
  useLayoutEffect(() => {
    if (previous.current === s.view) return;
    previous.current = s.view;
    const node = items.current[s.view];
    if (!node) return;
    if (pressed.current === s.view) globalThis.LifeLedgerInteraction?.pressBump?.(node, "is-nav-press");
    pressed.current = "";
    if (s.pulse) globalThis.LifeLedgerInteraction?.restartClass?.(node, "is-landing", 480);
  }, [s.view]);
  useEffect(() => {
    if (!moreOpen) return;
    const close = event => {
      if (event.type === "keydown" && event.key !== "Escape") return;
      if (event.type === "click" && event.target.closest?.(".nav-more-sheet, .nav-more")) return;
      setMoreOpen(false);
      if (event.type === "keydown") more.current?.focus();
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", close); };
  }, [moreOpen]);

  const collapseLabel = s.collapsed ? pick(s.lang, "展开侧边栏", "Expand sidebar", "Seitenleiste öffnen") : pick(s.lang, "收起侧边栏", "Collapse sidebar", "Seitenleiste schließen");
  const edit = pick(s.lang, "编辑名称和头像", "Edit name and photo", "Name und Bild bearbeiten");
  const overflow = order.filter(view => !tabs.includes(view) && (view !== "insights" || s.hosted));
  const moreActive = overflow.includes(s.view);

  return (
    <aside className="sidebar">
      <button className="sidebar-toggle" id="sidebarToggle" type="button" aria-label={collapseLabel} title={collapseLabel}
        aria-expanded={String(!s.collapsed)} onClick={shellActions.toggleSidebar}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 7-5 5 5 5" /></svg>
      </button>
      <a className="brand" href="#" aria-label={t("brand")}>
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 32 32" fill="none">
            <circle cx="16.3" cy="6" r="2.5" fill="currentColor" stroke="none" />
            <path className="walker-body" d="m15.3 10.1-2.7 6.2 4.1 2.1 1.7 7.3m-3-15.2 5 3.5 3.5-1.8m-11 4.2-5.2 8.1" />
            <path className="brand-path" d="M4.5 27.2c6.6-3.6 14.5-4.1 23-.9" />
          </svg>
        </span>
        <span className="brand-copy"><strong>{t("brand")}</strong><small>{t("brandSmall")}</small></span>
      </a>
      <nav className="main-nav" aria-label={pick(s.lang, "主导航", "Main navigation", "Hauptnavigation")}>
        {order.map(view => {
          const active = view === s.view;
          return <button key={view} ref={node => { items.current[view] = node; }} className={active ? "nav-item active" : "nav-item"} data-view={view}
            title={t(`nav.${view}`)} aria-current={active ? "page" : undefined} hidden={view === "insights" && !s.hosted}
            data-nav-more={tabs.includes(view) ? undefined : ""}
            onClick={event => {
              if (view === s.view) globalThis.LifeLedgerInteraction?.pressBump?.(event.currentTarget, "is-nav-press");
              else pressed.current = view;
              shellActions.navigate(view);
            }}>
            <NavLabel view={view} lang={s.lang} t={t} />
          </button>;
        })}
        <button ref={more} className={moreActive ? "nav-item nav-more active" : "nav-item nav-more"} type="button" aria-haspopup="menu"
          aria-expanded={String(moreOpen)} aria-current={moreActive ? "page" : undefined} onClick={() => setMoreOpen(open => !open)}>
          <span className="nav-icon">⋯</span><span className="nav-label">{pick(s.lang, "更多", "More", "Mehr")}</span>
        </button>
        <div className="nav-more-sheet" role="menu" hidden={!moreOpen}>
          {moreOpen && overflow.map(view => <button key={view} type="button" role="menuitem" data-go={view}
            className={view === s.view ? "active" : undefined} aria-current={view === s.view ? "page" : undefined}
            onClick={() => { setMoreOpen(false); shellActions.navigate(view); }}>
            <NavLabel view={view} lang={s.lang} t={t} />
          </button>)}
        </div>
      </nav>
      <div className="sidebar-note">
        <span className="pulse-dot"></span>
        <p>{s.quoteText}{s.quoteSource ? <small>{s.quoteSource}</small> : null}</p>
      </div>
      <div className="profile">
        <button className="profile-identity" id="profileEditButton" type="button" onClick={() => openProfileDialog()} aria-haspopup="dialog" aria-label={`${s.name} · ${edit}`} title={edit}>
          <Avatar s={s} />
          <span className="profile-copy"><strong>{s.name}</strong><small id="profileSaveMode">{s.saveText}</small></span>
        </button>
        <div className="profile-actions">
          <button className={s.cloudbase && s.saveMode === "cloud" ? "icon-button cloud-account-button connected" : "icon-button cloud-account-button"}
            id="cloudAccountButton" type="button" title={t("cloudbase.account")} aria-label={t("cloudbase.account")} hidden={!s.cloudbase}
            onClick={() => void openCloudBaseAuth()}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 8.2 4.5 4.5 0 0 0 7 18Z" />
              <path d="m9.5 13 2 2 3.5-4" />
            </svg>
          </button>
        </div>
      </div>
    </aside>
  );
}
