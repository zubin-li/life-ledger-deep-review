// Bank import wizard converted 1:1 from the HTML strings in ui/money-ui.js (2026-12-25). The wizard state lives in
// ui.import; actions there call mountImportSheet() (fresh mount, as before) or paintImport() (in-place update).
import { cloneElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import {
  ui, ctxNow, core, bank, t, money, ledgerState, importSheetEl, closeImportWizard, importCounts, importCommitCount, importCommitClick,
  previewCells, presetLabel, fieldLabel, IMPORT_FIELDS, mappingReady, guessImportCategory, txLabel, learnText, dayLabel,
  setImportCategory, toggleImportLearn, importBack, importCopyPrompt, removeImportFile, ingestImportFiles, setImportAccount, setImportOwner, importNext,
} from "../money-ui.js";
import { CategoryPicker, resetPickers } from "./MoneySheets.jsx";

let importRoot = null, shown = null, opened = 0;
export function showImport(node) {
  const el = importSheetEl();
  if (!importRoot) { el.replaceChildren(); importRoot = createRoot(el); }
  shown = cloneElement(node, { key: ++opened });
  resetPickers();
  flushSync(() => importRoot.render(shown));
  return el;
}
export function paintImport() { if (importRoot && shown) { shown = cloneElement(shown); resetPickers(); flushSync(() => importRoot.render(shown)); } }
export function dropImportRoot() { if (importRoot) { importRoot.unmount(); importRoot = null; shown = null; } }

// Text inputs commit on the native change event (blur / Enter), as before.
const onCommit = fn => el => { if (el) el.onchange = fn; };

function StepOne({ imp, ledger }) {
  const B = bank(), ctx = ctxNow();
  const prompt = B.buildAiImportPrompt ? B.buildAiImportPrompt(ledger, { lang: ctx.lang?.() || "en" }) : "";
  const files = imp.files || [];
  const drag = on => e => { e.preventDefault(); e.currentTarget.classList.toggle("is-drag", on); };
  return (
    <>
      <p className="sub">{t("一次放入所有 CSV 或 Amex XLSX 账单，逐份确认账户，或粘贴 AI 整理的结果。", "Drop all CSV or Amex XLSX statements at once, confirm each account, or paste an AI result.", "Alle CSV- oder Amex-XLSX-Auszüge gemeinsam ablegen, Konten bestätigen oder ein KI-Ergebnis einfügen.")}</p>
      <div className="money-import-ai-actions">
        <button className="secondary-button" type="button" data-import-copy-prompt="" onClick={importCopyPrompt}>{t("复制 AI 提示词", "Copy AI prompt", "KI-Prompt kopieren")}</button>
        {imp.promptCopied ? <span className="money-hint money-import-copied">{t("已复制", "Copied", "Kopiert")}</span> : null}
      </div>
      <details className="money-import-prompt" open={!!imp.aiPromptOpen} onToggle={e => { imp.aiPromptOpen = e.currentTarget.open; }}><summary>{t("查看提示词", "View prompt", "Prompt anzeigen")}</summary>
        <textarea className="money-textarea money-import-prompt-text" readOnly rows={8} value={prompt}></textarea>
      </details>
      <label className="money-import-drop" onDragOver={drag(true)} onDragLeave={e => e.currentTarget.classList.remove("is-drag")} onDrop={e => { drag(false)(e); ingestImportFiles(e.dataTransfer?.files); }}><input type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-import-file="" multiple hidden onChange={e => { ingestImportFiles(e.target.files); e.target.value = ""; }} /><span>{t("点选或拖入 CSV / XLSX 文件", "Tap or drop CSV / XLSX files", "CSV- / XLSX-Dateien wählen oder ablegen")}</span></label>
      {files.length ? <ul className="money-import-files">{files.map((f, i) => <li key={i}><span>{f.name}</span><button className="money-import-file-x" type="button" data-import-file-remove={i} aria-label={t("移除", "Remove", "Entfernen")} onClick={() => removeImportFile(i)}>×</button></li>)}</ul> : null}
      <label className="money-field"><span>{t("粘贴 AI 结果", "Paste AI result", "KI-Ergebnis einfügen")}</span>
        <textarea className="money-textarea" rows={5} data-import-paste="" placeholder={t("可含 ``` 代码块与 ROWS=/TOTAL= 行", "May include a ``` fence and ROWS=/TOTAL=", "Darf ```-Block und ROWS=/TOTAL= enthalten")} defaultValue={imp.pasteText || ""} onChange={e => { imp.pasteText = e.target.value; imp.error = ""; }}></textarea>
      </label>
      <label className="money-toggle money-import-pending"><span>{t("跳过银行尚未入账的交易", "Skip pending rows", "Vorgemerkte überspringen")}</span><button className="money-switch" type="button" role="switch" aria-checked={String(!!imp.skipPending)} data-import-skip-pending="" onClick={() => { imp.skipPending = !imp.skipPending; paintImport(); }}></button></label>
    </>
  );
}

function StepTwo({ imp }) {
  const unsure = imp.parsed.presetId === "generic" || !mappingReady(imp.mapping);
  const cols = imp.parsed.columns || [];
  // Decided once per mount: the toggle button stays while the panel opens and closes.
  const [sure] = useState(() => !unsure && !imp.mappingOpen);
  const preview = previewCells(imp.parsed, imp.mapping);
  const n = (imp.mapQueue || []).length || 1, at = (imp.mapAt || 0) + 1;
  return (
    <>
      <p className="money-import-detect">{`${t(`正在对应：${imp.mapLabel || ""}（${at}/${n}）`, `Mapping: ${imp.mapLabel || ""} (${at}/${n})`, `Zuordnung: ${imp.mapLabel || ""} (${at}/${n})`)} · ${t("识别为：", "Detected as: ", "Erkannt als: ")}`}<strong>{presetLabel(imp.parsed.presetId)}</strong></p>
      {sure ? <button className="money-link money-import-map-toggle" type="button" data-import-map-toggle="" onClick={() => { imp.mappingOpen = !imp.mappingOpen; paintImport(); }}>{t("列对应关系（已自动识别）", "Column mapping (auto-detected)", "Spaltenzuordnung (automatisch)")}</button> : null}
      <div className={`money-import-map${sure && !imp.mappingOpen ? " is-collapsed" : ""}`} data-import-map-panel="">
        <table className="money-import-table"><thead><tr>{IMPORT_FIELDS.map(f => <th key={f}>{fieldLabel(f)}<div><select className="money-select" data-map-field={f} defaultValue={String(cols[imp.mapping[f]] != null ? imp.mapping[f] : -1)} onChange={e => { const v = Number(e.target.value); imp.mapping[f] = v >= 0 ? v : -1; imp.parsed.presetId = "generic"; }}><option value="-1">{t("（不对应）", "(none)", "(keine)")}</option>{cols.map((c, i) => <option key={i} value={i}>{c}</option>)}</select></div></th>)}</tr></thead>
        <tbody>{preview.map((row, r) => <tr key={r}>{row.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody></table>
      </div>
    </>
  );
}

function ReviewItem({ imp, ledger, item, kind }) {
  const pick = { include: kind !== "duplicate", ...imp.picks[item.index] };
  pick.categoryId ||= guessImportCategory(ledger, item.row);
  const row = item.row;
  const matched = kind === "matched", skipped = kind === "skipped";
  const sug = pick.suggest && (imp.plan.suggestions || []).find(s => s.index === item.index);
  const include = skipped ? false : pick.include;
  const uncat = !skipped && (!pick.categoryId || ["other", "other-income"].includes(ledger.categories.find(c => c.id === pick.categoryId)?.defaultSlug));
  const picks = () => imp.picks[item.index];
  return (
    <li className={`money-import-row${uncat ? " is-uncategorized" : ""}`} data-kind={kind} data-import-row={item.index}>
      <label className="money-import-check">{skipped ? null : <input type="checkbox" data-import-pick={item.index} defaultChecked={include} onChange={e => { if (picks()) picks().include = e.target.checked; paintImport(); }} />}
      <span className="money-import-payee">{row.payee || row.text || "—"}</span>{row.sourceId ? <span className="money-import-source">{row.sourceId}</span> : null}</label>
      <span className={`money-num ${row.amountMinor > 0 ? "in" : ""}`}>{money(row.amountMinor, row.currency)}</span>
      {skipped ? <span className="money-hint">{t("已跳过", "Skipped", "Übersprungen")}</span> : <CategoryPicker value={pick.categoryId} kind={row.amountMinor > 0 ? "" : "expense"} ledger={ledger} token={`imp-${item.index}`} warn={uncat} onPick={id => setImportCategory(item.index, id)} />}
      {!skipped && pick.userCat && pick.learnKey ? <label className="money-learn"><input type="checkbox" data-import-learn={item.index} defaultChecked={!!pick.learn} onChange={e => toggleImportLearn(item.index, e.target.checked)} /><span>{learnText(pick.learnKey, pick.categoryId)}</span></label> : null}
      {matched ? <span className="money-import-merge">{t("合并到：", "Merges with: ", "Verknüpft mit: ")}{txLabel(ledger, pick.mergeTxId || item.txId)}</span> : null}
      {sug ? <label className="money-import-suggest"><input type="checkbox" data-import-merge={item.index} defaultChecked={!!pick.mergeTxId} onChange={e => {
        const p = picks();
        if (!p) return;
        if (e.target.checked) { p.mergeTxId = sug?.candidates?.[0]?.txId || sug?.candidates?.[0] || p.suggestTxId; p.include = false; }
        else { p.mergeTxId = ""; p.include = true; }
        paintImport();
      }} />{t("与手记合并：", "Merge with: ", "Zusammenführen mit: ")}{txLabel(ledger, pick.mergeTxId || pick.suggestTxId)}</label> : null}
    </li>
  );
}

function PairSide({ row }) {
  return row ? <span className="money-import-pair-side"><span className="money-import-payee">{row.payee || row.text || "—"}</span>{" "}<span className={`money-num ${row.amountMinor > 0 ? "in" : ""}`}>{money(row.amountMinor, row.currency)}</span>{" "}<span className="money-import-source">{row.sourceId || ""}</span></span> : null;
}

function StepThree({ imp, ledger }) {
  const unread = imp.unreadable || [];
  const counts = importCounts();
  const chips = [
    ["new", t("新增", "New", "Neu"), counts.new],
    ["offset", t("内部抵消", "Internal offsets", "Interne Verrechnung"), counts.offset],
    ["duplicate", t("可能重复", "Possible duplicate", "Mögliches Duplikat"), counts.duplicate],
    ["uncategorized", t("待分类", "Uncategorized", "Nicht kategorisiert"), counts.uncategorized],
    ["unreadable", t("无法读取", "Unreadable", "Nicht lesbar"), counts.unreadable],
    ["skipped", t("已跳过", "Skipped", "Übersprungen"), counts.skipped],
  ];
  const proposals = [...new Map(imp.parsedFiles.filter(f => f.proposal).map(f => [f.proposal.id, f.proposal])).values()];
  const byDay = new Map();
  const push = (item, kind) => { const d = item.row?.date || ""; if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push({ item, kind }); };
  (imp.plan.skipped || []).forEach(item => push(item, "skipped"));
  (imp.plan.matched || []).forEach(item => push(item, "matched"));
  (imp.plan.new || []).forEach(item => push(item, "new"));
  (imp.plan.possibleDuplicates || []).forEach(item => push(item, "duplicate"));
  const days = [...byDay.keys()].sort((a, b) => b.localeCompare(a));
  const transferEntries = (imp.plan.transfers || []).map((tr, i) => ({ tr, i }));
  const offsetEntries = transferEntries.filter(e => e.tr.kind === "withinFile" || e.tr.kind === "ledger");
  const ownEntries = transferEntries.filter(e => e.tr.kind === "possible-own");
  const transferBox = i => <input type="checkbox" data-import-transfer={i} defaultChecked={!!imp.transferPicks[i]} onChange={e => { imp.transferPicks[i] = e.target.checked; paintImport(); }} />;
  return (
    <>
      <div className="money-import-summary">{chips.map(([k, label, n]) => <span key={k} className={`money-chip${k === "uncategorized" && n ? " money-chip-warn" : ""}`} style={{ "--c": `var(--cat-${k === "uncategorized" && n ? "4" : "7"})` }}>{`${label} `}<b>{n}</b></span>)}</div>
      {!ledger.settings.ownerNames.length ? <label className="money-field"><span>{t("你的姓名（用于识别自己账户之间的转账）", "Your name (to recognise transfers between your own accounts)", "Dein Name (um Umbuchungen zwischen eigenen Konten zu erkennen)")}</span><input className="money-input" data-import-owner="" defaultValue={imp.ownerName} maxLength={80} autoComplete="name" ref={onCommit(e => setImportOwner(e.target.value))} /></label> : null}
      {imp.parsedFiles.map((f, i) => <label key={i} className="money-field"><span>{`${f.name} · ${presetLabel(f.parsed.presetId)}`}</span><select className="money-select" data-import-account={i} aria-label={t(`${f.name} 的账户`, `Account for ${f.name}`, `Konto für ${f.name}`)} defaultValue={f.accountId} onChange={e => setImportAccount(i, e.target.value)}>
        {(ledger.accounts || []).filter(a => !a.archived).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        {proposals.map(a => <option key={a.id} value={a.id}>{t(`新建账户：${a.name}`, `Create account: ${a.name}`, `Konto anlegen: ${a.name}`)}</option>)}
      </select></label>)}
      {(imp.sourceChecks || []).map((s, i) => {
        const mismatch = s.aiReport && (s.aiReport.rows !== s.parsed || s.aiReport.totalMinor !== s.total);
        return [
          <p key={`c${i}`} className="money-import-ai-check" data-import-rowcheck="">{t(`${s.name}：已解析 ${s.parsed} 行，合计 ${(s.total / 100).toFixed(2)}`, `${s.name}: parsed ${s.parsed} rows, total ${(s.total / 100).toFixed(2)}`, `${s.name}: ${s.parsed} Zeilen gelesen, Summe ${(s.total / 100).toFixed(2)}`)}</p>,
          s.aiReport ? <p key={`a${i}`} className={`money-import-ai-check${mismatch ? " is-warn" : ""}`}>{t(
            `AI 报告 ROWS=${s.aiReport.rows} TOTAL=${(s.aiReport.totalMinor / 100).toFixed(2)} · 实际解析 ${s.parsed} 行 / ${(s.total / 100).toFixed(2)}`,
            `AI reported ROWS=${s.aiReport.rows} TOTAL=${(s.aiReport.totalMinor / 100).toFixed(2)} · parsed ${s.parsed} rows / ${(s.total / 100).toFixed(2)}`,
            `KI meldet ROWS=${s.aiReport.rows} TOTAL=${(s.aiReport.totalMinor / 100).toFixed(2)} · geparst ${s.parsed} Zeilen / ${(s.total / 100).toFixed(2)}`,
          )}</p> : null,
        ];
      })}
      {offsetEntries.length ? <section className="money-day-group"><h4>{t("内部抵消", "Internal offsets", "Interne Verrechnung")}</h4><p className="money-hint">{t("已勾选的两边都不计入收支。取消勾选则两笔都按普通收入或支出导入。", "Checked pairs stay out of income and expense. Uncheck to import both rows as normal income or expense.", "Angehakte Paare zählen nicht als Einnahme oder Ausgabe. Ohne Haken werden beide Zeilen normal gebucht.")}</p><ul className="money-import-review">{offsetEntries.map(({ tr, i }) => <li key={i} className="money-import-row"><label className="money-import-check">{transferBox(i)}<span className="money-import-pair">{tr.kind === "ledger"
        ? <><PairSide row={tr.row} />{" ↔ "}<span className="money-import-source">{txLabel(ledger, tr.txId)}</span></>
        : <><PairSide row={tr.rowA} />{" ↔ "}<PairSide row={tr.rowB} /></>}</span></label></li>)}</ul></section> : null}
      {ownEntries.length ? <section className="money-day-group"><h4>{t("可能是自己账户转账", "Possibly own transfer", "Möglicherweise eigene Umbuchung")}</h4><p className="money-hint">{t("已勾选的记为转账。取消勾选则按普通收支导入。", "Checked rows import as transfers. Uncheck to import them as normal income or expense.", "Angehakte Zeilen werden als Umbuchung gebucht. Ohne Haken als normale Einnahme oder Ausgabe.")}</p><ul className="money-import-review">{ownEntries.map(({ tr, i }) => <li key={i} className="money-import-row"><label className="money-import-check">{transferBox(i)}<span>{`${tr.row?.payee || tr.row?.text || tr.row?.note || "—"} · ${money(tr.row?.amountMinor, tr.row?.currency)}`}</span>{tr.row?.sourceId ? <span className="money-import-source">{tr.row.sourceId}</span> : null}</label></li>)}</ul></section> : null}
      {days.map(day => byDay.get(day)?.length ? <section key={day} className="money-day-group"><h4><span>{dayLabel(day)}</span></h4><ul className="money-import-review">{byDay.get(day).map(({ item, kind }) => <ReviewItem key={`${kind}-${item.index}`} imp={imp} ledger={ledger} item={item} kind={kind} />)}</ul></section> : null)}
      {unread.length ? <section className="money-day-group"><h4>{t("无法读取", "Unreadable", "Nicht lesbar")}</h4><ul className="money-import-review">{unread.map((u, i) => <li key={i} className="money-import-row"><span className="money-import-payee">{u.raw || ""}</span>{u.source ? <span className="money-import-source">{u.source}</span> : null}</li>)}</ul></section> : null}
    </>
  );
}

export function ImportSheet({ ledger }) {
  const imp = ui.import;
  const step = imp.step;
  const wide = (step === 2 && imp.parsed) || (step === 3 && imp.plan);
  const n = importCommitCount();
  return (
    <>
      <div className="money-scrim" data-close-import="" onClick={closeImportWizard}></div>
      <div className={`money-sheet${wide ? " money-sheet-wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby="moneyImportTitle">
        <div className="money-import-steps" aria-hidden="true">{[1, 2, 3].map(k => <span key={k} className={`money-import-step${k === step ? " is-on" : k < step ? " is-done" : ""}`}>{k}</span>)}</div>
        <h3 id="moneyImportTitle">{t("导入银行账单", "Import bank statement", "Kontoauszug importieren")}</h3>
        {step === 1 ? <StepOne imp={imp} ledger={ledger} /> : step === 2 && imp.parsed ? <StepTwo imp={imp} /> : step === 3 && imp.plan ? <StepThree imp={imp} ledger={ledger} /> : null}
        <p className="money-error" data-import-error="" role="alert">{imp.error || ""}</p>
        <div className="money-sheet-actions">
          {step > 1 ? <button className="secondary-button" type="button" data-import-back="" onClick={importBack}>{t("上一步", "Back", "Zurück")}</button> : <button className="secondary-button" type="button" data-close-import="" onClick={closeImportWizard}>{t("取消", "Cancel", "Abbrechen")}</button>}
          {step < 3
            ? <button className="primary-button" type="button" data-import-next="" onClick={e => importNext(e.currentTarget)}>{step === 2 && imp.mapAt >= (imp.mapQueue.length || 1) - 1 ? t("查看预览", "Review", "Vorschau") : t("下一步", "Next", "Weiter")}</button>
            : <button className="primary-button" type="button" data-import-commit="" onClick={importCommitClick}>{t(`导入 ${n} 笔`, `Import ${n} entries`, `${n} Buchungen importieren`)}</button>}
        </div>
      </div>
    </>
  );
}
