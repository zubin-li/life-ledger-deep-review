// Top bar: page title, phone toolbar toggle, sync status, settings, language, month jump and "back to
// today"; below it the sample-data notice. Actions still owned by the old page scripts are called by name.
import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { shell, shellActions } from "../shell-store.js";
import { changeLanguage, goToToday, saveModeClicked } from "../page-events.js";
import { jumpToMonth } from "../today-actions.js";
import { openSettingsDialog } from "../profile-settings.js";
import { resetPreviewDemoWorkspace, clearDemoWorkspace } from "../demo.js";
import { restartClass } from "../motion.js";

const FLAGS = { zh: "🇨🇳", de: "🇩🇪", en: "🇬🇧" };
// The list grows with time instead of stopping at 2035; a year already open always appears (M5-41).
const LAST_YEAR = Math.max(2035, new Date().getFullYear() + 5);
const yearsFor = shown => {
  const first = Math.min(2026, shown || 2026), last = Math.max(LAST_YEAR, shown || LAST_YEAR);
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
};
const MONTHS = Array.from({ length: 12 }, (_, i) => i);
const pick = (lang, zh, en, de) => (lang === "zh" ? zh : lang === "de" ? de : en);

function useMedia(query) {
  const [matches, setMatches] = useState(() => globalThis.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const media = matchMedia(query), update = () => setMatches(media.matches);
    media.addEventListener("change", update);
    update();
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
}

export function Topbar() {
  const s = useSyncExternalStore(shell.subscribe, shell.getSnapshot, shell.getSnapshot);
  const t = shellActions.t;
  const mobile = useMedia("(max-width: 760px)");
  const [toolbarOpen, setToolbarOpen] = useState(false);
  const title = useRef(null);
  const shownView = useRef(s.view);
  useEffect(() => {
    if (shownView.current === s.view) return;
    shownView.current = s.view;
    if (s.pulse) restartClass(title.current, "is-view-switch", 520);
  }, [s.view]);

  const settings = pick(s.lang, "设置", "Settings", "Einstellungen");
  const toolbarLabel = toolbarOpen ? t("toolbar.close") : t("toolbar.open");
  const saveClass = ["save-mode", ...["cloud", "syncing", "auth"].filter(mode => s.saveMode === mode)].join(" ");
  const actionsClass = ["top-actions", mobile && (toolbarOpen ? "mobile-open" : "mobile-collapsed")].filter(Boolean).join(" ");

  return (
    <>
      <header className="topbar">
        <div className="topbar-copy">
          <h1 id="viewTitle" ref={title}>{t(`viewTitles.${s.view}`)}</h1>
        </div>
        <button className="mobile-toolbar-toggle" id="mobileToolbarToggle" type="button" aria-expanded={String(mobile && toolbarOpen)}
          aria-controls="mobileTopActions" aria-label={toolbarLabel} hidden={!mobile} onClick={() => setToolbarOpen(open => !open)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="8" cy="17" r="2" />
          </svg>
          <span id="mobileToolbarLabel">{t("toolbar.short")}</span>
        </button>
        <div className={actionsClass} id="mobileTopActions">
          <span className={saveClass} id="saveMode" title={s.saveTitle} onClick={saveModeClicked}>
            <i></i>
            <span>{s.saveBadge}</span>
          </span>
          <button className="icon-button settings-button" id="settingsButton" type="button" onClick={() => openSettingsDialog()} title={settings} aria-label={settings}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
            </svg>
          </button>
          <label className="language-switcher" htmlFor="languageSelect">
            <span className="language-flag" id="languageFlag" aria-hidden="true">{FLAGS[s.lang] || FLAGS.en}</span>
            <select id="languageSelect" value={s.lang} onChange={event => changeLanguage(event.target.value)}
              aria-label={pick(s.lang, "选择界面语言", "Select interface language", "Sprache der Oberfläche wählen")}>
              <option value="en">English</option>
              <option value="de">Deutsch</option>
              <option value="zh">中文</option>
            </select>
          </label>
          <div className="date-jump">
            <select id="yearSelect" aria-label={pick(s.lang, "选择年份", "Select year", "Jahr wählen")} value={s.year}
              onChange={event => jumpToMonth(Number(event.target.value), s.month)}>
              {yearsFor(s.year).map(year => <option key={year} value={year}>{year}</option>)}
            </select>
            <span>{t("yearSuffix")}</span>
            <select id="monthSelect" aria-label={pick(s.lang, "选择月份", "Select month", "Monat wählen")} value={s.month}
              onChange={event => jumpToMonth(s.year, Number(event.target.value))}>
              {MONTHS.map(month => <option key={month} value={month}>{String(month + 1).padStart(2, "0")}</option>)}
            </select>
            <span>{t("monthSuffix")}</span>
          </div>
          <button className="primary-button" id="todayButton" onClick={goToToday}>{t("todayButton")}</button>
        </div>
      </header>
      <aside className="demo-workspace-notice" id="demoWorkspaceNotice" hidden={!s.demo} aria-live="polite">
        <p id="demoWorkspaceNoticeText">{s.demo ? s.demoMessage : ""}</p>
        <div className="demo-workspace-actions">
          <button className="secondary-button" id="demoPreviewReset" type="button" hidden={!s.demoPreview || !s.demoUnchanged}
            aria-label={s.demoReset || undefined} onClick={() => resetPreviewDemoWorkspace()}>{s.demoReset}</button>
          <button className="secondary-button" id="clearDemoWorkspace" type="button" hidden={!s.demoUnchanged} aria-label={s.demoClear || undefined}
            onClick={() => clearDemoWorkspace()}>{s.demoClear}</button>
        </div>
      </aside>
    </>
  );
}
