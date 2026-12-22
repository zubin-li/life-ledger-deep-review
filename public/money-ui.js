/* Life Ledger 2.1 Slice 2 B1 — Money page. Owns #ledgerView .ledger-page when loaded (see ledger-ui.js render()).
   Data helpers live in ledger-core.js (moneyMonth, budgetHint, filterMoneyRows, guessCategory, FX helpers). */
(function (root) {
  const FX_API = "https://api.frankfurter.dev/v1/";
  const CURRENCIES = ["EUR", "CNY", "USD", "GBP", "CHF", "JPY"];
  const ui = {
    drill: "", chartDrill: "", pickedDay: "", listKind: "", categoryMode: "expense", showSettings: false, listExpanded: false,
    filterOpen: false, settingsAddAccount: false, scrollList: false,
    accountIds: undefined, reviewApply: null, reviewEarlier: false, importSummary: null,
    filters: { categoryId: "", currency: "", source: "", search: "" },
    sheet: null, sheetHost: "", editTxId: "", editRecId: "", catTouched: false, import: null,
  };
  const charts = {};
  let ctx = null;
  let nav = null;
  let appliedNavDay = "";
  let escapeBound = false;

  const core = () => root.LifeLedgerLedger;
  const bank = () => root.LifeLedgerBankImport;
  const t = (zh, en, de) => ctx.text(zh, en, de);
  const esc = s => ctx.escape(String(s ?? ""));
  const css = name => getComputedStyle(document.querySelector("#ledgerView .money-page") || document.body).getPropertyValue(name).trim();

  const ACCOUNT_FILTER_KEY = "life-ledger-money-accounts";
  // Deliberately outside app-state and the life-ledger* sample/backup key namespace.
  const AI_KEY = "ll-device-deepseek-key";
  let aiBusy = false, aiRun = 0, aiController = null;
  function cancelAi() {
    ++aiRun; aiController?.abort(); aiController = null; aiBusy = false;
  }
  const AI_ENDPOINT = "ll-device-ai-endpoint", AI_MODEL = "ll-device-ai-model";
  function aiKey() { try { return root.localStorage?.getItem(AI_KEY) || ""; } catch { return ""; } }
  function aiProvider() {
    try {
      const store = root.localStorage;
      // Keys saved before 3.1.7 could only be DeepSeek keys (blank address meant DeepSeek): record that choice once.
      if (store?.getItem(AI_KEY) && !store.getItem(AI_ENDPOINT)) {
        const legacy = core().AI_PROVIDERS.find(p => p.id === "deepseek");
        store.setItem(AI_ENDPOINT, legacy.endpoint); if (!store.getItem(AI_MODEL)) store.setItem(AI_MODEL, legacy.model);
      }
      return { endpoint: store?.getItem(AI_ENDPOINT) || "", model: store?.getItem(AI_MODEL) || "" };
    } catch { return { endpoint: "", model: "" }; }
  }
  const presetFor = endpoint => core().AI_PROVIDERS.find(p => core().aiEndpointUrl(p.endpoint) === core().aiEndpointUrl(endpoint));
  function aiSummary() {
    const { endpoint, model } = aiProvider(); if (!endpoint) return t("未设置", "Not set up", "Nicht eingerichtet");
    let host = endpoint; try { host = new URL(endpoint).host; } catch { /* shown as typed */ }
    return `${presetFor(endpoint)?.name || host} · ${model}`;
  }
  function aiError(code) {
    if (code === "key") return t("密钥无效，请在设置中检查。", "Check your API key in Settings.", "Bitte API-Schlüssel in den Einstellungen prüfen.");
    if (code === "endpoint") return t("请先选择服务商，或填写 https 开头的 API 地址。", "Choose a provider or enter an https API address.", "Wähle einen Anbieter oder gib eine https-API-Adresse ein.");
    if (code === "model") return t("请选择或填写模型。", "Choose or enter a model.", "Wähle oder gib ein Modell ein.");
    if (code === "rate") return t("请求太频繁，请稍后再试。", "Too many requests. Please try again later.", "Zu viele Anfragen. Bitte später erneut versuchen.");
    if (code === "response") return t("AI 返回的建议无法使用，请重试。", "The AI suggestions could not be read. Please try again.", "Die KI-Vorschläge konnten nicht gelesen werden. Bitte erneut versuchen.");
    return t("连接失败，请稍后重试；账本没有变化。", "Connection failed. Try again later; your ledger is unchanged.", "Verbindung fehlgeschlagen. Bitte später erneut versuchen; das Kontobuch ist unverändert.");
  }
  function aiSettingsHtml() {
    return `<section class="money-ios-group"><h4 class="money-ios-cap">${t("AI 整理（可选）", "AI tidy (optional)", "KI aufräumen (optional)")}</h4><div class="money-ios-card money-ai-settings">
      <p>${esc(aiSummary())}</p><p class="money-hint">${t("用你自己的 AI 账号：选服务商、选模型、填上你的 API 密钥。任何兼容 OpenAI 接口的服务都可以。只把去重、去敏后的商户/收款方与备注文字发给你选的服务；密钥只存在本机；AI 的建议要你确认后才会生效。", "Use your own AI account: pick a provider and a model, then add your API key. Any OpenAI-compatible service works. Only deduplicated, redacted merchant/payee and note text goes to the service you pick; your key stays on this device and suggestions need your confirmation.", "Nutze dein eigenes KI-Konto: Anbieter und Modell wählen, dann deinen API-Schlüssel eintragen. Jeder OpenAI-kompatible Dienst funktioniert. Nur bereinigte, deduplizierte Händler-/Empfänger- und Notiztexte gehen an den gewählten Dienst; der Schlüssel bleibt auf diesem Gerät und Vorschläge brauchen deine Bestätigung.")}</p>
      <form data-ai-key-form><label class="money-field"><span>${t("服务商", "Provider", "Anbieter")}</span><select class="money-input" name="aiPreset" data-ai-preset><option value="">${t("请选择…", "Choose…", "Auswählen…")}</option>${core().AI_PROVIDERS.map(p => `<option value="${esc(p.id)}" ${presetFor(aiProvider().endpoint)?.id === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}<option value="custom" ${aiProvider().endpoint && !presetFor(aiProvider().endpoint) ? "selected" : ""}>${t("其他（自填地址）", "Other (enter address)", "Andere (Adresse eingeben)")}</option></select></label>
      <label class="money-field"><span>${t("API 地址", "API address", "API-Adresse")}</span><input class="money-input" type="url" name="aiEndpoint" data-ai-endpoint autocomplete="off" spellcheck="false" maxlength="300" placeholder="https://…/v1" value="${esc(aiProvider().endpoint)}"></label>
      <label class="money-field"><span>${t("模型", "Model", "Modell")}</span><input class="money-input" type="text" name="aiModel" data-ai-model list="moneyAiModels" autocomplete="off" spellcheck="false" maxlength="120" value="${esc(aiProvider().model)}"><datalist id="moneyAiModels" data-ai-models></datalist></label>
      <label class="money-field"><span>${t("API 密钥", "API key", "API-Schlüssel")}</span><input class="money-input" type="password" name="aiKey" data-ai-key autocomplete="off" spellcheck="false" maxlength="256" placeholder="${esc(aiKey() ? t("已保存在本机", "Saved on this device", "Auf diesem Gerät gespeichert") : t("你自己的密钥", "Your own key", "Dein eigener Schlüssel"))}"></label>
      <div class="money-sheet-actions"><button class="secondary-button" type="submit">${t("保存密钥", "Save key", "Schlüssel speichern")}</button><button class="secondary-button" type="button" data-ai-test>${t("测试连接", "Test connection", "Verbindung testen")}</button><button class="secondary-button" type="button" data-ai-forget ${aiKey() ? "" : "disabled"}>${t("忘记密钥", "Forget key", "Schlüssel vergessen")}</button></div></form>
      <p data-ai-status role="status" aria-live="polite"></p><button class="secondary-button" type="button" data-ai-tidy ${aiKey() ? "" : "disabled"}>${t("整理商户名称", "Tidy names", "Namen aufräumen")}</button></div></section>`;
  }
  function bindAiSettings(host) {
    const form = host.querySelector("[data-ai-key-form]");
    const status = host.querySelector("[data-ai-status]");
    const formProvider = () => ({ endpoint: form?.elements.aiEndpoint?.value.trim() || "", model: form?.elements.aiModel?.value.trim() || "" });
    // Picking a provider fills its address and a suggested model; the test button then loads the provider's real model list.
    form?.elements.aiPreset?.addEventListener?.("change", () => {
      const p = core().AI_PROVIDERS.find(x => x.id === form.elements.aiPreset.value);
      if (p) { form.elements.aiEndpoint.value = p.endpoint; form.elements.aiModel.value = p.model; }
      else if (form.elements.aiPreset.value === "custom") { form.elements.aiEndpoint.value = ""; form.elements.aiModel.value = ""; form.elements.aiEndpoint.focus(); }
    });
    form?.addEventListener("submit", e => {
      e.preventDefault(); const key = form.elements.aiKey.value.trim() || aiKey(), { endpoint, model } = formProvider();
      if (!key || /\s/.test(key)) { status.textContent = aiError("key"); return; }
      if (!core().aiEndpointUrl(endpoint)) { status.textContent = aiError("endpoint"); return; }
      if (!model) { status.textContent = aiError("model"); return; }
      try {
        root.localStorage.setItem(AI_KEY, key);
        root.localStorage.setItem(AI_ENDPOINT, endpoint); root.localStorage.setItem(AI_MODEL, model);
        cancelAi(); form.reset(); openSettingsSheet();
      }
      catch { status.textContent = t("无法在本机保存密钥。", "Could not save the key on this device.", "Schlüssel konnte nicht gespeichert werden."); }
    });
    host.querySelector("[data-ai-forget]")?.addEventListener("click", () => {
      try { [AI_KEY, AI_ENDPOINT, AI_MODEL].forEach(name => root.localStorage.removeItem(name)); cancelAi(); form.reset(); openSettingsSheet(); } catch { status.textContent = aiError("network"); }
    });
    host.querySelector("[data-ai-test]")?.addEventListener("click", async e => {
      const key = form.elements.aiKey.value.trim() || aiKey();
      if (!key) { status.textContent = aiError("key"); return; }
      cancelAi();
      const run = aiRun, controller = aiController = new AbortController();
      aiBusy = true; e.target.disabled = true;
      controller.signal.addEventListener("abort", () => { e.target.disabled = false; }, { once: true });
      status.textContent = t("正在连接…", "Connecting…", "Verbindung wird hergestellt…");
      try {
        const models = await core().requestAiModels(key, formProvider(), undefined, controller.signal).catch(() => []);
        const list = host.querySelector("[data-ai-models]");
        if (list && run === aiRun) list.innerHTML = models.map(id => `<option value="${esc(id)}"></option>`).join("");
        if (run === aiRun && models.length && !models.includes(formProvider().model)) { status.textContent = t(`已连接，但这家没有模型“${formProvider().model}”。请在模型栏从 ${models.length} 个可用模型里选一个。`, `Connected, but this provider has no model "${formProvider().model}". Pick one of its ${models.length} models in the model field.`, `Verbunden, aber dieser Anbieter hat kein Modell „${formProvider().model}“. Wähle eines der ${models.length} Modelle im Modellfeld.`); return; }
        await core().requestAiTidy({ items: [], categories: [], namesOnly: true }, key, undefined, controller.signal, formProvider());
        if (run === aiRun) status.textContent = models.length ? t(`连接成功。模型栏可选这家的 ${models.length} 个模型。`, `Connected. The model field now lists ${models.length} models from this provider.`, `Verbunden. Das Modellfeld zeigt jetzt ${models.length} Modelle dieses Anbieters.`) : t("连接成功。", "Connection successful.", "Verbindung erfolgreich.");
      } catch (error) { if (run === aiRun) status.textContent = aiError(error.message); }
      finally { if (run === aiRun) { aiBusy = false; aiController = null; e.target.disabled = false; } }
    });
    host.querySelector("[data-ai-tidy]")?.addEventListener("click", e => suggestAi(true, e.target));
  }
  /** After import and once per session: AI fills short names and categories the rules could not, in one cheap pass; each merchant is asked once ever. */
  async function autoTidy() {
    const key = aiKey();
    if (!key || aiBusy) return;
    const ledger = ledgerState();
    let deviceName = "";
    try { deviceName = JSON.parse(root.localStorage.getItem("life-ledger-device-profile") || "null")?.name || ""; } catch { /* not configured */ }
    const batches = core().aiTidyBatches(ledger, core().aiAutoRows(ledger), { holderNames: [ctx.state().profile?.name || "", deviceName] });
    if (!batches.length) return;
    const run = aiRun, controller = aiController = new AbortController();
    aiBusy = true;
    try {
      const suggestions = [];
      for (const batch of batches) {
        if (run !== aiRun) return;
        suggestions.push(...await core().requestAiTidy(batch, key, undefined, controller.signal, aiProvider()));
      }
      if (run !== aiRun) return;
      const result = core().applyAiTidy(ledgerState(), suggestions, suggestions.map(s => s.id));
      const tried = core().markAiTried(result.ledger, batches.flatMap(b => b.items.map(item => item.key)));
      commit(tried); render();
      const merchants = new Set(result.undo.rows.map(r => core().merchantKey(String(r.before.note).split(" — ")[0]))).size;
      if (result.undo.rows.length) ctx.toast?.(t(`AI 已整理 ${merchants} 个商户`, `AI tidied ${merchants} merchants`, `KI hat ${merchants} Händler aufgeräumt`), { actionLabel: t("撤销", "Undo", "Rückgängig"), onAction: () => { commit(core().undoAiTidy(ledgerState(), result.undo)); render(); } });
    } catch (error) { if (run === aiRun && error?.name !== "AbortError") ctx.toast?.(aiError(error.message)); }
    finally { if (run === aiRun) { aiBusy = false; aiController = null; } }
  }
  async function suggestAi(namesOnly, button) {
    const key = aiKey();
    if (!key) return;
    cancelAi();
    const ledger = ledgerState(), host = ui.sheetHost, run = aiRun;
    const flatten = groups => groups.flatMap(g => g.earlier ? flatten(g.groups) : g.rows);
    const rows = namesOnly ? ledger.transactions : flatten(core().reviewQueue(ledger, selectedAccounts(ledger)));
    let deviceName = "";
    try { deviceName = JSON.parse(root.localStorage.getItem("life-ledger-device-profile") || "null")?.name || ""; } catch { /* not configured */ }
    const batches = core().aiTidyBatches(ledger, rows, { namesOnly, holderNames: [ctx.state().profile?.name || "", deviceName] });
    if (!batches.length) { ctx.toast?.(t("没有可整理的文字。", "No text to tidy.", "Keine Texte zum Aufräumen.")); return; }
    const controller = aiController = new AbortController();
    aiBusy = true; button.disabled = true;
    const label = button.textContent;
    controller.signal.addEventListener("abort", () => { button.disabled = false; button.textContent = label; }, { once: true });
    button.textContent = t("正在生成建议…", "Preparing suggestions…", "Vorschläge werden erstellt…");
    try {
      const suggestions = [];
      suggestions.usage = 0;
      for (const batch of batches) {
        if (run !== aiRun) return;
        const rows = await core().requestAiTidy(batch, key, undefined, controller.signal, aiProvider());
        suggestions.push(...rows); suggestions.usage += rows.usage || 0;
      }
      if (run === aiRun && ui.sheetHost === host && aiKey() === key) {
        if (suggestions.length) openAiPreview(suggestions, namesOnly);
        else ctx.toast?.(t("没有可应用的建议。", "No suggestions to apply.", "Keine Vorschläge zum Anwenden."));
      }
    } catch (error) { if (run === aiRun) ctx.toast?.(aiError(error.message)); }
    finally { if (run === aiRun) { aiBusy = false; aiController = null; button.disabled = false; button.textContent = label; } }
  }
  function openAiPreview(suggestions, namesOnly) {
    ui.sheetHost = "ai";
    const ledger = ledgerState(), root_ = sheetEl();
    // One row per merchant and direction: ticking it applies to every matching transaction.
    const byKey = new Map();
    for (const item of suggestions) {
      const tx = ledger.transactions.find(tx => tx.id === item.id);
      if (!tx) continue;
      const k = `${item.key || item.id}|${tx.amountMinor < 0 ? "e" : "i"}`;
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push(item);
    }
    const groups = [...byKey.values()];
    beginPickers();
    root_.innerHTML = `<div class="money-scrim" data-close-sheet></div><div class="money-sheet money-review-sheet" role="dialog" aria-modal="true" aria-labelledby="moneyAiTitle" tabindex="-1"><header class="money-sheet-head"><h3 id="moneyAiTitle">${t("AI 建议预览", "AI suggestions preview", "KI-Vorschläge prüfen")}</h3><button class="icon-button" type="button" data-close-sheet aria-label="${esc(t("关闭", "Close", "Schließen"))}">×</button></header>
      <p class="money-hint">${t("勾选后应用；原始备注保留。名称会被记住，以后导入同一商户不再询问 AI。", "Apply checked rows; original notes are preserved. Names are remembered, so the same merchant is never sent again.", "Markierte Zeilen anwenden; Originalnotizen bleiben erhalten. Namen werden gemerkt und nicht erneut gesendet.")}${suggestions.usage ? ` ${t("本次用量", "Usage", "Verbrauch")}: ${suggestions.usage.toLocaleString()} tokens.` : ""}</p>
      <ul class="money-review-rows">${groups.map((items, i) => {
        const item = items[0], tx = ledger.transactions.find(tx => tx.id === item.id);
        const kind = tx.amountMinor < 0 ? "expense" : "income";
        if (!ledger.categories.some(c => c.id === item.categoryId && c.kind === kind)) items.forEach(x => { x.categoryId = ""; });
        return `<li class="money-ai-row" data-ai-row="${esc(item.id)}"><label><input type="checkbox" data-ai-selected="${i}" checked><span>${esc(core().rememberedName(ledger, tx) || tx.displayName || core().merchantDisplay(tx.note).name || tx.note)} → <strong>${esc(item.displayName)}</strong>${items.length > 1 ? ` <span class="money-tx-sub">× ${items.length}</span>` : ""}</span></label>${!namesOnly ? categoryPicker({ value: item.categoryId, kind, ledger, token: `ai-${i}`, onPick: id => { items.forEach(x => { x.categoryId = id || ""; }); } }) : ""}</li>`;
      }).join("")}</ul><div class="money-sheet-actions"><button class="secondary-button" type="button" data-close-sheet>${t("取消", "Cancel", "Abbrechen")}</button><button class="primary-button" type="button" data-ai-apply ${suggestions.length ? "" : "disabled"}>${t("应用所选", "Apply selected", "Auswahl anwenden")}</button></div></div>`;
    bindCategoryPickers(root_);
    root_.querySelectorAll("[data-close-sheet]").forEach(b => b.addEventListener("click", closeSheet));
    const applyButton = root_.querySelector("[data-ai-apply]");
    applyButton.addEventListener("click", () => {
      if (applyButton.disabled) return;
      applyButton.disabled = true;
      const ids = [...root_.querySelectorAll("[data-ai-selected]:checked")].flatMap(el => (groups[Number(el.dataset.aiSelected)] || []).map(x => x.id));
      const result = core().applyAiTidy(ledgerState(), suggestions, ids);
      if (!result.undo.rows.length) { applyButton.disabled = false; return; }
      commit(result.ledger); closeSheet(); render();
      ctx.toast?.(t("已应用 AI 建议", "AI suggestions applied", "KI-Vorschläge angewendet"), { actionLabel: t("撤销", "Undo", "Rückgängig"), onAction: () => { commit(core().undoAiTidy(ledgerState(), result.undo)); render(); } });
    });
    root_.onkeydown = e => { if (e.key === "Escape") { if (pickerOpen) closeCategoryPicker(true); else closeSheet(); } };
    root_.querySelector(".money-sheet").focus();
    requestAnimationFrame(() => root_.classList.add("money-open"));
  }
  function selectedAccounts(ledger) {
    if (ui.accountIds === undefined) {
      try {
        const saved = JSON.parse(root.localStorage?.getItem(ACCOUNT_FILTER_KEY) || "null");
        ui.accountIds = Array.isArray(saved) ? saved.filter(id => typeof id === "string") : null;
      } catch { ui.accountIds = null; }
    }
    if (ui.accountIds) {
      ui.accountIds = ui.accountIds.filter(id => core().moneyAccounts(ledger).some(a => a.id === id));
      if (!ui.accountIds.length) ui.accountIds = null;
    }
    return ui.accountIds;
  }

  function accountFilterHtml(ledger) {
    const accounts = core().moneyAccounts(ledger);
    if (accounts.length < 2) return "";
    const selected = selectedAccounts(ledger);
    return `<div class="money-filter-chips" role="group" aria-label="${esc(t("账户", "Accounts", "Konten"))}">
      <button type="button" class="money-chip-toggle" style="--c:var(--desk-accent)" data-money-account="" aria-pressed="${!selected}">${t("全部账户", "All accounts", "Alle Konten")}</button>
      ${accounts.map(a => `<button type="button" class="money-chip-toggle" style="--c:var(--desk-accent)" data-money-account="${esc(a.id)}" aria-pressed="${!!selected?.includes(a.id)}">${esc(a.name)}</button>`).join("")}
    </div>`;
  }

  function categoryReasonText(reason) {
    const keyword = /^matched '(.+)'$/.exec(reason);
    if (keyword) return t(`匹配关键词“${keyword[1]}”`, `matched '${keyword[1]}'`, `Stichwort „${keyword[1]}“`);
    if (reason === "saved category rule") return t("按已保存的分类规则", "saved category rule", "gespeicherte Kategorieregel");
    if (reason.startsWith("fallback:")) return t("未匹配到分类规则", "no matching category rule", "keine passende Kategorieregel");
    if (reason === "issuer: card bill") return t("识别为发卡行账单", "issuer: card bill", "Kartenanbieter: Abrechnung");
    if (reason === "issuer: card statement missing") return t("信用卡还款（该卡账单未导入，按支出计）", "Card repayment (statement not imported; counted as spending)", "Kartenrückzahlung (Abrechnung nicht importiert; als Ausgabe gezählt)");
    if (reason === "matched private income") return t("私人转入：其他收入", "Private receipt: other income", "Private Gutschrift: sonstige Einnahmen");
    if (reason === "issuer: card repayment transfer") return t("信用卡还款：账户间转账", "card repayment: transfer", "Kartenrückzahlung: Umbuchung");
    if (reason === "card payment received: transfer") return t("收到信用卡还款：转账", "card payment received: transfer", "Kartenrückzahlung erhalten: Umbuchung");
    if (reason === "matched account owner: transfer") return t("匹配账户持有人：转账", "matched account owner: transfer", "Kontoinhaber erkannt: Umbuchung");
    if (reason.startsWith("refund of ")) return t(`商户退款：${reason.slice(10)}`, reason, `Erstattung: ${reason.slice(10)}`);
    if (reason.startsWith("refund:")) return t("退款：未匹配到商户", "refund: no matching merchant", "Erstattung: kein passender Händler");
    if (reason === "statement category") return t("账单提供的类别", "statement category", "Kategorie aus dem Kontoauszug");
    if (reason.startsWith("student services:")) return t("学生服务：按150欧元金额界限判断", "student services: amount threshold 150 EUR", "Studierendenwerk: Betragsschwelle 150 EUR");
    if (reason === "matched insurance") return t("匹配保险关键词", "matched insurance", "Versicherung erkannt");
    if (reason === "matched pet insurance") return t("匹配宠物保险关键词", "matched pet insurance", "Tierversicherung erkannt");
    return reason;
  }

  function fxUrl(currency, iso, target = "EUR") {
    return `${FX_API}${core().fxRequestDate(iso)}?base=${currency}&symbols=${target}`;
  }

  let repaired = false, autoTidyQueued = false;
  function ledgerState() {
    const st = ctx.state();
    st.ledger = core().normalize(st.ledger || core().emptyLedger(), { lang: ctx.lang?.() || "en" });
    if (!repaired && root.LifeLedgerBankImport?.refreshImportedRows) {
      repaired = true; // once per session: old imports get today's category and card-repayment rules
      const fix = root.LifeLedgerBankImport.refreshImportedRows(st.ledger);
      if (fix.changed) { st.ledger = fix.ledger; ctx.save(); }
    }
    if (!autoTidyQueued && st.ledger.transactions.length) { autoTidyQueued = true; Promise.resolve().then(autoTidy); }
    return st.ledger;
  }

  function commit(ledger) {
    ctx.state().ledger = ledger;
    ctx.save();
    ctx.changed?.();
  }

  const money = (minor, cur, digits) => {
    const ledger = ctx.state().ledger || ledgerState();
    const c = cur || ledger.settings.defaultCurrency;
    if (digits === 0) {
      return new Intl.NumberFormat(ctx.locale(), { style: "currency", currency: c, maximumFractionDigits: 0 }).format(Math.round(minor / 100));
    }
    return core().formatMoney(minor, c, ctx.locale());
  };

  function catName(ledger, id) {
    if (id === "refunds") return t("退款", "Refunds", "Erstattungen");
    if (!id) return t("未分类", "Uncategorised", "Ohne Kategorie");
    return core().localizedCategoryName(ledger.categories.find(c => c.id === id), ctx.lang?.()) || t("未分类", "Uncategorised", "Ohne Kategorie");
  }

  const GROUP_COLOR = { "grp-food": 1, "grp-home": 2, "grp-health": 3, "grp-leisure": 4, "grp-finance": 5, transport: 6, shopping: 7, travel: 8, education: 4, other: 8 };

  function catColor(ledger, id) {
    const cat = ledger.categories.find(c => c.id === id);
    if (!cat) return "var(--cat-8)";
    if (!cat.isGroup && /^cat-[1-8]$/.test(cat.color || "")) return `var(--${cat.color})`;
    const group = cat.isGroup ? cat : ledger.categories.find(c => c.id === cat.parentId && c.isGroup);
    const slot = GROUP_COLOR[(group || cat).defaultSlug];
    if (slot) return `var(--cat-${slot})`;
    const leaves = ledger.categories.filter(c => !c.isGroup);
    const i = Math.max(0, leaves.findIndex(c => c.id === id));
    return `var(--cat-${(i % 8) + 1})`;
  }

  /** Leaf rows rolled up to their group. A leaf with no group stays itself. */
  function spendRollup(ledger, leafRows, fields = ["amountMinor"]) {
    if (fields.length === 1 && fields[0] === "amountMinor") return core().spendingBreakdown(ledger, leafRows || []).categories;
    const map = new Map();
    for (const row of leafRows || []) {
      const cat = ledger.categories.find(c => c.id === row.categoryId);
      const parent = cat?.parentId ? ledger.categories.find(c => c.id === cat.parentId && c.isGroup) : null;
      const id = parent ? parent.id : row.categoryId;
      if (!map.has(id)) map.set(id, { categoryId: id, ...Object.fromEntries(fields.map(key => [key, 0])) });
      const group = map.get(id);
      for (const key of fields) group[key] = group[key] === null || row[key] === null ? null : group[key] + row[key];
    }
    return [...map.values()].sort((a, b) => b.amountMinor - a.amountMinor);
  }

  /** Filter bar keeps a native select. Groups are optgroup labels; leaves are the options. */
  function categoryFilterOptions(ledger, selected) {
    const opt = (v, label) => `<option value="${esc(v)}" ${v === selected ? "selected" : ""}>${esc(label)}</option>`;
    const block = (label, rows) => rows.length ? `<optgroup label="${esc(label)}">${rows.map(c => opt(c.id, catName(ledger, c.id))).join("")}</optgroup>` : "";
    const leaves = ledger.categories.filter(c => !c.archived && !c.isGroup);
    const used = new Set();
    let html = opt("", t("全部类别", "All categories", "Alle Kategorien"));
    for (const g of ledger.categories.filter(c => c.isGroup && !c.archived)) {
      const kids = leaves.filter(c => c.parentId === g.id);
      kids.forEach(c => used.add(c.id));
      html += block(catName(ledger, g.id), kids);
    }
    html += block(t("其他支出", "Other spending", "Weitere Ausgaben"), leaves.filter(c => c.kind === "expense" && !used.has(c.id)));
    html += block(t("收入", "Income", "Einnahmen"), leaves.filter(c => c.kind === "income"));
    return html;
  }

  function monthLabel(ym) {
    const [y, m] = ym.split("-").map(Number);
    return ctx.monthName(new Date(y, m - 1, 1, 12));
  }

  function dayLabel(iso, withWeekday = true) {
    const d = new Date(`${iso}T12:00:00`);
    const opts = withWeekday ? { day: "numeric", month: "short", weekday: "short" } : { day: "numeric", month: "short" };
    return new Intl.DateTimeFormat(ctx.locale(), opts).format(d);
  }

  function dayHeaderLabel(iso) {
    const today = ctx.iso(new Date());
    const yest = ctx.iso(new Date(Date.now() - 86400000));
    if (iso === today) return t("今天", "Today", "Heute");
    if (iso === yest) return t("昨天", "Yesterday", "Gestern");
    return dayLabel(iso, false);
  }

  function listFilterOpts(ledger) {
    const f = { ...ui.filters, hideTransfers: ledger.settings.hideTransfers };
    if (ui.drill && ui.drill !== "refunds") f.categoryId = ui.drill;
    if (ui.pickedDay) f.date = ui.pickedDay;
    if (ui.listKind) f.txKind = ui.listKind;
    if (ui.drill === "refunds") f.txKind = "refund";
    return f;
  }

  function listFilterChips(ledger) {
    const chips = [];
    const push = (key, label, clear) => chips.push({ key, label, clear });
    if (ui.drill) push("drill", catName(ledger, ui.drill), () => { ui.drill = ""; ui.chartDrill = ""; });
    if (ui.pickedDay) push("day", dayHeaderLabel(ui.pickedDay), () => { ui.pickedDay = ""; });
    if (ui.listKind === "income" || ui.listKind === "receipts") push("kind", t("收入", "Income", "Einnahmen"), () => { ui.listKind = ""; });
    if (ui.listKind === "expense") push("kind", t("支出", "Spending", "Ausgaben"), () => { ui.listKind = ""; });
    if (ui.filters.categoryId && ui.filters.categoryId !== ui.drill) {
      push("fcat", catName(ledger, ui.filters.categoryId), () => { ui.filters.categoryId = ""; });
    }
    if (ui.filters.currency) push("cur", ui.filters.currency, () => { ui.filters.currency = ""; });
    if (ui.filters.source) {
      const src = ui.filters.source === "import" ? t("导入", "Imported", "Importiert") : t("手记", "Manual", "Manuell");
      push("src", src, () => { ui.filters.source = ""; });
    }
    return chips;
  }

  function deltaHtml(cur, prev, goodWhenDown) {
    if (!prev) return `<span class="money-delta">${t("上月无数据", "No data last month", "Kein Vormonat")}</span>`;
    // Amounts, not %: a percent change of a negative net (or from a tiny base) reads as nonsense like "-173%".
    const diff = cur - prev;
    if (Math.abs(diff) < 100) return `<span class="money-delta">${t("与上月持平", "Same as last month", "Wie im Vormonat")}</span>`;
    const up = diff > 0;
    const cls = up === goodWhenDown ? "up" : "down";
    return `<span class="money-delta"><b class="${cls}">${up ? "+" : "−"}${esc(money(Math.abs(diff), null, 0))}</b> ${t("比上月", "vs last month", "ggü. Vormonat")}</span>`;
  }

  /* ---------- merchant icons ----------
     Brands: Simple Icons (CC0, simpleicons.org) glyph on the brand colour. Categories: Lucide (ISC, lucide.dev).
     Bundled so they work offline; add a brand = one entry here + one row in ledger-core MERCHANT_BRANDS. */
  const BRAND_ICONS = {"openai":["#000000","#fff","M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"],"claude":["#D97757","#fff","m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z"],"cursor":["#000000","#fff","M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23"],"google":["#4285F4","#fff","M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"],"lidl":["#0050AA","#fff","M0 0v24h24V0zm.209.209h23.582v23.582H.209zm11.789.625C5.83.834.83 5.834.83 12.002c0 6.168 5 11.168 11.168 11.168 6.167 0 11.167-5 11.168-11.166C23.165 5.837 18.166.837 12 .834zm.002.709c5.777 0 10.46 4.682 10.46 10.459v.004c-.004 5.773-4.686 10.452-10.46 10.453-5.777 0-10.46-4.68-10.46-10.457C1.54 6.225 6.222 1.543 12 1.543zM9.229 7.85c-.645 0-1.166.521-1.166 1.166v.004c0 1.044 1.261 1.567 1.999.829.738-.738.215-2-.829-1.999zM2.73 10.059v.71h.551v2.465h-.55v.713h4.644v-.65l.537-.54 1.486 1.491-.55.547.357.36 2.973-2.977v-.713l-.826.83-1.848-1.848-2.129 2.133v-.576l-1.904 1.06V10.77h.549v-.711zm8.905 0v.71h.549v2.465h-.555v.713h3.129c2.325 0 2.355-3.888.008-3.888zm4.963 0v.71h.55v2.465h-.55v.713h4.648v-1.943l-1.906 1.06V10.77h.55v-.711zm-2.43 1.21h.133c.687 0 .685 1.461.023 1.461h-.156v-1.46z"],"netto":["#FFE500","#1d1d1f","M1.878 6.859a.708.708 0 0 0-.434.157.638.638 0 0 0-.228.397L.01 13.625a.633.633 0 0 0 .12.506.62.62 0 0 0 .47.217h20.24v.012c.18 0 .373-.012.553-.036a2.735 2.735 0 0 0 1.084-.35 2.66 2.66 0 0 0 .843-.794c.144-.217.265-.446.361-.686.096-.23.168-.47.217-.723.048-.24.084-.481.096-.734.012-.241 0-.494-.012-.747a2.32 2.32 0 0 0-.145-.602 1.554 1.554 0 0 0-.313-.505 2.07 2.07 0 0 0-.47-.374 2.123 2.123 0 0 0-.565-.216 5.148 5.148 0 0 0-.458-.085 6.125 6.125 0 0 0-.47-.024h-.192a4.234 4.234 0 0 0-.41.049c-.131.024-.264.048-.384.084a1.997 1.997 0 0 0-.374.143c-.12.06-.228.12-.337.194a3.082 3.082 0 0 0-.313.24c-.06.06-.132.12-.18.192l.024-.107a.633.633 0 0 0-.12-.507.62.62 0 0 0-.47-.216h-.602l.096-.53a.633.633 0 0 0-.12-.505.62.62 0 0 0-.47-.217h-.963a.708.708 0 0 0-.433.157.638.638 0 0 0-.23.397l-.133.699h-1.08l.095-.53a.633.633 0 0 0-.12-.506.62.62 0 0 0-.47-.217h-.963a.707.707 0 0 0-.433.157.639.639 0 0 0-.23.397l-.132.699h-.313a.707.707 0 0 0-.433.156.638.638 0 0 0-.229.397l-.036.205a1.803 1.803 0 0 0-.518-.481 2.168 2.168 0 0 0-.674-.253 3.455 3.455 0 0 0-.807-.085c-.096 0-.18 0-.277.011a3.202 3.202 0 0 0-.819.146 2.114 2.114 0 0 0-.385.143c-.12.06-.24.12-.348.194a2.98 2.98 0 0 0-.326.252 8.369 8.368 0 0 0-.29.3 3.58 3.58 0 0 0-.24.35c-.024.037-.036.073-.06.109 0 0 0 .012-.012 0-.012 0 0-.012 0-.012l.47-2.409a.633.633 0 0 0-.12-.505.62.62 0 0 0-.47-.216H5.658a.707.707 0 0 0-.433.157.638.638 0 0 0-.23.396l-.408 2.13-.494-2.141a.502.502 0 0 0-.096-.217.633.633 0 0 0-.145-.168.707.707 0 0 0-.433-.157zm-.012.458h1.469c.108 0 .217.084.24.192l.952 4.118c0 .011.024.011.024 0l.806-4.119a.243.243 0 0 1 .23-.192h1.07c.12 0 .18.084.17.192l-1.193 6.128a.243.243 0 0 1-.228.194H3.9a.257.257 0 0 1-.241-.194l-.94-4.056c0-.013-.022-.013-.022 0l-.795 4.056a.243.243 0 0 1-.23.194H.603c-.11 0-.18-.085-.158-.194L1.637 7.51a.243.243 0 0 1 .229-.192zm14.846.42h.963c.108 0 .18.085.157.194l-.205 1.035c0 .012 0 .012.012.012h1.132c.108 0 .18.084.156.193l-.132.674a.243.243 0 0 1-.23.192h-1.131c-.012 0-.012 0-.012.012l-.41 2.144c-.06.324.085.552.314.59.325.06.674.01.95 0 .013 0 .013.011.013.011l-.144.746c-.012.06-.036.109-.097.133-.132.072-.445.192-1.06.192-1.3 0-1.469-.95-1.3-1.842l.385-1.986c0-.013 0-.012-.012-.012h-1.963v.047c-.012 0-.012 0-.012.013l-.409 2.143c-.06.325.084.554.313.59.325.06.674.012.951 0 .012 0 .012.012.012.012l-.144.746c-.012.06-.036.11-.097.133-.132.072-.445.192-1.06.192-1.3 0-1.456-.95-1.3-1.842l.386-1.987c0-.012 0-.01-.012-.01h-.674c-.109 0-.18-.086-.157-.194l.132-.674a.243.243 0 0 1 .23-.193h.673c.012 0 .012 0 .012-.011l.205-1.048a.243.243 0 0 1 .23-.193h.962c.11 0 .18.085.157.194l-.205 1.035c0 .011 0 .011.012.011h1.964c.012 0 .012 0 .012-.012l.204-1.047a.243.243 0 0 1 .229-.193zm4.919 1.21c.25.003.508.037.752.09.674.157 1.095.614 1.155 1.3.073.917-.072 1.819-.577 2.602-.374.566-.94.879-1.602.95-.373.037-.758.049-1.132-.023-.915-.17-1.348-.734-1.348-1.818.024-.494.12-1.095.36-1.65.41-.938 1.157-1.396 2.144-1.444a2.91 2.91 0 0 1 .248-.007zm-12.086.008c.241-.004.49.016.725.07.818.145 1.252.77 1.155 1.674-.12.95-.77 1.276-1.54 1.312-.494.024-1.626.012-1.783.012 0 0-.011 0-.011.012-.025.47.096.855 1.035.867.855.013 1.24-.083 1.722-.216.012-.013.024 0 .024.011l-.169.844c-.012.071-.06.12-.132.143a5.77 5.77 0 0 1-2.12.23c-1.312-.084-1.745-.831-1.733-1.673a4.65 4.65 0 0 1 .36-1.758c.423-.987 1.205-1.457 2.228-1.517a3.14 3.14 0 0 1 .24-.01zM9.36 9.998a1.036 1.036 0 0 0-.884.472c-.157.24-.205.433-.23.554 0 0 .001.012.013.012h1.348c.314.012.47-.097.506-.373.048-.325-.12-.553-.397-.625a1.513 1.513 0 0 0-.356-.04zm12.043.05c-.372.007-.706.185-.85.628-.145.42-.23.879-.265 1.336-.05.506.24.759.794.747.35.012.638-.157.807-.53.217-.482.289-1 .289-1.517 0-.337-.145-.542-.397-.614a1.416 1.416 0 0 0-.378-.05zm-13.361 5.47c-.096 0-.144.072-.18.156l-.241.747-.253-.76c-.024-.071-.084-.131-.168-.131-.097 0-.157.06-.17.156l-.276 1.168a.334.334 0 0 0-.012.108c0 .097.084.169.18.169.12 0 .17-.096.193-.193l.145-.662.204.71c.024.073.073.157.157.157a.166.166 0 0 0 .157-.12c0-.012.012-.025.012-.037l.216-.71.157.662c.024.109.06.193.192.193a.208.208 0 0 0 .157-.193c0-.036-.012-.072-.024-.108l-.277-1.156c-.024-.084-.084-.156-.169-.156zm8.85.012a.19.19 0 0 0-.192.192c0 .109.084.18.193.18.096 0 .18-.083.18-.18 0-.108-.084-.192-.18-.192zm-1.517.012c-.133 0-.205.072-.205.204V16.9c0 .133.072.205.205.205h.35c.24 0 .433-.048.614-.23a.757.757 0 0 0 .24-.553.79.79 0 0 0-.47-.722c-.132-.06-.229-.06-.385-.06zm-4.443.012c-.096 0-.157.084-.157.168v1.24c0 .097.06.169.157.169.096 0 .156-.084.156-.17v-.3l.374.398c.048.048.084.084.144.084.096-.024.17-.096.17-.18 0-.06-.049-.11-.086-.145l-.325-.313.301-.217c.06-.036.11-.084.11-.156a.16.16 0 0 0-.158-.157c-.06 0-.096.036-.144.072l-.386.3v-.625c0-.096-.048-.168-.156-.168zm12.245.06c-.096 0-.156.072-.156.168v.204c-.096 0-.18.036-.18.145 0 .108.084.144.18.144v.674c0 .097.06.169.156.169.097 0 .157-.084.157-.17v-.673h.06c.084 0 .157-.06.157-.144 0-.097-.073-.145-.157-.145h-.06v-.205c0-.096-.06-.168-.157-.168zm-7.426.265c.256.008.467.163.467.445 0 .193-.12.373-.3.434a.667.667 0 0 1-.218.024h-.157v-.903zm1.888.072c-.205 0-.41.108-.41.337 0 .12.073.229.17.277.083.048.18.06.276.096.048.012.097.024.097.085 0 .048-.06.096-.11.096-.18 0-.192-.133-.336-.157-.084-.012-.17.049-.17.133 0 .204.302.3.47.3.24 0 .447-.132.447-.384.036-.23-.145-.301-.301-.338l-.157-.036c-.036-.012-.096-.024-.096-.072 0-.048.036-.084.084-.084.156-.012.18.084.313.084a.128.128 0 0 0 .108-.108c.012-.157-.253-.23-.385-.23zm1.144 0a.586.586 0 0 0-.578.578c0 .325.265.59.59.59.132.012.457-.096.457-.277a.16.16 0 0 0-.156-.157c-.108 0-.145.12-.301.12a.267.267 0 0 1-.265-.264c0-.156.12-.265.277-.265.144 0 .18.108.277.108a.16.16 0 0 0 .156-.156c0-.18-.313-.277-.457-.277zm-8.694.012a.143.143 0 0 0-.144.12.206.206 0 0 0-.013.085v.77c0 .097.06.169.157.169.096 0 .157-.085.157-.17v-.516c0-.05 0-.145.072-.145.06 0 .096.06.168.06.097.012.193-.072.193-.18 0-.11-.096-.193-.205-.193a.358.358 0 0 0-.24.096.156.156 0 0 0-.145-.096zm2.312 0a.586.586 0 0 0-.578.578c0 .313.265.59.59.59.06 0 .108-.012.168-.024.11-.024.277-.12.277-.253-.012-.084-.048-.12-.144-.12h-.024c-.012 0-.012 0-.024.012-.024.012-.036.024-.06.036a.195.195 0 0 1-.085.048c-.024.012-.06.012-.108.012H12.4a.34.34 0 0 1-.193-.084l-.012-.012.566-.253c.072-.036.12-.072.12-.145 0-.24-.277-.385-.48-.385zm1.107 0c-.313 0-.505.253-.505.542v.433c0 .097.06.169.156.169.097 0 .157-.085.157-.17v-.468c0-.11.072-.205.192-.205.073 0 .145.048.17.108a.404.404 0 0 1 .023.169v.396c0 .097.06.169.157.169.12.012.168-.072.168-.157v-.421a.534.534 0 0 0-.518-.566zm6.406 0a.591.591 0 0 0-.59.59c0 .325.277.566.59.566a.56.56 0 0 0 .578-.566.589.589 0 0 0-.578-.59zm2.336 0c-.313 0-.505.253-.505.542v.433c0 .097.06.169.156.169s.157-.085.157-.17v-.468c0-.11.072-.205.192-.205a.19.19 0 0 1 .169.108c.024.049.024.109.024.169v.396c0 .097.06.169.156.169.109.012.169-.072.169-.157v-.421a.534.534 0 0 0-.157-.41.522.522 0 0 0-.36-.156zm-13.136.012c-.325 0-.542.265-.542.578 0 .313.229.59.542.59.12 0 .23-.048.325-.132.024.072.072.12.156.12.11-.012.17-.084.17-.18v-.807c0-.097-.06-.17-.17-.17-.084 0-.132.037-.156.12a.454.454 0 0 0-.325-.12zm11.655 0c-.096 0-.156.084-.156.169v.42c0 .158.036.29.144.41a.522.522 0 0 0 .36.157c.314 0 .507-.253.507-.554v-.433c0-.097-.06-.17-.156-.17-.097 0-.157.085-.157.17v.456c0 .109-.072.205-.193.205a.189.189 0 0 1-.168-.11c-.024-.048-.024-.108-.024-.156v-.397c0-.096-.06-.168-.157-.168zm-3.876.012c-.097 0-.157.084-.157.169v.794c0 .097.06.169.157.169.096 0 .156-.084.156-.17v-.793c0-.097-.06-.17-.156-.17zm-4.468.24c.084 0 .144.037.18.097l.012.012-.517.217v-.024c0-.156.144-.301.325-.301zm-3.25.037a.287.287 0 0 1 .264.277c0 .145-.12.265-.265.265-.156 0-.265-.12-.265-.277 0-.144.12-.265.265-.265zm10.756.024c.143.005.248.13.248.265 0 .145-.12.265-.265.265-.144 0-.276-.108-.276-.253a.27.27 0 0 1 .264-.277h.03zm-5.496.036c-.096 0-.168.06-.168.157 0 .096.072.156.168.156h.313c.085 0 .17-.06.17-.156s-.073-.157-.17-.157z"],"kaufland":["#E10915","#fff","M0 24h24V0H0zm23.008-.989H.989V.989h22.022zM3.773 3.776h7.651v7.65H3.773zm8.801 0v7.652l7.653-7.652zm-8.801 8.8h7.651v7.651H3.773zm8.801-.004v7.652h7.653z"],"edeka":["#1B66B3","#fff","M10.901 18.997h2.688v.699h-1.857v.297h1.857v.699h-1.857v.295h1.857v.698h-2.688zm-6.476 0h2.686v.699H5.253v.297h1.858v.699H5.253v.295h1.858v.698H4.425ZM17.996 19l-.92 2.685h.827l.182-.552h1.066l.172.552h.834L19.233 19Zm.617.593.319.91h-.635ZM14.076 19h.827v1.024L15.839 19h1.089l-1.055 1.144 1.144 1.541h-1.053l-.673-.914-.387.402v.512h-.828zm-6.459 0v2.685h1.59a1.344 1.344 0 0 0 0-2.685zm.827.71h.652a.6335.6335 0 1 1 0 1.267h-.65ZM4.432 2.318h15.136V6.32H9.104v1.563h10.463v4.004H9.104v1.56h10.463v4.004H4.432ZM2.116 0v24h19.768V0Zm.176.177h19.413v23.647H2.291Zm2.1364 18.8206h2.6852v.6988H5.2564v.2967h1.8572v.6989H5.2564v.2943h1.8572v.6988H4.4284Zm6.4758 0h2.6876v.6988h-1.857v.2967h1.857v.6989h-1.857v.2943h1.857v.6988h-2.6876zM17.998 19l-.9199 2.6855h.8281l.1817-.5527h1.0644l.172.5527h.8359l-.9239-2.6855zm.6172.5937.3184.9082h-.6348ZM14.078 19h.828v1.0243L15.8417 19h1.0889l-1.0554 1.144 1.144 1.5412H15.966l-.6725-.9142-.3877.402v.5122h-.828zM7.621 19v2.6855H9.209c.7395-.0023 1.3384-.6081 1.336-1.3476-.0025-.7347-.599-1.3355-1.336-1.3379Zm.8262.711h.6504c.3494 0 .6347.2814.6347.6308 0 .3494-.2853.6348-.6347.6348h-.6504ZM4.4345 2.317h15.1347v4.004H9.106v1.5627h10.463v4.0039H9.1062v1.5604h10.463v4.0039H4.4346Z"],"rewe":["#CC071E","#fff","M16.597 12.45h.025l.579-3.166c.066-.36.214-.488.63-.488h.58c.307 0 .481.118.481.395 0 .064-.009.135-.026.216l-1.278 5.285c-.078.357-.195.512-.635.512h-.696c-.396 0-.51-.138-.598-.495l-.799-3.449h-.015l-.807 3.455c-.081.363-.195.49-.588.49h-.697c-.449 0-.56-.145-.642-.497l-1.269-5.3c-.016-.082-.036-.153-.036-.216 0-.278.18-.396.49-.396h.69c.417 0 .57.126.635.488l.575 3.167h.015l.738-3.167c.085-.362.233-.488.63-.488h.653c.391 0 .543.126.63.488l.735 3.167zM.498 15.205c-.349 0-.498-.144-.498-.496V9.3c0-.355.15-.503.498-.503h1.835c1.984 0 2.736.747 2.736 2.02 0 .776-.42 1.425-1.35 1.75l1.467 2.025c.089.124.125.22.125.306 0 .205-.24.307-.508.307H3.72c-.32 0-.444-.126-.669-.49l-1.206-1.931h-.019v1.926c0 .353-.15.495-.51.495H.498zm19.479 0c-.35 0-.485-.127-.485-.478V9.285c0-.362.136-.49.485-.49h3.251c.356 0 .486.127.486.489v.462c0 .347-.13.478-.486.478h-1.867v1.061h1.583c.358 0 .484.13.484.49v.426c0 .348-.126.477-.485.477H21.36v1.095h2.143c.363 0 .497.133.497.49v.463c0 .351-.134.478-.497.478h-3.526zm-13.411 0c-.351 0-.498-.144-.498-.496V9.3c0-.355.147-.503.498-.503h3.211c.354 0 .504.149.504.503v.429c0 .347-.15.496-.504.496H7.928v1.06H9.49c.36 0 .511.146.511.507v.388c0 .35-.15.499-.51.499H7.927v1.094h2.131c.356 0 .51.146.51.512v.423c0 .352-.154.495-.51.495H6.566zM2.351 11.68c.557 0 .793-.234.793-.743s-.236-.745-.793-.745h-.526v1.488h.526Z"],"aldinord":["#00005F","#fff","M13.812 2.057 6.086 13.73c-.349.523-.581.89-.592 1.461-.01.541.128 1.027.395 1.495h1.46a2.11 2.11 0 0 1-.546-1.531c.007-.125.03-.28.067-.405h9.833a1.933 1.933 0 0 0-.297-.583H7.145a11.3 11.3 0 0 1 .379-.604l.507-.76h7.47l-.408-.614H8.44l6.702-10.132zm-3.502 0L3.092 12.963c-.549.823-.806 1.304-.806 2.068 0 .871.232 1.255.409 1.655h1.153a4.007 4.007 0 0 1-.096-.232 3.327 3.327 0 0 1-.233-1.23c.02-.811.302-1.356.772-2.058l7.381-11.109zm6.34 14.629c.338-.352.58-.927.547-1.532-.028-.517-.343-1.026-.72-1.591l-4.234-6.35.648-.974 4.993 7.491c.348.523.58.89.592 1.461a2.833 2.833 0 0 1-.395 1.495h-1.43zm3.508 0c.041-.09.062-.144.094-.23.123-.324.27-.768.26-1.231-.02-.812-.302-1.357-.773-2.059l-5.745-8.58.665-.996 6.25 9.373c.548.824.805 1.303.805 2.068 0 .871-.232 1.255-.409 1.655zm-17.53.457v4.8h18.743v-4.8zm3.588.571h1.672l1.873 3.658H8.104l-.176-.385H6.177L6 21.372H4.343zm3.761 0h1.67v2.601h1.435v1.057H9.977zm3.422 0h2.43c1.002 0 1.814.82 1.814 1.83a1.822 1.822 0 0 1-1.815 1.828h-2.43zm4.614 0h1.644v3.658h-1.644zm-2.974 1.034v1.59h.352c.41 0 .743-.356.743-.795 0-.44-.332-.795-.743-.795zm-7.996.465-.374.811h.767zm.84-6.189h7.767l.614.922H7.276c.088-.145.607-.922.607-.922m4.035-10.967L4.488 13.24c-.465.695-.731 1.214-.75 1.99-.01.452.128 1.013.337 1.457h1.576a2.942 2.942 0 0 1-.376-1.497c.012-.615.266-1.01.614-1.531l7.678-11.6zm6.431 14.629a2.94 2.94 0 0 0 .376-1.497c-.012-.615-.266-1.01-.613-1.532l-5.079-7.625.827-1.247 5.652 8.454c.465.695.732 1.214.75 1.99.011.452-.128 1.013-.338 1.457H18.35zM23.429 0H.57v24h22.86zm-.915 23.086H1.486V.914h21.028z"],"dm":["#002878","#fff","M12.142 15.057c-.556-.281-1.02-.54-1.32-.755 2.364.36 5.9.71 11.603-.18 0 0 .415.638.648 1.624-.046.034-.087.064-.14.1-.718.472-1.948 1.035-3.738 1.035-.755 0-1.554-.1-2.373-.301-.307-.077-.6-.154-.885-.237a39.766 39.766 0 0 1-2.608-.868c-.394-.142-.79-.281-1.187-.417zm-5.67 1.192a11.45 11.45 0 0 0-1.414.28c-1.927.497-3.377 1.107-3.392 1.113l-.402.17L.9 16.757l-.9.309s1.134 1.313 1.333 1.746l.28.745s3.6-1.926 8.836-1.635c1.188.066 2.231.4 2.231.4s-2.133-1.352-2.561-1.483c-1.2-.285-2.42-.482-3.649-.589zm17.487-.735s-.264.3-.8.653c-1.056.695-3.172 1.588-6.438.789-.3-.075-.6-.155-.897-.24-2.978-.85-4.748-1.949-8.743-2.425-2.707.064-5.276.324-6.726.821 0 0 .41.409.531.578.06.127.203.392.336.775.147.42.284.822.284.822s1.465-.622 3.448-1.133c.93-.243 1.928-.403 2.841-.351 3.047.185 5.507 1.717 8.233 2.962 1.891.513 6.506.903 7.807.333 0 0 .264-1.214.124-3.584zM8.11 8.784c.25 0 .443.04.615.078l-.061.315c-.234 1.218-1.415 3.17-2.115 3.17-.264 0-.39-.216-.39-.703 0-1.18.724-2.86 1.951-2.86zm3.294-4.33c-1.094-.038-2.031.029-2.946.116l-.253 1.196c.384.026.819.077 1.11.129v.012L9.021 7.38a3.696 3.696 0 0 0-.565-.05c-2.892 0-4.183 2.21-4.183 4.623 0 1.372.525 2.026 1.568 2.026 1.02 0 1.824-.885 2.39-1.807h.028c-.251.68-.407 1.193-.486 1.652H9.57l1.833-9.37zm9.738 4.968c.238-1.193-.023-2.091-1.304-2.091-1.16 0-1.895.782-2.502 1.846l-.014-.012c.066-.257.106-.421.106-.577 0-.86-.506-1.257-1.285-1.257-1.161 0-1.796.759-2.39 1.747l-.027-.001c.225-.565.398-1.142.502-1.641a18.892 18.892 0 0 0-2.839.115l-.251 1.195c.384.026.819.078 1.11.129v.037l-.965 4.913 1.783.002.343-1.75c.293-1.513 1.36-3.053 1.969-3.053.303 0 .394.243.262.884l-.667 3.917h1.785l.285-1.711c.25-1.529 1.349-3.09 1.957-3.09.301 0 .396.243.263.884l-.649 3.917h1.788z"],"rossmann":["#C3002D","#fff","M12 0C5.391 0 0 5.391 0 12s5.391 12 12 12 12-5.391 12-12S18.609 0 12 0m0 2.088a9.93 9.93 0 0 1 7.477 3.39H16l.348-.607c.347-.783-.958-1.392-1.393-.61l-.607 1.218H4.52C6.435 3.392 9.131 2.088 12 2.088m8.434 4.695A10.07 10.07 0 0 1 21.912 12c0 4.087-2.522 7.653-6.174 9.13l-3.912-3.911q-.13-.131 0-.262l1.39-2.783c.088-.087.174-.174.26-.174h2.436c.087 0 .088.087.088.174l-.697 1.478s0 .174.088.174l.869.61c.087.087.175-.001.261-.088l.956-2.26c.087-.087.174-.174.261-.174h.87s.087 0 .087.174L18 15.652s-.001.174.086.174l.957.61c.087.087.173-.001.26-.088 0-.087 1.045-2.26 1.045-2.434.26-.609.172-1.652-1.045-1.652h-1.39a.19.19 0 0 1-.175-.174v-4.61q0-.26.262-.26zm-16.782.088s9.13.434 9.217.434.26 0 .26.174c.087.173.87 2.174.957 2.261s.087.348-.348.348H4.87a1.15 1.15 0 0 0-1.13 1.13v3.305c0 .261.086.522.173.696.261.26.696.433.783.433.087.087.174.001.174-.086v-4.261c0-.087.087-.174.174-.174H6s.173 0 .086.088c-.348.435-.434.87-.434 1.652 0 1.217.87 1.999 1.217 2.26 0 0 .087.087 0 .174S6 17.044 6 17.13q-.13.131 0 .262l4.348 4.26c-4.696-.87-8.174-4.87-8.174-9.653 0-1.913.522-3.65 1.478-5.129M9.912 14h.957s.173 0 .086.174-1.39 2.696-1.39 2.783v.174l4.52 4.435c-.52.174-1.042.173-1.564.26l-4.435-4.433c-.087-.087 0-.175 0-.262s1.48-2.87 1.566-2.957c0-.087.086-.174.26-.174"],"amazon":["#FF9900","#1d1d1f","M.045 18.02c.072-.116.187-.124.348-.022 3.636 2.11 7.594 3.166 11.87 3.166 2.852 0 5.668-.533 8.447-1.595l.315-.14c.138-.06.234-.1.293-.13.226-.088.39-.046.525.13.12.174.09.336-.12.48-.256.19-.6.41-1.006.654-1.244.743-2.64 1.316-4.185 1.726a17.617 17.617 0 01-10.951-.577 17.88 17.88 0 01-5.43-3.35c-.1-.074-.151-.15-.151-.22 0-.047.021-.09.051-.13zm6.565-6.218c0-1.005.247-1.863.743-2.577.495-.71 1.17-1.25 2.04-1.615.796-.335 1.756-.575 2.912-.72.39-.046 1.033-.103 1.92-.174v-.37c0-.93-.105-1.558-.3-1.875-.302-.43-.78-.65-1.44-.65h-.182c-.48.046-.896.196-1.246.46-.35.27-.575.63-.675 1.096-.06.3-.206.465-.435.51l-2.52-.315c-.248-.06-.372-.18-.372-.39 0-.046.007-.09.022-.15.247-1.29.855-2.25 1.82-2.88.976-.616 2.1-.975 3.39-1.05h.54c1.65 0 2.957.434 3.888 1.29.135.15.27.3.405.48.12.165.224.314.283.45.075.134.15.33.195.57.06.254.105.42.135.51.03.104.062.3.076.615.01.313.02.493.02.553v5.28c0 .376.06.72.165 1.036.105.313.21.54.315.674l.51.674c.09.136.136.256.136.36 0 .12-.06.226-.18.314-1.2 1.05-1.86 1.62-1.963 1.71-.165.135-.375.15-.63.045a6.062 6.062 0 01-.526-.496l-.31-.347a9.391 9.391 0 01-.317-.42l-.3-.435c-.81.886-1.603 1.44-2.4 1.665-.494.15-1.093.227-1.83.227-1.11 0-2.04-.343-2.76-1.034-.72-.69-1.08-1.665-1.08-2.94l-.05-.076zm3.753-.438c0 .566.14 1.02.425 1.364.285.34.675.512 1.155.512.045 0 .106-.007.195-.02.09-.016.134-.023.166-.023.614-.16 1.08-.553 1.424-1.178.165-.28.285-.58.36-.91.09-.32.12-.59.135-.8.015-.195.015-.54.015-1.005v-.54c-.84 0-1.484.06-1.92.18-1.275.36-1.92 1.17-1.92 2.43l-.035-.02zm9.162 7.027c.03-.06.075-.11.132-.17.362-.243.714-.41 1.05-.5a8.094 8.094 0 011.612-.24c.14-.012.28 0 .41.03.65.06 1.05.168 1.172.33.063.09.099.228.099.39v.15c0 .51-.149 1.11-.424 1.8-.278.69-.664 1.248-1.156 1.68-.073.06-.14.09-.197.09-.03 0-.06 0-.09-.012-.09-.044-.107-.12-.064-.24.54-1.26.806-2.143.806-2.64 0-.15-.03-.27-.087-.344-.145-.166-.55-.257-1.224-.257-.243 0-.533.016-.87.046-.363.045-.7.09-1 .135-.09 0-.148-.014-.18-.044-.03-.03-.036-.047-.02-.077 0-.017.006-.03.02-.063v-.06z"],"spotify":["#1ED760","#1d1d1f","M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"],"netflix":["#E50914","#fff","m5.398 0 8.348 23.602c2.346.059 4.856.398 4.856.398L10.113 0H5.398zm8.489 0v9.172l4.715 13.33V0h-4.715zM5.398 1.5V24c1.873-.225 2.81-.312 4.715-.398V14.83L5.398 1.5z"],"apple":["#000000","#fff","M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"],"deutschebahn":["#F01414","#fff","M21.6 3.6H2.4C1.08 3.6 0 4.68 0 6v12c0 1.32 1.08 2.4 2.4 2.4h19.2c1.32 0 2.4-1.08 2.4-2.424V6c0-1.32-1.08-2.4-2.4-2.4zm.648 14.376c.024.36-.264.672-.648.696H2.4c-.36 0-.648-.312-.648-.672V6a.667.667 0 0 1 .624-.696H21.6c.36 0 .648.312.648.672v12zM7.344 6.504H3.312v10.992h4.032c3.336-.024 4.416-2.376 4.416-5.544 0-3.672-1.56-5.448-4.416-5.448zm-.456 9.216h-.936V8.232h.528c2.376 0 2.616 1.728 2.616 3.936 0 2.424-.816 3.552-2.208 3.552zm11.832-3.984c1.128-.336 1.896-1.368 1.92-2.568 0-.24-.048-2.688-3.144-2.688h-4.584v10.992H16.8c1.032 0 4.248 0 4.248-3.096 0-.744-.336-2.208-2.328-2.64zm-2.352-3.528c1.176 0 1.656.408 1.656 1.32 0 .72-.528 1.32-1.44 1.32h-1.032v-2.64h.816zm.24 7.512h-1.08v-2.832h1.152c1.368 0 1.704.792 1.704 1.416 0 1.416-1.344 1.416-1.776 1.416z"],"paypal":["#002991","#fff","M15.607 4.653H8.941L6.645 19.251H1.82L4.862 0h7.995c3.754 0 6.375 2.294 6.473 5.513-.648-.478-2.105-.86-3.722-.86m6.57 5.546c0 3.41-3.01 6.853-6.958 6.853h-2.493L11.595 24H6.74l1.845-11.538h3.592c4.208 0 7.346-3.634 7.153-6.949a5.24 5.24 0 0 1 2.848 4.686M9.653 5.546h6.408c.907 0 1.942.222 2.363.541-.195 2.741-2.655 5.483-6.441 5.483H8.714Z"]};
  const CAT_ICONS = {"shopping-basket":"<path d=\"m15 11-1 9\"/><path d=\"m19 11-4-7\"/><path d=\"M2 11h20\"/><path d=\"m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4\"/><path d=\"M4.5 15.5h15\"/><path d=\"m5 11 4-7\"/><path d=\"m9 11 1 9\"/>","utensils":"<path d=\"M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2\"/><path d=\"M7 2v20\"/><path d=\"M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7\"/>","car":"<path d=\"M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2\"/><circle cx=\"7\" cy=\"17\" r=\"2\"/><path d=\"M9 17h6\"/><circle cx=\"17\" cy=\"17\" r=\"2\"/>","house":"<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"/><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>","heart-pulse":"<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\"/><path d=\"M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27\"/>","shield":"<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/>","smartphone":"<rect x=\"6\" y=\"2\" width=\"12\" height=\"20\" rx=\"2\" ry=\"2\"/><path d=\"M12 18h.01\"/>","repeat":"<path d=\"m17 2 4 4-4 4\"/><path d=\"M3 11v-1a4 4 0 0 1 4-4h14\"/><path d=\"m7 22-4-4 4-4\"/><path d=\"M21 13v1a4 4 0 0 1-4 4H3\"/>","plane":"<path d=\"M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2\"/>","graduation-cap":"<path d=\"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z\"/><path d=\"M22 10v6\"/><path d=\"M6 12.5V16a6 3 0 0 0 12 0v-3.5\"/>","landmark":"<path d=\"M10 18v-7\"/><path d=\"M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z\"/><path d=\"M14 18v-7\"/><path d=\"M18 18v-7\"/><path d=\"M3 22h18\"/><path d=\"M6 18v-7\"/>","credit-card":"<rect width=\"20\" height=\"14\" x=\"2\" y=\"5\" rx=\"2\"/><line x1=\"2\" x2=\"22\" y1=\"10\" y2=\"10\"/><path d=\"M6 14h2\"/>","shopping-bag":"<path d=\"M16 10a4 4 0 0 1-8 0\"/><path d=\"M3.103 6.034h17.794\"/><path d=\"M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z\"/>","ticket":"<path d=\"M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z\"/><path d=\"M13 5v2\"/><path d=\"M13 17v2\"/><path d=\"M13 11v2\"/>","ellipsis":"<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>","briefcase":"<path d=\"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\"/><rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\"/>","sparkles":"<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/><path d=\"M20 2v4\"/><path d=\"M22 4h-4\"/><circle cx=\"4\" cy=\"20\" r=\"2\"/>","plus":"<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>","wallet":"<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\"/><path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\"/>"};
  const CAT_ICON_BY_SLUG = { groceries: "shopping-basket", dining: "utensils", transport: "car", housing: "house", health: "heart-pulse",
    "health-insurance": "shield", insurance: "shield", telecom: "smartphone", subscriptions: "repeat", travel: "plane",
    education: "graduation-cap", fees: "landmark", "credit-card": "credit-card", shopping: "shopping-bag", entertainment: "ticket",
    other: "ellipsis", salary: "briefcase", "side-income": "sparkles", "other-income": "plus" };
  const CAT_ICON_BY_ICON = { shopping: "shopping-bag", coffee: "utensils", car: "car", home: "house", heart: "heart-pulse",
    music: "ticket", sparkles: "sparkles", wallet: "wallet", more: "ellipsis", plus: "plus" };
  function merchantIcon(ledger, brand, categoryId, choice = "", name = "") {
    if (choice === "initials") return `<span class="money-ico" aria-hidden="true">${esc(name.split(/\s+/u).filter(Boolean).slice(0, 2).map(w => [...w][0]).join("").toLocaleUpperCase())}</span>`;
    if (choice.startsWith("brand:")) brand = choice.slice(6);
    if (choice.startsWith("glyph:")) brand = "";
    const logo = globalThis.BRAND_LOGOS?.[brand];
    if (logo) return `<span class="money-ico is-logo" aria-hidden="true"><img src="${esc(logo)}" alt=""></span>`;
    const b = BRAND_ICONS[brand];
    if (b) return `<span class="money-ico is-brand" style="--b:${b[0]};--g:${b[1]}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="${b[2]}"/></svg></span>`;
    const cat = ledger.categories.find(c => c.id === categoryId) || {};
    const key = (choice.startsWith("glyph:") && CAT_ICONS[choice.slice(6)] ? choice.slice(6) : "") || CAT_ICON_BY_SLUG[cat.defaultSlug] || CAT_ICON_BY_ICON[cat.icon] || "ellipsis";
    return `<span class="money-ico" style="--c:${catColor(ledger, categoryId)}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${CAT_ICONS[key]}</svg></span>`;
  }
  /** Display name + icon for a bank-imported payee; manual notes keep the user's words. */
  function merchantOf(ledger, note, categoryId, imported = true, displayName = "") {
    const title = core().rememberedName(ledger, { note }) || displayName;
    const m = core().merchantDisplay(note, title);
    return { name: title || (imported ? m.name : core().cleanNote(note)), icon: merchantIcon(ledger, m.brand, categoryId, core().rememberedIcon(ledger, { note }), title || m.name) };
  }

  function iconButton(ledger, note, categoryId) {
    const merchant = merchantOf(ledger, note, categoryId);
    return `<button type="button" class="money-icon-pick" data-icon-note="${esc(note)}" data-icon-category="${esc(categoryId)}" aria-label="${esc(t(`选择 ${merchant.name} 的图标`, `Choose icon for ${merchant.name}`, `Symbol für ${merchant.name} wählen`))}" aria-haspopup="dialog">${merchant.icon}</button>`;
  }

  function bindIconPickers(host) {
    host.querySelectorAll("[data-icon-note]").forEach(button => button.addEventListener("click", e => {
      e.stopPropagation();
      openIconPicker(button);
    }));
  }

  function openIconPicker(trigger) {
    if (document.getElementById("moneyIconPicker")) return;
    const note = trigger.dataset.iconNote, categoryId = trigger.dataset.iconCategory;
    const overlay = document.createElement("div");
    overlay.id = "moneyIconPicker";
    overlay.className = "money-icon-overlay";
    overlay.innerHTML = `<section class="money-icon-dialog" role="dialog" aria-modal="true" aria-labelledby="moneyIconTitle"><header class="money-sheet-head"><h3 id="moneyIconTitle">${t("选择商户图标", "Choose merchant icon", "Händlersymbol wählen")}</h3><button type="button" class="secondary-button" data-icon-close>${t("关闭", "Close", "Schließen")}</button></header><label class="money-field"><span>${t("搜索品牌或图标", "Search brands or icons", "Marken oder Symbole suchen")}</span><input type="search" class="money-input" data-icon-search autocomplete="off"></label><p class="money-hint">${t("同一商户的所有记录会一起更新。", "Applies to every entry for this merchant.", "Gilt für alle Buchungen dieses Händlers.")}</p><div class="money-icon-options" data-icon-options></div><p role="status" aria-live="polite" data-icon-count></p><div class="money-sheet-actions"><button type="button" class="secondary-button" data-icon-value="initials">${t("首字母", "Initials", "Initialen")}</button><button type="button" class="secondary-button" data-icon-value="">${t("恢复默认", "Restore default", "Standard wiederherstellen")}</button></div></section>`;
    document.body.append(overlay);
    const close = () => {
      overlay.remove();
      const target = trigger.isConnected ? trigger : [...document.querySelectorAll("[data-icon-note]")].find(button => button.dataset.iconNote === note && button.dataset.iconCategory === categoryId);
      target?.focus();
    };
    const choose = value => {
      commit(core().setMerchantIcon(ledgerState(), note, value));
      // Update existing icons without replacing a possibly unsaved entry form.
      document.querySelectorAll("[data-icon-note]").forEach(button => {
        if (core().aiMerchantKey(button.dataset.iconNote) === core().aiMerchantKey(note)) button.innerHTML = merchantOf(ledgerState(), button.dataset.iconNote, button.dataset.iconCategory).icon;
      });
      render(); close();
    };
    const options = overlay.querySelector("[data-icon-options]");
    const choices = [...Object.keys(globalThis.BRAND_LOGOS || {}).sort().map(key => ({ value: `brand:${key}`, label: key })), ...Object.keys(CAT_ICONS).map(key => ({ value: `glyph:${key}`, label: key }))];
    const paint = () => {
      const search = overlay.querySelector("[data-icon-search]").value.trim().toLocaleLowerCase();
      const visible = choices.filter(c => c.label.toLocaleLowerCase().includes(search));
      const current = core().rememberedIcon(ledgerState(), { note });
      options.innerHTML = visible.map(c => `<button type="button" class="money-icon-option" data-icon-value="${esc(c.value)}" aria-label="${esc(c.label)}" aria-pressed="${c.value === current}">${merchantIcon(ledgerState(), "", categoryId, c.value)}<span>${esc(c.label)}</span></button>`).join("");
      overlay.querySelector("[data-icon-count]").textContent = t(`${visible.length} 个图标`, `${visible.length} icons`, `${visible.length} Symbole`);
    };
    paint();
    overlay.querySelector("[data-icon-search]").addEventListener("input", paint);
    overlay.addEventListener("click", e => {
      const option = e.target.closest("[data-icon-value]");
      if (option) choose(option.dataset.iconValue);
      else if (e.target === overlay || e.target.closest("[data-icon-close]")) close();
    });
    overlay.addEventListener("keydown", e => {
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key !== "Tab") return;
      const focusable = [...overlay.querySelectorAll("button, input")];
      const first = focusable[0], last = focusable.at(-1);
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    overlay.querySelector("[data-icon-search]").focus();
  }

  const TX_KIND_LABEL = {
    "legal-insurance": ["律师险", "Legal insurance", "Rechtsschutz"],
    "pet-insurance": ["宠物险", "Pet insurance", "Tierversicherung"],
    "dental-insurance": ["牙齿附加险", "Dental insurance", "Zahnzusatz"],
    "liability-insurance": ["责任险", "Liability insurance", "Haftpflicht"],
    "contents-insurance": ["家财险", "Contents insurance", "Hausrat"],
    "car-insurance": ["车险", "Car insurance", "Kfz-Versicherung"],
    "disability-insurance": ["失能险", "Disability insurance", "Berufsunfähigkeit"],
    "health-refund": ["医保报销", "Health refund", "Erstattung"],
    "statutory-health": ["公保", "Statutory health insurance", "Gesetzliche KV"],
    "supplementary-health": ["医疗附加险", "Supplementary health", "Zusatzversicherung"],
    "private-health": ["私保", "Private health insurance", "Private KV"],
    "tenant-association": ["租客协会", "Tenants' association", "Mieterverein"],
    "deposit": ["押金", "Deposit", "Kaution"],
    "utilities": ["水电能源", "Utilities", "Nebenkosten"],
    "broadcast-fee": ["广播费", "Broadcast fee", "Rundfunkbeitrag"],
    "rent": ["房租", "Rent", "Miete"],
  };
  function kindLabel(tx, ledger) {
    // Candidates / templates carry a short label; the original bank text holds the insurance type.
    if (tx.categoryReason === "issuer: card statement missing") return categoryReasonText(tx.categoryReason);
    const src = ledger && tx.transactionIds ? ledger.transactions.find(x => x.id === tx.transactionIds.at(-1)) : null;
    const amount = src?.amountMinor ?? (tx.amountMinor > 0 && !src && tx.transactionIds ? -tx.amountMinor : tx.amountMinor);
    const l = TX_KIND_LABEL[core().txKind(src?.note || tx.note || tx.label, amount)];
    return l ? t(...l) : "";
  }
  /* ---------- rows ---------- */
  function txRow(ledger, tx) {
    const peer = tx.transferAccountId && ledger.accounts.find(a => a.id === tx.transferAccountId)?.name;
    const cname = !(tx.transfer || tx.accountTransfer) ? catName(ledger, tx.categoryId)
      : peer ? (tx.amountMinor > 0 ? t(`从 ${peer} 转入`, `From ${peer}`, `Von ${peer}`) : t(`转到 ${peer}`, `To ${peer}`, `An ${peer}`))
      : tx.accountTransfer ? catName(ledger, tx.categoryId) : t("转账", "Transfer", "Umbuchung");
    const mer = merchantOf(ledger, tx.note, tx.categoryId, tx.source === "import" || !!tx.recurringId, tx.displayName);
    const title = mer.name || cname;
    const group = core().recurringTxGroup(ledger, tx);
    const subscription = !!group;
    const kind = tx.transfer || tx.accountTransfer ? "" : kindLabel(tx);
    const groupLabel = group === "fixed" ? t("固定开销", "Fixed cost", "Fixkosten") : t("订阅", "Subscription", "Abo");
    const sub = title !== cname || subscription || kind ? `<span class="money-tx-sub">${esc(kind || cname)}${subscription ? ` · ${groupLabel}` : ""}</span>` : "";
    const isIn = tx.amountMinor > 0;
    const cur = tx.originalCurrency || tx.currency;
    const mag = Math.abs(tx.originalCurrency ? tx.originalAmountMinor : tx.amountMinor);
    const disp = money(mag, cur);
    const amt = isIn ? `+${disp}` : `−${disp}`;
    return `<li class="money-tx money-tx--calm" data-id="${esc(tx.id)}" data-tx-row tabindex="0" role="button">
      ${mer.icon}
      <span class="money-tx-body"><strong>${esc(title)}</strong>${sub}</span>
      <span class="money-tx-amt money-num ${isIn ? "in" : ""}">${esc(amt)}</span>
    </li>`;
  }

  /* ---------- sections ---------- */
  function headerHtml(ym, isCurrent) {
    return `<header class="money-head">
      <div><span class="kicker">${t("每一笔，都知道去了哪里", "Every euro, accounted for", "Jeder Euro, nachvollziehbar")}</span>
        <h1 class="money-title">${esc(monthLabel(ym))}</h1>
        <p class="money-lede">${t("收入、支出与固定开销，一屏看清；点任意类别或日期查看明细。", "Income, spending and fixed costs at a glance — tap any category or day for details.", "Einnahmen, Ausgaben und Fixkosten auf einen Blick – Kategorie oder Tag antippen für Details.")}</p></div>
      <div class="money-head-actions">
        <div class="money-nav"><button class="icon-button" type="button" data-month="-1" aria-label="${esc(t("上个月", "Previous month", "Vormonat"))}">‹</button><button class="secondary-button" type="button" data-month="0" ${isCurrent ? "aria-current=\"true\"" : ""}>${t("本月", "This month", "Dieser Monat")}</button><button class="icon-button" type="button" data-month="1" ${isCurrent ? "disabled" : ""} aria-label="${esc(t("下个月", "Next month", "Nächster Monat"))}">›</button></div>
        <button class="secondary-button money-settings-btn" type="button" data-money-settings>${t("设置", "Settings", "Einstellungen")}</button>
        <button class="secondary-button money-import-hd" type="button" data-money-import>${t("导入银行账单", "Import bank statement", "Kontoauszug importieren")}</button>
        <button class="primary-button money-add" type="button" data-money-add>＋ ${t("记一笔", "Add entry", "Eintrag")}</button>
      </div>
    </header>`;
  }

  function overviewHtml(ledger, mm, prev, ym, coverageLedger = ledger) {
    const net = mm.incomeMinor - mm.expenseMinor;
    const budget = ledger.settings.monthlyBudgetMinor;
    const coverage = core().moneyCoverage(ledger);
    const monthEndDate = `${ym}-${String(mm.days.length).padStart(2, "0")}`;
    const comparable = coverage.months.includes(ym) && coverage.months.includes(core().shiftYm(ym, -1)) && coverage.start <= `${core().shiftYm(ym, -1)}-01`
      && coverage.end >= monthEndDate && monthEndDate < ctx.iso(new Date());
    let budgetHtml = "";
    if (budget > 0) {
      const used = mm.variableMinor / budget;
      const today = ctx.iso(new Date());
      const days = mm.days.length;
      const pace = today.startsWith(ym) ? Number(today.slice(8, 10)) / days : (today > ym ? 1 : 0);
      const left = budget - mm.variableMinor;
      budgetHtml = `<div class="money-budget">
        <div class="money-budget-track ${used > 1 ? "is-over" : ""}"><i style="transform:scaleX(${Math.max(0, Math.min(1, used)).toFixed(3)})"></i><s style="left:${(pace * 100).toFixed(1)}%"></s></div>
        <div class="money-budget-meta"><span>${left >= 0
          ? t(`可变支出预算 ${money(budget, null, 0)}，还剩 <b>${money(left, null, 0)}</b>`, `Variable budget ${money(budget, null, 0)}, <b>${money(left, null, 0)}</b> left`, `Budget ${money(budget, null, 0)}, noch <b>${money(left, null, 0)}</b>`)
          : t(`已超出预算 <b>${money(-left, null, 0)}</b>`, `<b>${money(-left, null, 0)}</b> over budget`, `<b>${money(-left, null, 0)}</b> über Budget`)}</span><span>${t(`已用 ${Math.round(used * 100)}% · 时间过去 ${Math.round(pace * 100)}%`, `${Math.round(used * 100)}% used · ${Math.round(pace * 100)}% of month`, `${Math.round(used * 100)} % genutzt · ${Math.round(pace * 100)} % des Monats`)}</span></div>
      </div>`;
    }
    const today = ctx.iso(new Date());
    const gaps = ym < today.slice(0, 7) ? ledger.accounts.filter(a => a.kind !== "cash").flatMap(a => {
      const dates = ledger.transactions.filter(tx => tx.accountId === a.id && tx.source === "import" && tx.currency === ledger.settings.defaultCurrency).map(tx => tx.date).sort();
      if (!dates.length || (dates[0] <= `${ym}-01` && dates.at(-1) >= monthEndDate)) return [];
      return [{ a, first: dates[0], last: dates.at(-1) }];
    }) : [];
    const gapHtml = gaps.map(({ a, first, last }) => `<p class="money-coverage">${esc(t(
      `${a.name} 的导入记录范围为 ${first} 至 ${last}，未覆盖所选整月；这里仅统计已记录金额。`,
      `${a.name} imports cover ${first} to ${last}, not the whole selected month; totals reflect recorded entries.`,
      `${a.name}: Importierte Einträge von ${first} bis ${last} decken den gewählten Monat nicht vollständig ab; Summen zeigen erfasste Einträge.`))}</p>`).join("");
    return `<article class="module-card money-card" data-module="money-overview">
      <header class="module-header"><div><span class="kicker">${t("本月概览", "This month", "Monatsüberblick")}</span><h3 class="module-title">${t("这个月，钱是怎么流动的", "How money moved this month", "So floss das Geld diesen Monat")}</h3></div></header>
      <dl class="money-overview">
        <div><dt>${t("结余", "Net", "Saldo")}</dt><dd class="money-num">${esc(money(net))}</dd>${comparable ? deltaHtml(net, prev.incomeMinor - prev.expenseMinor, false) : ""}</div>
        <div class="money-stat-hit" data-list-kind="income" role="button" tabindex="0"><dt>${t("收入", "Income", "Einnahmen")}</dt><dd class="money-num">${esc(money(mm.incomeMinor))}</dd>${comparable ? deltaHtml(mm.incomeMinor, prev.incomeMinor, false) : ""}<span class="money-split" data-income-split><span data-income-kind="fixed">${t("固定收入", "Fixed income", "Feste Einnahmen")} ${esc(money(mm.fixedIncomeMinor))}</span><br><span data-income-kind="other">${t("其他收入", "Other income", "Sonstige Einnahmen")} ${esc(money(mm.otherIncomeMinor))}</span></span></div>
        <div class="money-stat-hit" data-list-kind="expense" role="button" tabindex="0"><dt>${mm.expenseMinor < 0 ? t("净退款", "Net refunds", "Nettoerstattungen") : t("总支出", "Total spending", "Ausgaben gesamt")}</dt><dd class="money-num">${esc(money(Math.abs(mm.expenseMinor)))}</dd>${comparable ? deltaHtml(mm.expenseMinor, prev.expenseMinor, true) : ""}
          <span class="money-split">${t(`固定与订阅 ${money(mm.fixedMinor)}`, `Fixed & subscriptions ${money(mm.fixedMinor)}`, `Fixkosten & Abos ${money(mm.fixedMinor)}`)}</span><span class="money-split">${t(`其他消费 ${money(mm.variableMinor)}`, `Other purchases ${money(mm.variableMinor)}`, `Sonstige Käufe ${money(mm.variableMinor)}`)}</span>${mm.refundMinor > 0 ? `<span class="money-split">${t("退款", "Refunds", "Erstattungen")} −${esc(money(mm.refundMinor))}</span>` : ""}</div>
      </dl>
      ${budgetHtml}
      ${gapHtml}
      ${(bank()?.missingCardStatements(coverageLedger) || []).filter(g => nav.month >= g.start && nav.month <= g.end).map(g => `<p class="money-coverage" role="status">${esc(t(`${g.name}：${g.start} 至 ${g.end} 的账单没导入，这些月的还款暂按支出计。`, `${g.name}: statements for ${g.start} to ${g.end} are missing; repayments in those months count as spending for now.`, `${g.name}: Auszüge von ${g.start} bis ${g.end} fehlen; Rückzahlungen dieser Monate zählen vorläufig als Ausgaben.`))} <button type="button" class="money-link" data-money-import>${t("导入账单 →", "Import statements →", "Auszüge importieren →")}</button></p>`).join("")}
    </article>`;
  }

  function catBar(ledger, c, i, max, total) {
    if (!c.payers && c.amountMinor <= 0) return `<li class="money-refund-row"><button type="button" class="money-cat-row" data-drill="${esc(c.categoryId)}"><span class="money-cat-name">${esc(catName(ledger, c.categoryId))}</span><span class="money-refund-amount money-num">${t("退款", "Refunds", "Erstattung")} ${esc(money(-c.amountMinor))}</span></button></li>`;
    const cat = ledger.categories.find(x => x.id === c.categoryId);
    const on = ui.drill === c.categoryId ? " is-on" : "";
    const share = total > 0 && c.amountMinor >= 0 && c.amountMinor <= total ? `${Math.round(c.amountMinor / total * 100)}%` : "—";
    const chev = c.payers ? `<span class="chev-spacer" aria-hidden="true"></span>` : cat?.isGroup ? `<span role="button" tabindex="0" class="money-chev" data-chart-drill="${esc(c.categoryId)}" aria-label="${esc(t("子类别", "Subcategories", "Unterkategorien"))}">›</span>` : `<span class="chev-spacer" aria-hidden="true"></span>`;
    return `<li><button class="money-cat-row${on}" type="button" data-drill="${esc(c.categoryId)}" data-idx="${i}" style="--c:${catColor(ledger, c.categoryId)}">
          <span class="money-cat-name"><i class="money-dot"></i>${esc(catName(ledger, c.categoryId))}${c.payers?.length ? `<small>${esc(c.payers.slice(0, 3).map(p => `${p.name} · ${money(p.amountMinor)}`).join(" · "))}</small>` : ""}</span>
          <span class="money-cat-bar"><i style="width:${c.amountMinor > 0 ? `max(6px, ${(Math.min(1, c.amountMinor / Math.max(1, max)) * 100).toFixed(3)}%)` : "0"}"></i></span>
          <span class="amt money-num">${esc(money(c.amountMinor))}</span>
          <span class="pct money-num">${share}</span>
          ${chev}</button></li>`;
  }

  function categoryFaceHtml(ledger, mm, mode) {
    const income = mode === "income";
    const spending = core().spendingBreakdown(ledger, mm.categories);
    const rolled = income ? core().incomeBreakdown(ledger, mm.ym) : spending.categories;
    const total = income ? mm.incomeMinor : spending.positiveMinor;
    const chartGroup = !income && ledger.categories.find(c => c.id === ui.chartDrill && c.isGroup);
    const cats = chartGroup
      ? mm.categories.filter(c => ledger.categories.find(x => x.id === c.categoryId)?.parentId === chartGroup.id).sort((a, b) => b.amountMinor - a.amountMinor)
      : rolled;
    const top = cats.find(c => c.amountMinor > 0);
    const title = !top
      ? (income ? t("这个月还没有收入", "No income yet this month", "Noch keine Einnahmen") : t("这个月还没有支出", "No spending yet this month", "Noch keine Ausgaben"))
      : chartGroup
        ? catName(ledger, chartGroup.id)
        : income ? t(`收入来自 ${cats.length} 个类别，${catName(ledger, top.categoryId)}最多`, `Income from ${cats.length} categories, ${catName(ledger, top.categoryId)} leads`, `Einnahmen aus ${cats.length} Kategorien, ${catName(ledger, top.categoryId)} vorn`) : t(`${cats.length} 个类别，${catName(ledger, top.categoryId)}占得最多`, `${cats.length} categories, ${catName(ledger, top.categoryId)} leads`, `${cats.length} Kategorien, ${catName(ledger, top.categoryId)} vorn`);
    let body;
    if (chartGroup) {
      const max = cats[0]?.amountMinor || 1;
      const sum = cats.reduce((s, c) => s + c.amountMinor, 0);
      body = `<div class="money-drill" style="--c:${catColor(ledger, chartGroup.id)}">
        <div class="money-drill-head">
          <button class="secondary-button money-back" type="button" data-chart-drill-back>‹ ${t("全部分组", "All groups", "Alle Gruppen")}</button>
          <div><h4>${esc(catName(ledger, chartGroup.id))}</h4><p>${sum < 0 ? `${t("净退款", "Net refunds", "Nettoerstattungen")} ${esc(money(-sum))}` : esc(money(sum))} · ${total > 0 && sum >= 0 && sum <= total ? `${Math.round(sum / total * 100)}%` : "—"}</p></div>
        </div>
        <ul class="money-cat-list money-cat-list--dim">${cats.map((c, i) => catBar(ledger, c, i, max, sum)).join("")}</ul>
      </div>`;
    } else {
      const max = cats[0]?.amountMinor || 1;
      const dim = ui.drill ? " money-cat-list--dim" : "";
      body = cats.length ? `<div class="money-cat-layout">
        <div class="money-donut" id="moneyDonut-${mode}" role="img" aria-label="${esc(title)}"></div>
        <ul class="money-cat-list${dim}">${cats.map((c, i) => catBar(ledger, c, i, max, total)).join("")}</ul>
      </div>` : `<p class="money-empty">${t("记下第一笔后，这里会显示每个类别的占比。", "Add an entry to see where money goes.", "Nach dem ersten Eintrag siehst du hier die Verteilung.")}</p>`;
    }
    return `<section class="money-category-face money-category-face--${mode}" data-category-face="${mode}" aria-hidden="${ui.categoryMode !== mode}" ${ui.categoryMode !== mode ? "inert" : ""}>
      <header class="module-header"><div><span class="kicker">${income ? t("收入构成", "Where it came from", "Woher es kam") : t("支出构成", "Where it went", "Wohin es ging")}</span><h3 class="module-title">${esc(title)}</h3></div></header>
      ${body}${income && mm.refundMinor > 0 ? `<p class="money-hint">${esc(t(`另有退款 ${money(mm.refundMinor)}，已从支出中扣除`, `Also refunded ${money(mm.refundMinor)}, already deducted from spending`, `Zusätzlich ${money(mm.refundMinor)} erstattet, bereits von den Ausgaben abgezogen`))}</p>` : ""}
    </section>`;
  }

  function categoriesHtml(ledger, mm) {
    return `<article class="module-card money-card" data-module="money-categories">
      <div class="money-category-switch" role="group" aria-label="${esc(t("收支构成", "Breakdown", "Verteilung"))}">${["expense", "income"].map(mode => `<button type="button" class="secondary-button" data-category-mode="${mode}" aria-pressed="${ui.categoryMode === mode}">${mode === "income" ? t("收入", "Income", "Einnahmen") : t("支出", "Spending", "Ausgaben")}</button>`).join("")}</div>
      <div class="money-category-flip${ui.categoryMode === "income" ? " is-income" : ""}">${categoryFaceHtml(ledger, mm, "expense")}${categoryFaceHtml(ledger, mm, "income")}</div>
    </article>`;
  }

  function setCategoryMode(mode, host) {
    ui.categoryMode = mode;
    host.querySelector(".money-category-flip")?.classList.toggle("is-income", mode === "income");
    host.querySelectorAll("[data-category-mode]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.categoryMode === mode)));
    host.querySelectorAll("[data-category-face]").forEach(face => {
      face.inert = face.dataset.categoryFace !== mode;
      face.setAttribute("aria-hidden", String(face.inert));
    });
    Object.values(charts).forEach(chart => chart?.resize?.());
  }

  /** Monthly trend as two lines (spending, income). Each month column draws its own segment, so the strip can scroll. */
  function monthChartHtml(history, ym, { text, escape, format, axisFormat, review = false, currency = "EUR" }) {
    const months = history.months;
    const values = months.flatMap(m => [m.expenseMinor, m.incomeMinor]);
    const hi = Math.max(100, ...values);
    const y = v => (hi - Math.max(0, v)) / hi * 100; // svg y, 0 = top
    const spendLabel = text("支出（已扣退款）", "Spending (net of refunds)", "Ausgaben (abzüglich Erstattungen)");
    const incomeLabel = text("收入", "Income", "Einnahmen");
    const seg = (i, key, cls) => {
      const v = Math.max(0, months[i][key]);
      const prev = !months[i - 1] || months[i - 1].hasData === false ? undefined : Math.max(0, months[i - 1][key]);
      const next = !months[i + 1] || months[i + 1].hasData === false ? undefined : Math.max(0, months[i + 1][key]);
      const d = `${prev === undefined ? `M50 ${y(v).toFixed(2)}` : `M0 ${y((prev + v) / 2).toFixed(2)} L50 ${y(v).toFixed(2)}`}${next === undefined ? "" : ` L100 ${y((v + next) / 2).toFixed(2)}`}`;
      return `<path class="${cls}" d="${d}" vector-effect="non-scaling-stroke"/>`;
    };
    const dot = (v, cls) => `<i class="money-trend-dot ${cls}" style="bottom:${(100 - y(v)).toFixed(2)}%"></i>`;
    const incomplete = m => m.complete === false && !m.running;
    return `<p class="money-history-legend"><span><i class="money-dot" style="background:var(--cat-4)"></i>${spendLabel}</span><span><i class="money-dot" style="background:var(--cat-1)"></i>${incomeLabel}</span></p>
      <div class="money-month-plot"><span class="money-month-axis"><span>${escape(axisFormat(hi))}</span><span>${escape(axisFormat(0))}</span></span>
      <div class="money-history-months" aria-label="${escape(text("月份", "Month", "Monat"))}">${months.map((m, i) => {
        const label = `${m.ym}${incomplete(m) ? ` · ${text("记录不完整", "Incomplete records", "Unvollständige Einträge")}` : m.running ? ` · ${text("进行中", "Running", "Laufend")}` : ""} · ${m.expenseMinor < 0 ? text("净退款", "Net refunds", "Nettoerstattungen") : spendLabel}: ${format(Math.abs(m.expenseMinor))} · ${incomeLabel}: ${format(m.incomeMinor)}`;
        return `<button type="button" class="money-history-month" ${review ? "data-review-money-month" : "data-history-month"}="${m.ym}" aria-current="${m.ym === ym}" aria-label="${escape(label)}" title="${escape(label)}"><span class="money-history-pair">${m.hasData === false ? "" : `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${seg(i, "incomeMinor", "income")}${seg(i, "expenseMinor", "spend")}</svg>${dot(m.incomeMinor, "income")}${dot(m.expenseMinor, "spend")}`}</span>${m.ym.slice(5)}${incomplete(m) ? "*" : ""}${i === 0 || m.ym.endsWith("-01") ? `<small>${m.ym.slice(0, 4)}</small>` : ""}</button>`;
      }).join("")}</div></div>${months.some(m => m.running) ? `<p class="money-hint">${text("本月进行中，不参与月均。", "Current month is running and excluded from averages.", "Der laufende Monat zählt nicht zum Durchschnitt.")}</p>` : ""}${months.some(incomplete) ? `<p class="money-hint">${text("* 记录不完整；图表显示已记录金额，缺失月份不连线，也不参与平均。", "* Incomplete records: recorded amounts only; missing months have gaps and are excluded from averages.", "* Unvollständige Einträge: nur erfasste Beträge; fehlende Monate haben Lücken und zählen nicht zum Durchschnitt.")}</p>` : ""}`;
  }

  const HISTORY_YEAR_KEY = "life-ledger-history-year";
  function historyYear() {
    let saved = "";
    try { saved = root.localStorage?.getItem(HISTORY_YEAR_KEY) || ""; } catch {}
    return /^(\d{4}|12)$/.test(saved) ? saved : ctx.iso(new Date()).slice(0, 4);
  }
  function historyHtml(ledger, history) {
    if (!history.months.length) return "";
    const years = [...new Set(ledger.transactions.map(tx => tx.date.slice(0, 4)))].concat(ctx.iso(new Date()).slice(0, 4));
    const chosen = historyYear();
    const options = [...new Set(years)].sort().reverse().map(y => `<option value="${y}" ${y === chosen ? "selected" : ""}>${y}</option>`).join("")
      + `<option value="12" ${chosen === "12" ? "selected" : ""}>${esc(t("近 12 个月", "Last 12 months", "Letzte 12 Monate"))}</option>`;
    return `<article class="module-card money-card money-history" data-module="money-history">
      <header class="module-header"><div><span class="kicker">${t("历史总览", "History", "Verlauf")}</span><h3 class="module-title">${esc(history.startMonth)} — ${esc(history.endMonth)}</h3></div>
        <select class="money-select money-history-range" data-history-range aria-label="${esc(t("选择时间范围", "Choose range", "Zeitraum wählen"))}">${options}</select></header>
      ${monthChartHtml(history, nav.month, { text: t, escape: esc, format: v => money(v), axisFormat: v => money(v, null, 0), currency: ledger.settings.defaultCurrency })}
    </article>`;
  }

  const reviewAnalysis = { range: "12", includeFixed: false };
  const reviewCharts = new WeakMap();
  function disposeReviewAnalysis(host) {
    const active = reviewCharts.get(host);
    active?.observer?.disconnect();
    active?.chart?.dispose();
    reviewCharts.delete(host);
  }

  function renderReviewAnalysis(host, ledger, ym, options) {
    if (!host) return;
    disposeReviewAnalysis(host);
    const L = core(), { text, escape, lang, locale, today, onMonth, onDay } = options;
    const currency = ledger.settings.defaultCurrency;
    const format = v => L.formatMoney(v, currency, locale);
    const axisFormat = v => new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(Math.max(0, v) / 100);
    const history = L.moneyHistory(ledger, reviewAnalysis.range);
    const mm = L.moneyMonth(ledger, ym);
    const comparison = spendRollup(ledger, L.moneyMonthComparison(ledger, ym, reviewAnalysis.range, { history, month: mm }), ["amountMinor", "averageMinor", "differenceMinor"])
      .filter(c => c.amountMinor !== 0 || (c.averageMinor !== null && c.averageMinor !== 0));
    const showDifference = comparison.some(c => c.differenceMinor !== null);
    const averageText = value => value < 0 ? `${text("退款", "Refund", "Erstattung")} ${format(Math.abs(value))}` : format(value);
    const name = id => L.localizedCategoryName(ledger.categories.find(c => c.id === id), lang);
    host.innerHTML = `<section class="money-review-analysis">
      <header class="module-header"><div><span class="kicker">${text("历史分析", "History analysis", "Verlaufsanalyse")}</span><h3>${escape(history.startMonth)} — ${escape(history.endMonth)}</h3></div>
      <div class="money-history-ranges" role="group" aria-label="${escape(text("分析范围", "Analysis period", "Analysezeitraum"))}">${[["12", text("最近12个月", "Last 12 months", "Letzte 12 Monate")], ["all", text("全部历史", "All time", "Gesamter Zeitraum")]].map(([range, title]) => `<button type="button" class="secondary-button" data-review-money-range="${range}" aria-pressed="${reviewAnalysis.range === range}">${title}</button>`).join("")}</div></header>
      ${monthChartHtml(history, ym, { text, escape, format, axisFormat, review: true, currency })}
      <details class="money-review-compare"><summary data-review-money-selected>${escape(ym)} · ${text("分类对比", "Category comparison", "Kategorievergleich")}</summary>
      <p class="money-hint">${text(`月均仅计各账户记录均覆盖的已结束月份（${history.completeMonths} 个月）；缺失或不完整月份不参与平均。`, `Averages use ${history.completeMonths} finished months within every account’s recorded range; missing or partial months are excluded.`, `Durchschnitt aus ${history.completeMonths} abgeschlossenen Monaten im erfassten Zeitraum aller Konten; fehlende oder unvollständige Monate zählen nicht mit.`)}</p>
      <div class="money-comparison-wrap"><table class="money-comparison"><thead><tr>${[text("类别", "Category", "Kategorie"), text("当月金额", "Month amount", "Monatsbetrag"), text("月均", "Monthly average", "Monatsdurchschnitt"), ...(showDifference ? [text("差额", "Difference", "Differenz")] : [])].map(title => `<th scope="col">${title}</th>`).join("")}</tr></thead><tbody>${comparison.map(c => `<tr data-review-category="${escape(c.categoryId)}"><th scope="row">${escape(name(c.categoryId))}</th><td>${escape(averageText(c.amountMinor))}</td><td>${c.averageMinor === null ? "—" : escape(averageText(c.averageMinor))}</td>${showDifference ? `<td>${c.differenceMinor === null ? "—" : `${c.differenceMinor > 0 ? "+" : ""}${escape(format(c.differenceMinor))}`}</td>` : ""}</tr>`).join("")}</tbody></table></div></details></section>`;
    host.querySelectorAll("[data-review-money-month]").forEach(button => button.addEventListener("click", () => onMonth(button.dataset.reviewMoneyMonth)));
    host.querySelectorAll("[data-review-money-range]").forEach(button => button.addEventListener("click", () => {
      reviewAnalysis.range = button.dataset.reviewMoneyRange;
      renderReviewAnalysis(host, ledger, ym, options);
      host.querySelector(`[data-review-money-range="${reviewAnalysis.range}"]`)?.focus({ preventScroll: true });
    }));
    const strip = host.querySelector(".money-history-months");
    const selected = strip?.querySelector('[aria-current="true"]');
    if (selected) root.LifeLedgerInteraction.afterRender(() => {
      if (!strip.isConnected) return;
      const left = selected.offsetLeft - strip.clientWidth / 2;
      return () => { strip.scrollLeft = left; };
    });
  }


  function nextDue(rec, todayIso) {
    const d = new Date(`${todayIso}T12:00:00`);
    if (rec.cadence === "weekly") {
      const add = ((rec.weekday ?? 1) - d.getDay() + 7) % 7;
      d.setDate(d.getDate() + add);
    } else {
      const dom = rec.dayOfMonth || 1;
      if (d.getDate() > dom) d.setMonth(d.getMonth() + 1, dom);
      else d.setDate(dom);
    }
    return ctx.iso(d);
  }

  function fixedHtml(ledger, reconciliation) {
    const recs = reconciliation.items;
    const estimates = new Map();
    recs.forEach(r => estimates.set(r.currency, (estimates.get(r.currency) || 0) + r.configuredMinor));
    const combinedEstimate = [...estimates].map(([currency, amount]) => money(amount, currency)).join(" · ");
    const today = ctx.iso(new Date());
    const candidates = core().detectRecurringCandidates(ledger, { months: 3, today });
    const moveControl = (item, group) => `<button type="button" class="money-link money-group-move" data-recurring-move="${esc(item.id)}" data-recurring-group="${group === "fixed" ? "subscription" : "fixed"}" aria-label="${esc(t(`移动 ${item.label || item.note} 到${group === "fixed" ? "订阅" : "固定开销"}`, `Move ${item.label || item.note} to ${group === "fixed" ? "subscriptions" : "fixed costs"}`, `${item.label || item.note} zu ${group === "fixed" ? "Abos" : "Fixkosten"} verschieben`))}">${group === "fixed" ? t("移至订阅", "To subscriptions", "Zu Abos") : t("移至固定", "To fixed costs", "Zu Fixkosten")}</button>`;
    return ["fixed", "subscription"].map(group => {
      const fixed = group === "fixed";
      const confirmed = recs.filter(r => r.group === group);
      const cands = candidates.filter(r => core().recurringGroup(ledger, r) === group);
      const totals = new Map();
      confirmed.forEach(r => totals.set(r.currency, (totals.get(r.currency) || 0) + r.configuredMinor));
      const total = [...totals].map(([currency, amount]) => money(amount, currency)).join(" · ");
      const candidateTotals = new Map();
      cands.forEach(c => candidateTotals.set(c.currency, (candidateTotals.get(c.currency) || 0) - c.amountMinor));
      const nameAndKind = (item, withIcon = true) => {
        const merchant = merchantOf(ledger, item.label || item.note, item.categoryId);
        const kind = kindLabel(item, ledger) || catName(ledger, item.categoryId);
        return `${withIcon ? iconButton(ledger, item.note || item.label, item.categoryId) : ""}<span class="money-recurring-name"><strong>${esc(merchant.name || catName(ledger, item.categoryId))}</strong><small>${esc(kind)}</small></span>`;
      };
      return `<article class="module-card money-card" data-module="${fixed ? "money-fixed" : "money-subscriptions"}">
        <header class="module-header"><div><span class="kicker">${fixed ? t("每月必付", "Monthly essentials", "Monatlich notwendig") : t("可取消或暂停", "Cancel or pause", "Kündbar oder pausierbar")}</span><h3 class="module-title">${fixed ? t("固定开销", "Fixed costs", "Fixkosten") : t("订阅", "Subscriptions", "Abos")}</h3></div><button type="button" class="money-link" data-money-settings>${t("管理", "Manage", "Verwalten")}</button></header>
        <p class="money-hint">${t("所选月份实际扣款；约定金额不同时另列。", "Actual charges in the selected month; configured amounts shown when different.", "Tatsächliche Abbuchungen im gewählten Monat; abweichende vereinbarte Beträge stehen separat.")}</p>
        <div class="money-fixed-rows">${confirmed.map(r => `<div class="money-fixed-row" style="--c:${catColor(ledger, r.categoryId)}">${iconButton(ledger, r.note || r.label, r.categoryId)}<button type="button" class="money-fixed-open${fixed ? "" : " money-sub"}" ${r.actualOnly ? `data-fixed-tx="${esc(r.transactionIds[0])}"` : `data-recurring-id="${esc(r.id)}"`}>${nameAndKind(r, false)}<span class="money-fixed-amount"><span class="money-num${r.actualMinor > 0 ? "" : " is-pending"}">${r.actualMinor > 0 ? esc(money(r.actualMinor, r.currency)) : nav.month === today.slice(0, 7) && nextDue(r, today)?.startsWith(nav.month) ? esc(t(`${Number(nextDue(r, today).slice(8))} 日到期`, `Due on ${Number(nextDue(r, today).slice(8))}`, `Fällig am ${Number(nextDue(r, today).slice(8))}.`)) : t("本月未扣", "Not charged this month", "Diesen Monat nicht abgebucht")}</span>${!r.actualOnly && r.actualMinor !== -r.amountMinor ? `<small>${t("约定", "Configured", "Vereinbart")} ${esc(money(-r.amountMinor, r.currency))}${r.cadence === "weekly" ? t(" / 周", " / week", " / Woche") : t(" / 月", " / month", " / Monat")}</small>` : ""}</span></button>${r.actualOnly ? "" : moveControl(r, group)}</div>`).join("")}</div>
        ${!confirmed.length ? `<p class="money-empty">${t("尚无已确认项目", "No confirmed items yet", "Noch keine bestätigten Posten")}</p>` : ""}
        <p class="money-sub-total"><span>${fixed ? t("固定开销已扣", "Fixed costs charged", "Fixkosten abgebucht") : t("订阅已扣", "Subscriptions charged", "Abos abgebucht")} ${esc(money(confirmed.reduce((sum, r) => sum + r.actualMinor, 0)))} · ${t("每月约", "Monthly estimate", "Monatlich ca.")} ${esc(total || money(0))}</span></p>
        ${fixed ? `<p class="money-sub-total" data-fixed-reconciliation><span>${t("固定与订阅", "Fixed & subscriptions", "Fixkosten & Abos")} · ${t("本月已扣", "Charged this month", "Diesen Monat abgebucht")} ${esc(money(reconciliation.actualMinor))} · ${t("每月约", "Monthly estimate", "Monatlich ca.")} ${esc(combinedEstimate || money(0))}</span></p>` : ""}
        ${cands.length ? `<div class="money-cand-block"><h4 class="money-cand-title">${fixed ? t("固定开销 · 待确认", "Fixed costs · To confirm", "Fixkosten · Zu bestätigen") : t("订阅 · 待确认", "Subscriptions · To confirm", "Abos · Zu bestätigen")}</h4><ul class="money-cand-list">${cands.map(c => `<li class="money-cand">${nameAndKind(c)}<span class="money-num">${esc(money(-c.amountMinor, c.currency))}</span><span class="money-cand-actions"><button type="button" class="secondary-button" data-cand-add="${esc(c.id)}">${t("确认", "Confirm", "Bestätigen")}</button><button type="button" class="money-link" data-cand-dismiss="${esc(c.id)}">${t("忽略", "Dismiss", "Ignorieren")}</button>${moveControl(c, group)}</span></li>`).join("")}</ul>${cands.length > 1 ? `<p class="money-sub-total"><span>${fixed ? t("可能的固定开销合计", "Possible fixed costs total", "Mögliche Fixkosten gesamt") : t("可能的订阅合计", "Possible subscriptions total", "Mögliche Abos gesamt")}</span><b class="money-num">${esc([...candidateTotals].map(([currency, amount]) => money(amount, currency)).join(" · "))}</b></p>` : ""}</div>` : ""}
      </article>`;
    }).join("");
  }

  function listHtml(ledger, ym) {
    const groupsAll = core().filterMoneyRows(ledger, ym, listFilterOpts(ledger));
    const groups = ui.listExpanded ? groupsAll : groupsAll.slice(0, 7);
    const rows = groupsAll.flatMap(g => g.rows);
    const count = rows.length;
    const spend = rows.filter(tx => tx.currency === ledger.settings.defaultCurrency && core().isExpenseTx(ledger, tx)).reduce((s, tx) => s - tx.amountMinor, 0);
    const income = rows.filter(tx => tx.currency === ledger.settings.defaultCurrency && !tx.transfer && !core().isExpenseTx(ledger, tx)).reduce((s, tx) => s + tx.amountMinor, 0);
    const chips = listFilterChips(ledger);
    let head = count ? t(`${count} 笔记录`, count === 1 ? "1 entry" : `${count} entries`, count === 1 ? "1 Eintrag" : `${count} Einträge`) : t("全部记录", "All entries", "Alle Einträge");
    if (ui.drill) head = `${catName(ledger, ui.drill)} · ${t(`${count} 笔`, count === 1 ? "1 entry" : `${count} entries`, count === 1 ? "1 Eintrag" : `${count} Einträge`)} · ${(spend < 0 ? `${t("净退款", "Net refunds", "Nettoerstattungen")} ${money(-spend)}` : money(spend || income))}`;
    const monthTx = core().transactionsInMonth(ledger, ym);
    const currencies = [...new Set(monthTx.map(tx => tx.originalCurrency || tx.currency))];
    const opt = (v, label, sel) => `<option value="${esc(v)}" ${v === sel ? "selected" : ""}>${esc(label)}</option>`;
    const f = ui.filters;
    const pop = ui.filterOpen ? `<div class="money-filter-pop" role="dialog" aria-label="${esc(t("筛选", "Filter", "Filter"))}">
      <label class="money-field"><span>${t("类别", "Category", "Kategorie")}</span><select class="money-select" data-filter="categoryId">${categoryFilterOptions(ledger, f.categoryId)}</select></label>
      <label class="money-field"><span>${t("币种", "Currency", "Währung")}</span><select class="money-select" data-filter="currency">${opt("", t("全部", "All", "Alle"), f.currency)}${currencies.map(c => opt(c, c, f.currency)).join("")}</select></label>
      <label class="money-field"><span>${t("来源", "Source", "Quelle")}</span><select class="money-select" data-filter="source">${opt("", t("全部", "All", "Alle"), f.source)}${opt("manual", t("手记", "Manual", "Manuell"), f.source)}${opt("import", t("导入", "Imported", "Importiert"), f.source)}</select></label>
      <button type="button" class="primary-button money-filter-done" data-filter-close>${t("完成", "Done", "Fertig")}</button></div>` : "";
    return `<article class="module-card money-card" data-module="money-list" id="moneyListCard">
      <header class="module-header"><div><span class="kicker">${t("全部记录", "All entries", "Alle Einträge")}</span><h3 class="module-title">${esc(head)}</h3></div></header>
      <div class="money-filters money-filters--calm">
        <input class="money-input money-search" type="search" data-filter="search" value="${esc(f.search)}" placeholder="${esc(t("搜索", "Search", "Suche"))}" aria-label="${esc(t("搜索", "Search", "Suche"))}">
        <button class="secondary-button money-filter-btn" type="button" data-filter-open aria-expanded="${ui.filterOpen}">${t("筛选", "Filter", "Filter")}</button>
        ${pop}
      </div>
      ${chips.length ? `<div class="money-filter-chips">${chips.map(c => `<button type="button" class="money-chip-toggle" data-chip-clear="${esc(c.key)}">${esc(c.label)} ×</button>`).join("")}</div>` : ""}
      ${groups.length ? groups.map(g => `<section class="money-day-group">
        <h4 class="money-day-cap">${esc(dayHeaderLabel(g.date))}</h4>
        <ul class="money-rows">${g.rows.map(tx => txRow(ledger, tx)).join("")}</ul>
      </section>`).join("") : `<p class="money-empty">${chips.length || f.search || Object.values(f).some(Boolean) ? t("没有符合筛选的记录。", "No entries match these filters.", "Keine passenden Einträge.") : t("这个月还没有记录。", "No entries this month.", "Noch keine Einträge in diesem Monat.")}</p>`}
      ${!ui.listExpanded && groupsAll.length > 7 ? `<button class="secondary-button money-list-more" type="button" data-money-list-more>${t("显示更多", "Show more", "Mehr anzeigen")}</button>` : ""}
      <div class="money-list-foot"><span>${t("外币按记账当日汇率折算", "Foreign amounts converted at the entry-date rate", "Fremdwährungen zum Kurs am Buchungstag umgerechnet")}</span></div>
    </article>`;
  }

  function reviewCount(ledger) {
    return core().reviewQueue(ledger, selectedAccounts(ledger)).reduce((n, group) => n + group.rows.length, 0);
  }

  function reviewLabel(n) { return t(`待分类 · ${n}`, `To review · ${n}`, `Zu prüfen · ${n}`); }

  function reviewEntryHtml(ledger) {
    const n = reviewCount(ledger);
    const summary = ui.importSummary;
    return `<div class="money-review-entry"><button type="button" class="secondary-button" data-money-review>${esc(reviewLabel(n))}</button>
      ${summary ? `<span class="money-hint">${esc(t(`已导入 ${summary.n} 笔`, `Imported ${summary.n} entries`, `${summary.n} Buchungen importiert`))} · <button type="button" class="money-link" data-import-undo="${esc(summary.batchId)}">${t("撤销", "Undo", "Rückgängig")}</button>${n ? ` · <button type="button" class="money-link" data-money-review>${esc(reviewLabel(n))}</button>` : ""}</span>` : ""}</div>`;
  }

  function openReviewSheet() {
    closeImportWizard();
    ui.sheetHost = "review";
    const ledger = ledgerState();
    const groups = core().reviewQueue(ledger, selectedAccounts(ledger));
    const n = groups.reduce((sum, g) => sum + g.rows.length, 0);
    const visibleIds = new Set(groups.flatMap(g => (g.earlier ? g.groups.flatMap(month => month.rows) : g.rows).map(tx => tx.id)));
    const apply = ui.reviewApply;
    const peerIds = (apply?.ids || []).filter(id => visibleIds.has(id));
    beginPickers();
    const monthHtml = g => `<section class="money-day-group"><h4>${esc(monthLabel(g.month))} <span class="money-num">${g.totals.map(total => esc(money(total.amountMinor, total.currency))).join(" · ")}</span></h4><ul class="money-review-rows">${g.rows.map(tx => `<li class="money-review-row" data-review-row="${esc(tx.id)}">${merchantOf(ledger, tx.note, tx.categoryId, true, tx.displayName).icon}<div><strong>${esc(merchantOf(ledger, tx.note, tx.categoryId, true, tx.displayName).name || catName(ledger, tx.categoryId))}</strong><small>${esc(tx.date)} · ${esc(ledger.accounts.find(a => a.id === tx.accountId)?.name || "")}</small><span class="money-num">${esc(money(tx.amountMinor, tx.currency))}</span></div>
      ${categoryPicker({ value: tx.categoryId, kind: tx.amountMinor < 0 ? "expense" : "", ledger, token: `review-${tx.id}`, onPick: categoryId => {
        const result = core().reviewCategory(ledgerState(), tx.id, categoryId);
        if (!result) return;
        ui.reviewApply = { ids: result.peerIds, categoryId, label: String(tx.note || "").split(" — ")[0] };
        commit(result.ledger); render(); openReviewSheet();
      } })}</li>`).join("")}</ul></section>`;
    const root_ = sheetEl();
    root_.innerHTML = `<div class="money-scrim" data-close-sheet></div><div class="money-sheet money-review-sheet" role="dialog" aria-modal="true" aria-labelledby="moneyReviewTitle" tabindex="-1">
      <header class="money-sheet-head"><h3 id="moneyReviewTitle">${esc(reviewLabel(n))}</h3><button class="icon-button" type="button" data-close-sheet aria-label="${esc(t("关闭", "Close", "Schließen"))}">×</button></header>
      <p class="money-hint">${t("按月整理；选一次类别，以后这个商户自动归类。", "Month by month. Pick a category once and this merchant is sorted automatically from then on.", "Monat für Monat. Einmal gewählt, wird dieser Händler künftig automatisch einsortiert.")}</p>
      ${aiKey() && groups.length ? `<button type="button" class="secondary-button" data-ai-suggest>${t("用 AI 建议", "Suggest with AI", "Mit KI vorschlagen")}</button>` : ""}
      ${peerIds.length ? `<p class="money-review-apply"><button type="button" class="secondary-button" data-review-apply>${esc(t(`同样应用到 ${apply.label} 的另外 ${peerIds.length} 笔`, `Apply to ${peerIds.length} more from ${apply.label}`, `Auf ${peerIds.length} weitere von ${apply.label} anwenden`))}</button></p>` : ""}
      ${groups.length ? groups.map(g => g.earlier ? `<details data-review-earlier ${ui.reviewEarlier ? "open" : ""}><summary>${esc(t(`更早 · ${g.count}`, `Earlier · ${g.count}`, `Früher · ${g.count}`))}</summary>${g.groups.map(monthHtml).join("")}</details>` : monthHtml(g)).join("") : `<p class="money-empty">${t("全部分类完成。", "All reviewed.", "Alles geprüft.")}</p>`}
    </div>`;
    bindCategoryPickers(root_);
    root_.querySelector("[data-ai-suggest]")?.addEventListener("click", e => suggestAi(false, e.target));
    root_.querySelector("[data-review-earlier]")?.addEventListener("toggle", e => { ui.reviewEarlier = e.target.open; });
    root_.querySelectorAll("[data-review-row]").forEach(row => row.addEventListener("click", e => { if (!e.target.closest("button")) row.querySelector("[data-picker-btn]")?.click(); }));
    root_.querySelectorAll("[data-close-sheet]").forEach(b => b.addEventListener("click", closeSheet));
    root_.querySelector("[data-review-apply]")?.addEventListener("click", () => {
      let next = ledgerState();
      peerIds.forEach(id => { next = core().reviewCategory(next, id, apply.categoryId)?.ledger || next; });
      ui.reviewApply = null; commit(next); render(); openReviewSheet();
    });
    root_.onkeydown = e => { if (e.key === "Escape") { if (pickerOpen) closeCategoryPicker(true); else closeSheet(); } };
    root_.querySelector(".money-sheet").focus();
    requestAnimationFrame(() => root_.classList.add("money-open"));
  }

  function moneySourcesSettingsHtml(ledger) {
    const income = core().fixedIncomeSources(ledger, { today: ctx.iso(new Date()) });
    const subscriptions = core().subscriptionSources(ledger).map(r => ({ ...r, merchantKey: r.merchantKey || core().recurringMerchantGroupKey(r.label || r.note) }));
    const suggestions = core().detectRecurringCandidates(ledger, { months: 3, today: ctx.iso(new Date()) }).map(c => ({ ...c, enabled: false, suggestion: true, transactionId: c.transactionIds.at(-1) }));
    const sourceRow = (source, kind) => {
      const label = String(source.label || source.merchantKey || t("订阅", "Subscription", "Abo")).split(" — ")[0];
      const attrs = `data-source-kind="${kind}" data-source-id="${esc(source.id || "")}" data-source-key="${esc(source.merchantKey)}" data-source-currency="${esc(source.currency)}" data-source-tx="${esc(source.transactionId || "")}"`;
      return `<div class="money-ios-row money-source-row"><div class="money-ios-label"><strong>${esc(label)}</strong><small>${esc(source.currency)}${kind === "subscription" ? ` · ${esc(money(-source.amountMinor, source.currency))}` : ""}${source.suggestion ? ` · ${t("建议", "Suggested", "Vorschlag")}` : ""}</small></div><div class="money-ios-control"><button type="button" class="money-switch" role="switch" aria-label="${esc(label)}" aria-checked="${source.enabled}" data-source-toggle ${attrs}></button><button type="button" class="money-link" data-source-remove ${attrs} aria-label="${esc(t(`移除 ${label}`, `Remove ${label}`, `${label} entfernen`))}">${source.suggestion ? t("忽略", "Dismiss", "Ignorieren") : t("移除", "Remove", "Entfernen")}</button></div></div>`;
    };
    const merchants = new Map();
    ledger.transactions.slice().sort((a, b) => b.date.localeCompare(a.date)).forEach(tx => {
      if (tx.transfer || tx.accountTransfer || !tx.note || (tx.amountMinor > 0 && core().isExpenseTx(ledger, tx))) return;
      const kind = tx.amountMinor > 0 ? "income" : "subscription";
      const key = kind === "income" ? core().reviewMerchantKey(tx.note) : core().recurringMerchantGroupKey(tx.note);
      const id = kind === "income" ? `${kind}:${tx.currency}:${key}` : core().subscriptionKey({ merchantKey: key, currency: tx.currency, amountMinor: tx.amountMinor });
      if (key && !merchants.has(id)) merchants.set(id, { tx, kind });
    });
    return `<section class="money-ios-group"><h4 class="money-ios-cap">${t("固定收入与订阅", "Fixed income & subscriptions", "Feste Einnahmen & Abos")}</h4>
      <p class="money-hint">${t("开关只改变归类，不会生成流水。固定收入按每笔入账前后各两个月判断，另有至少两个月金额相近（±10%）。这里只列最近四个账单月仍活跃的来源及手动添加项。其他收入仍计入总收入。", "Switches change classification only, never create entries. Fixed income needs similar credits (±10%) in two other months within two months before or after each credit. This list shows sources active in the latest four statement months and your additions. Other income stays in total income.", "Schalter ändern nur die Zuordnung, erzeugen keine Buchungen. Feste Einnahmen benötigen ähnliche Beträge (±10 %) in zwei weiteren Monaten innerhalb von je zwei Monaten davor oder danach. Die Liste zeigt in den letzten vier Auszugsmonaten aktive Quellen und eigene Ergänzungen. Sonstige Einnahmen bleiben im Gesamtbetrag.")}</p>
      <h5>${t("固定收入", "Fixed income", "Feste Einnahmen")}</h5><div class="money-ios-card">${income.map(s => sourceRow(s, "income")).join("") || `<p class="money-ios-empty">${t("尚未检测到", "None detected yet", "Noch nichts erkannt")}</p>`}</div>
      <h5>${t("订阅", "Subscriptions", "Abos")}</h5><div class="money-ios-card">${[...subscriptions, ...suggestions].map(s => sourceRow(s, "subscription")).join("") || `<p class="money-ios-empty">${t("尚未检测到", "None detected yet", "Noch nichts erkannt")}</p>`}</div>
      <form class="money-source-add" data-source-form><label class="money-field"><span>${t("从已有流水添加商户或付款方", "Add a merchant or payer from your entries", "Händler oder Zahler aus Buchungen hinzufügen")}</span><select class="money-select" name="transaction" required><option value="">${t("选择商户或付款方", "Choose merchant or payer", "Händler oder Zahler wählen")}</option>${["income", "subscription"].map(kind => `<optgroup label="${esc(kind === "income" ? t("固定收入", "Fixed income", "Feste Einnahmen") : t("订阅", "Subscriptions", "Abos"))}">${[...merchants.values()].filter(v => v.kind === kind).map(({ tx }) => `<option value="${esc(tx.id)}" data-kind="${kind}">${esc(String(tx.note).split(" — ")[0])} · ${esc(kind === "subscription" ? money(-tx.amountMinor, tx.currency) : tx.currency)}</option>`).join("")}</optgroup>`).join("")}</select></label><button type="submit" class="secondary-button">${t("添加", "Add", "Hinzufügen")}</button></form>
    </section>`;
  }

  function settingsHtml(ledger) {
    const s = ledger.settings;
    const hint = core().budgetHint(ledger, nav.month);
    const kinds = { checking: t("活期", "Checking", "Girokonto"), credit: t("信用卡", "Credit card", "Kreditkarte"), savings: t("储蓄", "Savings", "Sparkonto"), cash: t("现金", "Cash", "Bargeld") };
    const setRow = (label, control, sub) => `<div class="money-ios-row">${sub ? `<div class="money-ios-label"><span>${label}</span><small>${sub}</small></div>` : `<span class="money-ios-label">${label}</span>`}<span class="money-ios-control">${control}</span></div>`;
    const batches = (ledger.meta.importBatches || []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const B = bank();
    return `<div class="money-ios-body" id="moneySettings">
      <section class="money-ios-group"><h4 class="money-ios-cap">${t("币种", "Currency", "Währung")}</h4>
        <div class="money-ios-card">
          ${setRow(t("默认币种", "Default currency", "Standardwährung"), `<select class="money-select" data-setting="defaultCurrency">${CURRENCIES.map(c => `<option ${c === s.defaultCurrency ? "selected" : ""}>${c}</option>`).join("")}</select>`)}
          ${setRow(t("每笔可选币种", "Currency per entry", "Währung pro Eintrag"), `<button class="money-switch" type="button" role="switch" aria-checked="${s.perEntryCurrency}" data-setting-toggle="perEntryCurrency"></button>`)}
          ${setRow(t("自动获取汇率", "Fetch rates automatically", "Kurse automatisch holen"), `<button class="money-switch" type="button" role="switch" aria-checked="${s.autoFx}" data-setting-toggle="autoFx"></button>`)}
        </div>
      </section>
      <section class="money-ios-group"><h4 class="money-ios-cap">${t("预算", "Budget", "Budget")}</h4>
        <div class="money-ios-card">
          ${setRow(t("月度可变预算", "Monthly variable budget", "Monatliches Budget"), `<span class="money-budget-wrap"><input class="money-input money-budget-input" inputmode="decimal" data-setting="monthlyBudgetMinor" value="${s.monthlyBudgetMinor ? esc((s.monthlyBudgetMinor / 100).toFixed(0)) : ""}" placeholder="${esc(t("未设置", "Off", "Aus"))}"><span class="money-budget-suf">€</span></span>`, hint ? t(`近 3 个月可变支出（不含固定开销）中位数 ${money(hint, null, 0)}`, `Median variable spending (excl. fixed costs), last 3 months: ${money(hint, null, 0)}`, `Median variable Ausgaben (ohne Fixkosten), letzte 3 Monate: ${money(hint, null, 0)}`) : "")}
        </div>
      </section>
      <section class="money-ios-group"><h4 class="money-ios-cap">${t("类别", "Categories", "Kategorien")}</h4>
        <div class="money-ios-card">
          <button type="button" class="money-ios-nav" data-open-categories><span>${t("类别与规则", "Categories & rules", "Kategorien & Regeln")}</span><span aria-hidden="true">›</span></button>
        </div>
      </section>
      ${moneySourcesSettingsHtml(ledger)}
      ${aiSettingsHtml()}
      <section class="money-ios-group"><h4 class="money-ios-cap">${t("账户", "Accounts", "Konten")}</h4>
        <div class="money-ios-card">
          ${ledger.accounts.filter(a => !a.archived).map(a => {
            const bal = B?.accountBalance ? B.accountBalance(ledger, a.id) : 0;
            const clos = ledger.meta.bankStatementClosing?.[a.id];
            let warn = "";
            if (B?.checkClosingBalance && clos?.closingBalanceMinor != null) {
              const chk = B.checkClosingBalance(ledger, a.id, clos.closingBalanceMinor, clos.asOfDate || "");
              if (chk.warning) warn = `<p class="money-ios-warn">${t(`余额与账单期末相差 ${money(Math.abs(chk.diff))}`, `Balance differs from statement by ${money(Math.abs(chk.diff))}`, `Saldo weicht um ${money(Math.abs(chk.diff))} ab`)}</p>`;
            }
            return `<div class="money-ios-row money-ios-row--acc"><div class="money-ios-label"><strong>${esc(a.name)}</strong><small>${esc(kinds[a.kind] || a.kind)}</small>${warn}</div><span class="money-ios-control money-num">${esc(money(bal, a.currency))}</span></div>`;
          }).join("")}
          <button type="button" class="money-ios-nav" data-settings-add-account><span>${t("添加账户", "Add account", "Konto hinzufügen")}</span><span>＋</span></button>
          ${ui.settingsAddAccount ? `<form class="money-account-form money-ios-account-form" data-account-form>
            <input class="money-input" name="name" required placeholder="${esc(t("账户名称", "Account name", "Kontoname"))}">
            <select class="money-select" name="kind">${Object.entries(kinds).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("")}</select>
            <button class="primary-button" type="submit">${t("保存", "Save", "Speichern")}</button></form>` : ""}
        </div>
      </section>
      <section class="money-ios-group"><h4 class="money-ios-cap">${t("导入", "Import", "Import")}</h4>
        <div class="money-ios-card">
          <button type="button" class="money-ios-nav" data-money-import><span>${t("导入银行账单", "Import bank statement", "Kontoauszug importieren")}</span><span aria-hidden="true">›</span></button>
          ${batches.length ? batches.map(b => {
            const acc = ledger.accounts.find(a => a.id === b.accountId);
            const n = (b.newTxIds?.length || 0) + (b.merges?.length || 0);
            const when = b.createdAt ? dayLabel(ctx.iso(new Date(b.createdAt)), false) : "—";
            return `<div class="money-ios-row money-ios-row--imp"><div class="money-ios-label"><strong>${esc(when)}</strong><small>${esc(acc?.name || "")} · ${esc(t(`${n} 笔`, `${n} entries`, `${n} Buchungen`))}</small></div><button class="secondary-button money-import-undo" type="button" data-import-undo="${esc(b.id)}">${t("撤销", "Undo", "Rückgängig")}</button></div>`;
          }).join("") : `<p class="money-ios-empty">${t("还没有导入", "No imports yet", "Noch keine Importe")}</p>`}
        </div>
      </section>
      <section class="money-ios-group"><h4 class="money-ios-cap">${t("我的姓名", "Own names", "Eigene Namen")}</h4>
        <div class="money-ios-card">
          ${setRow(t("姓名", "Name", "Name"), `<input class="money-input money-ios-input" data-setting="ownerNames" value="${esc((s.ownerNames || []).join(", "))}" autocomplete="name">`, t("用于识别转给自己的转账", "Recognise transfers to yourself", "Eigene Umbuchungen erkennen"))}
        </div>
      </section>
    </div>`;
  }

  /* ---------- charts ---------- */
  let chartDrawToken = 0;
  function disposeCharts() {
    chartDrawToken++;
    Object.keys(charts).forEach(k => { charts[k]?.dispose?.(); delete charts[k]; });
  }

  function chartBase() {
    return {
      animationDuration: document.documentElement.classList.contains("motion-reduced") ? 0 : 500,
      textStyle: { fontFamily: css("--font-body") || "sans-serif" },
      tooltip: { backgroundColor: css("--ll-surface-float") || "#fff", borderColor: css("--desk-border") || "#ccc", textStyle: { color: css("--desk-text"), fontSize: 12 }, extraCssText: "border-radius:12px;box-shadow:0 10px 30px #1d2a3a22;" },
    };
  }

  const resolveColor = v => (v.startsWith("var(") ? css(v.slice(4, -1)) : v);

  function drawCharts(host, ledger, mm) {
    const ec = root.echarts;
    if (!ec) return;
    for (const mode of ["expense", "income"]) {
      const donutEl = host.querySelector(`#moneyDonut-${mode}`);
      if (!donutEl) continue;
      const chart = charts[mode] = ec.init(donutEl);
      const slices = mode === "income" ? core().incomeBreakdown(ledger, mm.ym) : core().spendingBreakdown(ledger, mm.categories).positive;
      const total = mode === "income" ? mm.incomeMinor : core().spendingBreakdown(ledger, mm.categories).totalMinor;
      const validShares = total > 0 && slices.every(c => c.amountMinor >= 0);
      chart.setOption({
        ...chartBase(),
        graphic: slices.length ? [] : [{ type: "text", left: "center", top: "middle", style: { text: `${mode === "income" ? t("收入", "Income", "Einnahmen") : total < 0 ? t("净退款", "Net refunds", "Nettoerstattungen") : t("总支出", "Spending", "Ausgaben")}\n${money(Math.abs(total))}`, textAlign: "center", fill: css("--desk-text"), fontSize: 16, lineHeight: 26 } }],
        tooltip: { ...chartBase().tooltip, trigger: "item", formatter: p => `<b>${esc(p.name)}</b><br>${esc(money(slices[p.dataIndex].amountMinor))} · ${validShares ? `${Math.round(p.percent)}%` : "—"}` },
        series: [{
          type: "pie", stillShowZeroSum: false, radius: ["58%", "86%"], padAngle: slices.length > 1 ? 2 : 0, itemStyle: { borderRadius: 6 },
          label: { show: true, position: "center", formatter: () => `{a|${mode === "income" ? t("收入", "Income", "Einnahmen") : total < 0 ? t("净退款", "Net refunds", "Nettoerstattungen") : t("总支出", "Spending", "Ausgaben")}}\n{b|${money(Math.abs(total))}}`, rich: { a: { color: css("--desk-muted"), fontSize: 12, lineHeight: 20 }, b: { color: css("--desk-text"), fontSize: 22, fontWeight: 650, lineHeight: 30 } } },
          emphasis: { scale: true, scaleSize: 6, label: { show: true } }, labelLine: { show: false },
          data: slices.map(c => ({ name: catName(ledger, c.categoryId), value: Math.max(0, c.amountMinor) / 100, itemStyle: { color: resolveColor(catColor(ledger, c.categoryId)) }, categoryId: c.categoryId })),
        }],
      });
      chart.on("click", p => { ui.categoryMode = mode; ui.listKind = mode === "income" ? "income" : "expense"; ui.drill = p.data.categoryId; ui.chartDrill = ""; ui.scrollList = window.matchMedia("(max-width: 650px)").matches; render(); });
      host.querySelectorAll(`[data-category-face="${mode}"] .money-cat-row[data-idx]`).forEach(b => {
        const i = Number(b.dataset.idx);
        b.addEventListener("mouseenter", () => chart.dispatchAction({ type: "highlight", dataIndex: i }));
        b.addEventListener("mouseleave", () => chart.dispatchAction({ type: "downplay", dataIndex: i }));
      });
    }
  }

  /* ---------- bank import wizard ---------- */
  const IMPORT_FIELDS = ["date", "bookingDate", "payee", "text", "amount", "soll", "haben", "status", "currency", "bankId"];

  function fieldLabel(key) {
    const m = {
      date: t("日期", "Date", "Datum"), bookingDate: t("记账日", "Booking date", "Buchungstag"),
      payee: t("对方", "Payee", "Partner"), text: t("用途说明", "Description", "Verwendungszweck"),
      amount: t("金额", "Amount", "Betrag"), soll: t("支出列", "Debit column", "Soll"), haben: t("收入列", "Credit column", "Haben"),
      status: t("状态", "Status", "Status"), currency: t("币种", "Currency", "Währung"), bankId: t("银行参考号", "Bank reference", "Bankreferenz"),
    };
    return m[key] || key;
  }
  function presetLabel(id) {
    if (id && id !== "generic" && bank().BANK_LABELS[id]) return bank().BANK_LABELS[id];
    return id === "generic" ? t("未识别的银行", "Unrecognised bank", "Unbekannte Bank") : (id || t("未识别的银行", "Unrecognised bank", "Unbekannte Bank"));
  }
  function mappingReady(m) {
    if (!m || !Number.isInteger(m.date) || m.date < 0) return false;
    if (Number.isInteger(m.amount) && m.amount >= 0) return true;
    return (Number.isInteger(m.soll) && m.soll >= 0) || (Number.isInteger(m.haben) && m.haben >= 0);
  }
  function guessImportCategory(ledger, row) {
    if (row.categoryId) return row.categoryId;
    const B = bank();
    if (B?.guessCategory) return B.guessCategory(ledger, row).categoryId || "";
    const note = [row.payee, row.text].filter(Boolean).join(" — ") || row.payee || row.text || "";
    return core().guessCategory(ledger, note, row.amountMinor).categoryId || "";
  }
  function importRowNote(row) {
    return [row.payee, row.text].filter(Boolean).join(" — ") || row.payee || row.text || "";
  }
  function countUncategorized(imp, ledger = ledgerState()) {
    const plan = imp?.plan;
    if (!plan) return 0;
    const pick = ix => imp.picks?.[ix];
    const active = (item, defaultInclude) => {
      const p = pick(item.index);
      if (!p) return defaultInclude;
      return p.include !== false && !p.mergeTxId;
    };
    const unknown = item => {
      const id = pick(item.index)?.categoryId || guessImportCategory(ledger, item.row);
      const cat = ledger.categories.find(c => c.id === id);
      return !id || ["other", "other-income"].includes(cat?.defaultSlug);
    };
    let n = 0;
    (plan.new || []).forEach(item => { if (active(item, true) && unknown(item)) n++; });
    (plan.possibleDuplicates || []).forEach(item => { if (active(item, false) && unknown(item)) n++; });
    (plan.matched || []).forEach(item => { if (active(item, true) && unknown(item)) n++; });
    return n;
  }
  async function copyImportPrompt(text) {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else throw new Error("no clipboard");
      return true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      document.body.removeChild(ta);
      return ok;
    }
  }
  function importSheetEl() {
    let el = document.getElementById("moneyImportSheetRoot");
    if (!el) {
      el = document.createElement("div");
      el.id = "moneyImportSheetRoot";
      document.body.appendChild(el);
    }
    return el;
  }
  function closeImportWizard() {
    closeCategoryPicker(false);
    const el = document.getElementById("moneyImportSheetRoot");
    if (!el) return;
    el.classList.remove("money-open");
    ui.import = null;
    setTimeout(() => { if (!ui.import) el.innerHTML = ""; }, 220);
  }
  function defaultAccountId(ledger) {
    return (ledger.accounts || []).find(a => !a.archived)?.id || "";
  }
  function openImportWizard(opts = {}) {
    if (ui.sheetHost === "cats") closeCategorySheet();
    else closeSheet();
    const ledger = ledgerState();
    ui.import = {
      open: true, step: 1,
      accountId: opts.accountId || defaultAccountId(ledger),
      files: [], pasteText: "", ownerName: "",
      parsedFiles: [], pasteParsed: null, mapQueue: [], mapAt: 0, mapLabel: "",
      parsed: null, mapping: {}, rows: [], plan: null, sourceChecks: [], unreadable: [],
      mappingOpen: false, skipPending: true,
      picks: {}, transferPicks: {},
      aiPromptOpen: false, promptCopied: false,
      error: "",
    };
    mountImportSheet();
  }
  function showMapFile() {
    const imp = ui.import;
    const file = imp?.mapQueue?.[imp.mapAt];
    if (!file) return;
    imp.parsed = file.parsed;
    imp.mapping = file.mapping;
    imp.mapLabel = file.name;
    imp.mappingOpen = true;
  }
  function rebuildImportPlan() {
    const imp = ui.import;
    const B = bank();
    if (!imp || !B) return;
    const ledger = core().normalize(ledgerState());
    if (!imp.accountId) imp.accountId = defaultAccountId(ledger);
    if (!ledger.settings.ownerNames.length && (imp.ownerName || "").trim()) ledger.settings.ownerNames = [(imp.ownerName || "").trim()];
    const lang = ctx.lang?.() || "en";
    const rows = [];
    const sourceChecks = [];
    const unreadable = [];
    for (const f of imp.parsedFiles || []) {
      const part = B.applyMapping(f.parsed, f.mapping, f.accountId, { ledger, lang, sourceId: f.sourceId });
      rows.push(...part);
      (f.parsed.unreadable || []).forEach(u => unreadable.push({ ...u, source: f.name }));
      sourceChecks.push({ name: f.name, parsed: part.filter(r => !r.pending).length, total: B.sumBookedRows(part) });
    }
    if (imp.pasteParsed?.unified) {
      const part = B.applyMapping(imp.pasteParsed, {}, imp.accountId, { ledger, lang, sourceId: "ai" });
      rows.push(...part);
      sourceChecks.push({
        name: t("AI 粘贴", "AI paste", "KI-Einfügen"),
        parsed: part.filter(r => !r.pending).length,
        total: B.sumBookedRows(part),
        aiReport: imp.pasteParsed.meta?.aiReport || null,
      });
    }
    imp.rows = rows;
    imp.unreadable = unreadable;
    imp.sourceChecks = sourceChecks;
    const accounts = (imp.parsedFiles || []).filter(f => f.proposal && imp.parsedFiles.some(p => p.accountId === f.proposal.id)).map(f => f.proposal);
    imp.plan = B.planImport(ledger, imp.accountId, rows, { skipPending: imp.skipPending, accounts });
    imp.picks = {};
    imp.transferPicks = {};
    const pickBase = (item, extra) => ({ categoryId: guessImportCategory(ledger, item.row), merchantKey: core().merchantKey(importRowNote(item.row)), ...extra });
    (imp.plan.matched || []).forEach(item => {
      imp.picks[item.index] = pickBase(item, { kind: "matched", include: true, mergeTxId: item.txId });
    });
    (imp.plan.new || []).forEach(item => {
      imp.picks[item.index] = pickBase(item, { kind: "new", include: true });
    });
    (imp.plan.possibleDuplicates || []).forEach(item => {
      imp.picks[item.index] = pickBase(item, { kind: "duplicate", include: false });
    });
    (imp.plan.suggestions || []).forEach(item => {
      if (!imp.picks[item.index]) imp.picks[item.index] = pickBase(item, { kind: "new", include: true });
      imp.picks[item.index].suggest = true;
      imp.picks[item.index].suggestTxId = item.candidates?.[0]?.txId || item.candidates?.[0] || "";
    });
    (imp.plan.transfers || []).forEach((tr, i) => { imp.transferPicks[i] = true; });
  }
  function importCounts() {
    const imp = ui.import;
    const plan = imp?.plan;
    if (!plan) return { new: 0, duplicate: 0, offset: 0, skipped: 0, uncategorized: 0, unreadable: 0 };
    const picks = imp.picks || {};
    return {
      new: (plan.new || []).filter(n => picks[n.index]?.include && !picks[n.index]?.mergeTxId).length,
      duplicate: (plan.possibleDuplicates || []).length,
      offset: (plan.transfers || []).filter(t => t.kind === "withinFile" || t.kind === "ledger").length,
      skipped: (plan.skipped || []).length,
      uncategorized: countUncategorized(imp),
      unreadable: (imp.unreadable || []).length,
    };
  }
  function importCommitCount() {
    const imp = ui.import;
    const plan = imp?.plan;
    if (!plan) return 0;
    const picks = imp.picks || {};
    let n = (plan.matched || []).filter(m => picks[m.index]?.include !== false).length;
    n += (plan.new || []).filter(x => picks[x.index]?.include && !picks[x.index]?.mergeTxId).length;
    n += (plan.possibleDuplicates || []).filter(x => picks[x.index]?.include).length;
    n += Object.values(picks).filter(p => p.mergeTxId && p.kind !== "matched").length;
    for (const tr of plan.transfers || []) if (!(tr.kind === "possible-own" && tr.txId)) n += tr.kind === "withinFile" ? 2 : 1;
    return n;
  }
  function previewCells(parsed, mapping, limit = 5) {
    const cols = parsed.columns || [];
    const rows = (parsed.rows || []).slice(0, limit);
    return rows.map(r => IMPORT_FIELDS.map(f => {
      const ix = mapping[f];
      return Number.isInteger(ix) && ix >= 0 ? (r[ix] ?? "") : "";
    }));
  }
  function txLabel(ledger, txId) {
    const tx = ledger.transactions.find(t => t.id === txId);
    if (!tx) return "";
    return `${dayLabel(tx.date, false)} · ${core().cleanNote(tx.note) || catName(ledger, tx.categoryId)} · ${money(tx.amountMinor, tx.currency)}`;
  }
  /* ---------- one category picker ---------- */
  const pickerBinds = [];
  let pickerOpen = null;

  function beginPickers() {
    closeCategoryPicker(false);
    pickerBinds.length = 0;
  }

  function categoryPickerRows(categories, opts = {}) {
    const query = String(opts.query || "").trim().toLowerCase();
    const kind = opts.kind || "";
    const leaves = (categories || []).filter(c => c && !c.archived && !c.isGroup && (!kind || c.kind === kind));
    const blob = c => `${c.name || ""} ${c.nameZh || ""} ${c.nameDe || ""}`.toLowerCase();
    const match = c => !query || blob(c).includes(query);
    const shown = new Set();
    const sections = [];
    if (!query) {
      const items = [];
      for (const id of opts.recentIds || []) {
        if (items.length >= 5) break;
        const c = leaves.find(x => x.id === id);
        if (!c || shown.has(c.id)) continue;
        shown.add(c.id);
        items.push(c);
      }
      if (items.length) sections.push({ id: "recent", items });
    }
    for (const g of (categories || []).filter(c => c && c.isGroup && !c.archived && (!kind || c.kind === kind))) {
      const items = leaves.filter(c => c.parentId === g.id && match(c) && !shown.has(c.id));
      items.forEach(c => shown.add(c.id));
      if (items.length) sections.push({ id: g.id, label: g, items });
    }
    const expenseTop = leaves.filter(c => c.kind !== "income" && !c.parentId && match(c) && !shown.has(c.id));
    expenseTop.forEach(c => shown.add(c.id));
    if (expenseTop.length) sections.push({ id: "top", items: expenseTop });
    const income = leaves.filter(c => c.kind === "income" && match(c) && !shown.has(c.id));
    if (income.length) sections.push({ id: "income", items: income });
    return sections;
  }

  function recentCategoryIds(ledger) {
    const ids = [];
    const txs = [...(ledger.transactions || [])].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0) || String(b.date).localeCompare(String(a.date)));
    for (const tx of txs) {
      if (ids.includes(tx.categoryId)) continue;
      const c = ledger.categories.find(x => x.id === tx.categoryId);
      if (!c || c.archived || c.isGroup) continue;
      ids.push(c.id);
      if (ids.length >= 5) break;
    }
    return ids;
  }

  function learnText(key, categoryId) {
    const name = catName(ledgerState(), categoryId);
    return t(`以后「${key}」都归为 ${name}`, `Always use ${name} for “${key}”`, `„${key}“ immer als ${name}`);
  }

  function categoryPicker({ value, kind, onPick, ledger, token, warn }) {
    const i = pickerBinds.push({ value: value || "", kind: kind || "", onPick, ledger, token: token || "" }) - 1;
    const label = value ? catName(ledger, value) : t("选择类别", "Choose category", "Kategorie wählen");
    return `<span class="money-picker${warn ? " is-uncat" : ""}" data-money-picker="${i}"><button type="button" class="money-picker-btn" data-picker-btn data-picker-token="${esc(token || "")}">${esc(label)}</button></span>`;
  }

  function bindCategoryPickers(scope) {
    scope.querySelectorAll("[data-picker-btn]").forEach(btn => btn.addEventListener("click", () => openBoundPicker(btn)));
  }

  function pickerPanel() {
    let el = document.getElementById("moneyPickerPanel");
    if (el) return el;
    el = document.createElement("div");
    el.id = "moneyPickerPanel";
    el.className = "money-picker-panel";
    el.hidden = true;
    el.innerHTML = `<input class="money-input" type="search" data-picker-search autocomplete="off"><div data-picker-list></div>`;
    document.body.appendChild(el);
    el.addEventListener("keydown", onPickerKey);
    el.querySelector("[data-picker-search]").addEventListener("input", e => {
      if (!pickerOpen) return;
      pickerOpen.query = e.target.value;
      pickerOpen.active = 0;
      paintPickerList();
    });
    document.addEventListener("pointerdown", e => {
      if (!pickerOpen) return;
      const panel = document.getElementById("moneyPickerPanel");
      if (panel?.contains(e.target) || pickerOpen.btn?.contains(e.target)) return;
      closeCategoryPicker(false);
    });
    return el;
  }

  function openBoundPicker(btn) {
    const spec = pickerBinds[Number(btn.closest("[data-money-picker]")?.dataset.moneyPicker)];
    if (!spec) return;
    closeCategoryPicker(false);
    pickerOpen = { btn, spec, query: "", active: 0, flat: [] };
    const panel = pickerPanel();
    panel.hidden = false;
    const input = panel.querySelector("[data-picker-search]");
    input.value = "";
    input.placeholder = t("搜索类别", "Search categories", "Kategorie suchen");
    input.setAttribute("aria-label", input.placeholder);
    paintPickerList();
    const wide = window.innerWidth >= 640;
    panel.classList.toggle("is-sheet", !wide);
    if (wide) {
      const r = btn.getBoundingClientRect();
      const width = 280;
      panel.style.width = `${width}px`;
      panel.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - width - 8))}px`;
      panel.style.top = `${r.bottom + 6}px`;
    } else {
      panel.style.width = "";
      panel.style.left = "";
      panel.style.top = "";
    }
    input.focus();
  }

  function paintPickerList() {
    if (!pickerOpen) return;
    const ledger = pickerOpen.spec.ledger || ledgerState();
    const sections = categoryPickerRows(ledger.categories, {
      query: pickerOpen.query, kind: pickerOpen.spec.kind, recentIds: recentCategoryIds(ledger),
    });
    const flat = [];
    const head = sec => {
      if (sec.id === "recent") return t("最近", "Recent", "Zuletzt");
      if (sec.id === "income") return t("收入", "Income", "Einnahmen");
      if (sec.label) return core().localizedCategoryName(sec.label, ctx.lang?.()) || sec.label.name;
      return t("其他", "Other", "Weitere");
    };
    const html = sections.map(sec => {
      const items = sec.items.map(c => {
        const idx = flat.push(c) - 1;
        const on = idx === pickerOpen.active ? " is-active" : "";
        return `<button type="button" class="money-picker-item${on}" data-picker-item="${idx}" style="--c:${catColor(ledger, c.id)}"><i class="money-dot"></i>${esc(core().localizedCategoryName(c, ctx.lang?.()) || c.name)}</button>`;
      }).join("");
      return `<div class="money-picker-sec"><div class="money-picker-head">${esc(head(sec))}</div>${items}</div>`;
    }).join("") || `<p class="money-hint">${esc(t("没有匹配的类别", "No matching category", "Keine passende Kategorie"))}</p>`;
    pickerOpen.flat = flat;
    const list = pickerPanel().querySelector("[data-picker-list]");
    list.innerHTML = html;
    list.querySelectorAll("[data-picker-item]").forEach(b => b.addEventListener("click", () => pickPicker(Number(b.dataset.pickerItem))));
    list.querySelector(".is-active")?.scrollIntoView({ block: "nearest" });
  }

  function pickPicker(i) {
    const c = pickerOpen?.flat?.[i];
    if (!c) return;
    const { btn, spec } = pickerOpen;
    btn.textContent = catName(spec.ledger || ledgerState(), c.id);
    const onPick = spec.onPick;
    closeCategoryPicker(true);
    onPick?.(c.id);
  }

  function onPickerKey(e) {
    if (!pickerOpen) return;
    const n = pickerOpen.flat?.length || 0;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeCategoryPicker(true); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!n) return;
      pickerOpen.active = (pickerOpen.active + (e.key === "ArrowDown" ? 1 : -1) + n) % n;
      paintPickerList();
      return;
    }
    if (e.key === "Enter") { e.preventDefault(); pickPicker(pickerOpen.active); }
  }

  function closeCategoryPicker(returnFocus) {
    const btn = pickerOpen?.btn;
    pickerOpen = null;
    const panel = document.getElementById("moneyPickerPanel");
    if (panel) panel.hidden = true;
    if (returnFocus && btn?.isConnected) btn.focus();
  }

  /** Checked rule copies its category onto other rows of the same merchant that the user has not set. */
  function applySameMerchantCategory(picks, sourceIndex) {
    const src = picks?.[sourceIndex] ?? picks?.[String(sourceIndex)];
    if (!src?.learn || !src.learnKey || !src.categoryId) return picks;
    const next = { ...picks };
    for (const [k, p] of Object.entries(picks)) {
      if (String(k) === String(sourceIndex) || !p || p.learn || p.userCat) continue;
      if (p.merchantKey && p.merchantKey === src.learnKey) next[k] = { ...p, categoryId: src.categoryId };
    }
    return next;
  }

  function mountImportSheet() {
    const imp = ui.import;
    if (!imp?.open || !ctx || !bank()) return;
    beginPickers();
    const B = bank();
    const ledger = ledgerState();
    const root_ = importSheetEl();
    const step = imp.step;
    const steps = [1, 2, 3].map(n => `<span class="money-import-step${n === step ? " is-on" : n < step ? " is-done" : ""}">${n}</span>`).join("");
    let body = "";
    let wide = false;
    if (step === 1) {
      const prompt = B.buildAiImportPrompt ? B.buildAiImportPrompt(ledger, { lang: ctx.lang?.() || "en" }) : "";
      const fileList = (imp.files || []).map((f, i) => `<li><span>${esc(f.name)}</span><button class="money-import-file-x" type="button" data-import-file-remove="${i}" aria-label="${esc(t("移除", "Remove", "Entfernen"))}">×</button></li>`).join("");
      body = `<p class="sub">${t("一次放入所有 CSV 或 Amex XLSX 账单，逐份确认账户，或粘贴 AI 整理的结果。", "Drop all CSV or Amex XLSX statements at once, confirm each account, or paste an AI result.", "Alle CSV- oder Amex-XLSX-Auszüge gemeinsam ablegen, Konten bestätigen oder ein KI-Ergebnis einfügen.")}</p>
        <div class="money-import-ai-actions">
          <button class="secondary-button" type="button" data-import-copy-prompt>${t("复制 AI 提示词", "Copy AI prompt", "KI-Prompt kopieren")}</button>
          ${imp.promptCopied ? `<span class="money-hint money-import-copied">${t("已复制", "Copied", "Kopiert")}</span>` : ""}
        </div>
        <details class="money-import-prompt" ${imp.aiPromptOpen ? "open" : ""}><summary>${t("查看提示词", "View prompt", "Prompt anzeigen")}</summary>
          <textarea class="money-textarea money-import-prompt-text" readonly rows="8">${esc(prompt)}</textarea>
        </details>
        <label class="money-import-drop"><input type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-import-file multiple hidden><span>${t("点选或拖入 CSV / XLSX 文件", "Tap or drop CSV / XLSX files", "CSV- / XLSX-Dateien wählen oder ablegen")}</span></label>
        ${fileList ? `<ul class="money-import-files">${fileList}</ul>` : ""}
        <label class="money-field"><span>${t("粘贴 AI 结果", "Paste AI result", "KI-Ergebnis einfügen")}</span>
          <textarea class="money-textarea" rows="5" data-import-paste placeholder="${esc(t("可含 ``` 代码块与 ROWS=/TOTAL= 行", "May include a ``` fence and ROWS=/TOTAL=", "Darf ```-Block und ROWS=/TOTAL= enthalten"))}">${esc(imp.pasteText || "")}</textarea>
        </label>
        <label class="money-toggle money-import-pending"><span>${t("跳过银行尚未入账的交易", "Skip pending rows", "Vorgemerkte überspringen")}</span><button class="money-switch" type="button" role="switch" aria-checked="${imp.skipPending}" data-import-skip-pending></button></label>`;
    } else if (step === 2 && imp.parsed) {
      const unsure = imp.parsed.presetId === "generic" || !mappingReady(imp.mapping);
      const cols = imp.parsed.columns || [];
      const colOpts = (sel, ix) => `<select class="money-select" data-map-field="${esc(sel)}">${`<option value="-1">${t("（不对应）", "(none)", "(keine)")}</option>`}${cols.map((c, i) => `<option value="${i}" ${i === ix ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>`;
      const sure = !unsure && !imp.mappingOpen;
      const preview = previewCells(imp.parsed, imp.mapping);
      body = `<p class="money-import-detect">${esc(t(`正在对应：${imp.mapLabel || ""}（${(imp.mapAt || 0) + 1}/${(imp.mapQueue || []).length || 1}）`, `Mapping: ${imp.mapLabel || ""} (${(imp.mapAt || 0) + 1}/${(imp.mapQueue || []).length || 1})`, `Zuordnung: ${imp.mapLabel || ""} (${(imp.mapAt || 0) + 1}/${(imp.mapQueue || []).length || 1})`))} · ${t("识别为：", "Detected as: ", "Erkannt als: ")}<strong>${esc(presetLabel(imp.parsed.presetId))}</strong></p>
        ${sure ? `<button class="money-link money-import-map-toggle" type="button" data-import-map-toggle>${t("列对应关系（已自动识别）", "Column mapping (auto-detected)", "Spaltenzuordnung (automatisch)")}</button>` : ""}
        <div class="money-import-map${sure ? " is-collapsed" : ""}" data-import-map-panel>
          <table class="money-import-table"><thead><tr>${IMPORT_FIELDS.map(f => `<th>${esc(fieldLabel(f))}<div>${colOpts(f, imp.mapping[f])}</div></th>`).join("")}</tr></thead>
          <tbody>${preview.map(row => `<tr>${row.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>
        </div>`;
      wide = true;
    } else if (step === 3 && imp.plan) {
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
      body = `<div class="money-import-summary">${chips.map(([k, label, n]) => `<span class="money-chip${k === "uncategorized" && n ? " money-chip-warn" : ""}" style="--c:var(--cat-${k === "uncategorized" && n ? "4" : "7"})">${esc(label)} <b>${n}</b></span>`).join("")}</div>`;
      if (!ledger.settings.ownerNames.length) body += `<label class="money-field"><span>${t("你的姓名（用于识别自己账户之间的转账）", "Your name (to recognise transfers between your own accounts)", "Dein Name (um Umbuchungen zwischen eigenen Konten zu erkennen)")}</span><input class="money-input" data-import-owner value="${esc(imp.ownerName)}" maxlength="80" autocomplete="name"></label>`;
      const proposals = [...new Map(imp.parsedFiles.filter(f => f.proposal).map(f => [f.proposal.id, f.proposal])).values()];
      const accountOptions = (selected) => (ledger.accounts || []).filter(a => !a.archived).map(a =>
        `<option value="${esc(a.id)}" ${a.id === selected ? "selected" : ""}>${esc(a.name)}</option>`).join("")
        + proposals.map(a => `<option value="${esc(a.id)}" ${a.id === selected ? "selected" : ""}>${esc(t(`新建账户：${a.name}`, `Create account: ${a.name}`, `Konto anlegen: ${a.name}`))}</option>`).join("");
      body += imp.parsedFiles.map((f, i) => `<label class="money-field"><span>${esc(f.name)} · ${esc(presetLabel(f.parsed.presetId))}</span><select class="money-select" data-import-account="${i}" aria-label="${esc(t(`${f.name} 的账户`, `Account for ${f.name}`, `Konto für ${f.name}`))}">${accountOptions(f.accountId)}</select></label>`).join("");
      for (const s of imp.sourceChecks || []) {
        body += `<p class="money-import-ai-check" data-import-rowcheck>${esc(t(
          `${s.name}：已解析 ${s.parsed} 行，合计 ${(s.total / 100).toFixed(2)}`,
          `${s.name}: parsed ${s.parsed} rows, total ${(s.total / 100).toFixed(2)}`,
          `${s.name}: ${s.parsed} Zeilen gelesen, Summe ${(s.total / 100).toFixed(2)}`,
        ))}</p>`;
        if (s.aiReport) {
          const mismatch = s.aiReport.rows !== s.parsed || s.aiReport.totalMinor !== s.total;
          body += `<p class="money-import-ai-check${mismatch ? " is-warn" : ""}">${esc(t(
            `AI 报告 ROWS=${s.aiReport.rows} TOTAL=${(s.aiReport.totalMinor / 100).toFixed(2)} · 实际解析 ${s.parsed} 行 / ${(s.total / 100).toFixed(2)}`,
            `AI reported ROWS=${s.aiReport.rows} TOTAL=${(s.aiReport.totalMinor / 100).toFixed(2)} · parsed ${s.parsed} rows / ${(s.total / 100).toFixed(2)}`,
            `KI meldet ROWS=${s.aiReport.rows} TOTAL=${(s.aiReport.totalMinor / 100).toFixed(2)} · geparst ${s.parsed} Zeilen / ${(s.total / 100).toFixed(2)}`,
          ))}</p>`;
        }
      }
      const byDay = new Map();
      const push = (item, kind) => {
        const d = item.row?.date || "";
        if (!byDay.has(d)) byDay.set(d, []);
        byDay.get(d).push({ item, kind });
      };
      (imp.plan.skipped || []).forEach(item => push(item, "skipped"));
      (imp.plan.matched || []).forEach(item => push(item, "matched"));
      (imp.plan.new || []).forEach(item => push(item, "new"));
      (imp.plan.possibleDuplicates || []).forEach(item => push(item, "duplicate"));
      const days = [...byDay.keys()].sort((a, b) => b.localeCompare(a));
      const reviewItem = ({ item, kind }) => {
        const pick = { include: kind !== "duplicate", ...imp.picks[item.index] };
        pick.categoryId ||= guessImportCategory(ledger, item.row);
        const row = item.row;
        const payee = row.payee || row.text || "—";
        const matched = kind === "matched";
        const skipped = kind === "skipped";
        const sug = pick.suggest && (imp.plan.suggestions || []).find(s => s.index === item.index);
        const include = skipped ? false : pick.include;
        const uncat = !skipped && (!pick.categoryId || ["other", "other-income"].includes(ledger.categories.find(c => c.id === pick.categoryId)?.defaultSlug));
        const learn = !skipped && pick.userCat && pick.learnKey
          ? `<label class="money-learn"><input type="checkbox" data-import-learn="${item.index}" ${pick.learn ? "checked" : ""}><span>${esc(learnText(pick.learnKey, pick.categoryId))}</span></label>`
          : "";
        return `<li class="money-import-row${uncat ? " is-uncategorized" : ""}" data-kind="${kind}" data-import-row="${item.index}">
          <label class="money-import-check">${skipped ? "" : `<input type="checkbox" data-import-pick="${item.index}" ${include ? "checked" : ""}>`}
          <span class="money-import-payee">${esc(payee)}</span>${row.sourceId ? `<span class="money-import-source">${esc(row.sourceId)}</span>` : ""}</label>
          <span class="money-num ${row.amountMinor > 0 ? "in" : ""}">${esc(money(row.amountMinor, row.currency))}</span>
          ${skipped ? `<span class="money-hint">${t("已跳过", "Skipped", "Übersprungen")}</span>` : categoryPicker({ value: pick.categoryId, kind: row.amountMinor > 0 ? "" : "expense", ledger, token: `imp-${item.index}`, warn: uncat, onPick: id => setImportCategory(item.index, id) })}
          ${learn}
          ${matched ? `<span class="money-import-merge">${t("合并到：", "Merges with: ", "Verknüpft mit: ")}${esc(txLabel(ledger, pick.mergeTxId || item.txId))}</span>` : ""}
          ${sug ? `<label class="money-import-suggest"><input type="checkbox" data-import-merge="${item.index}" ${pick.mergeTxId ? "checked" : ""}>${t("与手记合并：", "Merge with: ", "Zusammenführen mit: ")}${esc(txLabel(ledger, pick.mergeTxId || pick.suggestTxId))}</label>` : ""}
        </li>`;
      };
      const dayHtml = days.map(day => {
        const items = byDay.get(day);
        if (!items?.length) return "";
        return `<section class="money-day-group"><h4><span>${esc(dayLabel(day))}</span></h4><ul class="money-import-review">${items.map(reviewItem).join("")}</ul></section>`;
      }).join("");
      const pairSide = row => row ? `<span class="money-import-pair-side"><span class="money-import-payee">${esc(row.payee || row.text || "—")}</span> <span class="money-num ${row.amountMinor > 0 ? "in" : ""}">${esc(money(row.amountMinor, row.currency))}</span> <span class="money-import-source">${esc(row.sourceId || "")}</span></span>` : "";
      const transferEntries = (imp.plan.transfers || []).map((tr, i) => ({ tr, i }));
      const offsetEntries = transferEntries.filter(e => e.tr.kind === "withinFile" || e.tr.kind === "ledger");
      const ownEntries = transferEntries.filter(e => e.tr.kind === "possible-own");
      const offsetHtml = offsetEntries.length ? `<section class="money-day-group"><h4>${t("内部抵消", "Internal offsets", "Interne Verrechnung")}</h4><p class="money-hint">${t("已勾选的两边都不计入收支。取消勾选则两笔都按普通收入或支出导入。", "Checked pairs stay out of income and expense. Uncheck to import both rows as normal income or expense.", "Angehakte Paare zählen nicht als Einnahme oder Ausgabe. Ohne Haken werden beide Zeilen normal gebucht.")}</p><ul class="money-import-review">${offsetEntries.map(({ tr, i }) => {
        const sides = tr.kind === "ledger"
          ? `${pairSide(tr.row)} ↔ <span class="money-import-source">${esc(txLabel(ledger, tr.txId))}</span>`
          : `${pairSide(tr.rowA)} ↔ ${pairSide(tr.rowB)}`;
        return `<li class="money-import-row"><label class="money-import-check"><input type="checkbox" data-import-transfer="${i}" ${imp.transferPicks[i] ? "checked" : ""}><span class="money-import-pair">${sides}</span></label></li>`;
      }).join("")}</ul></section>` : "";
      const ownHtml = ownEntries.length ? `<section class="money-day-group"><h4>${t("可能是自己账户转账", "Possibly own transfer", "Möglicherweise eigene Umbuchung")}</h4><p class="money-hint">${t("已勾选的记为转账。取消勾选则按普通收支导入。", "Checked rows import as transfers. Uncheck to import them as normal income or expense.", "Angehakte Zeilen werden als Umbuchung gebucht. Ohne Haken als normale Einnahme oder Ausgabe.")}</p><ul class="money-import-review">${ownEntries.map(({ tr, i }) => `<li class="money-import-row"><label class="money-import-check"><input type="checkbox" data-import-transfer="${i}" ${imp.transferPicks[i] ? "checked" : ""}><span>${esc(tr.row?.payee || tr.row?.text || tr.row?.note || "—")} · ${esc(money(tr.row?.amountMinor, tr.row?.currency))}</span>${tr.row?.sourceId ? `<span class="money-import-source">${esc(tr.row.sourceId)}</span>` : ""}</label></li>`).join("")}</ul></section>` : "";
      const unreadHtml = unread.length
        ? `<section class="money-day-group"><h4>${t("无法读取", "Unreadable", "Nicht lesbar")}</h4><ul class="money-import-review">${unread.map(u => `<li class="money-import-row"><span class="money-import-payee">${esc(u.raw || "")}</span>${u.source ? `<span class="money-import-source">${esc(u.source)}</span>` : ""}</li>`).join("")}</ul></section>`
        : "";
      body += offsetHtml + ownHtml + dayHtml + unreadHtml;
      wide = true;
    }
    root_.innerHTML = `<div class="money-scrim" data-close-import></div>
      <div class="money-sheet${wide ? " money-sheet-wide" : ""}" role="dialog" aria-modal="true" aria-labelledby="moneyImportTitle">
        <div class="money-import-steps" aria-hidden="true">${steps}</div>
        <h3 id="moneyImportTitle">${t("导入银行账单", "Import bank statement", "Kontoauszug importieren")}</h3>
        ${body}
        <p class="money-error" data-import-error role="alert">${esc(imp.error || "")}</p>
        <div class="money-sheet-actions">
          ${step > 1 ? `<button class="secondary-button" type="button" data-import-back>${t("上一步", "Back", "Zurück")}</button>` : `<button class="secondary-button" type="button" data-close-import>${t("取消", "Cancel", "Abbrechen")}</button>`}
          ${step < 3
            ? `<button class="primary-button" type="button" data-import-next>${step === 2 && imp.mapAt >= (imp.mapQueue.length || 1) - 1 ? t("查看预览", "Review", "Vorschau") : t("下一步", "Next", "Weiter")}</button>`
            : `<button class="primary-button" type="button" data-import-commit>${t(`导入 ${importCommitCount()} 笔`, `Import ${importCommitCount()} entries`, `${importCommitCount()} Buchungen importieren`)}</button>`}
        </div>
      </div>`;
    bindImportSheet(root_, ledger);
    bindCategoryPickers(root_);
    requestAnimationFrame(() => root_.classList.add("money-open"));
  }
  function refreshImportPickerLabels() {
    const imp = ui.import;
    if (!imp) return;
    for (const [k, p] of Object.entries(imp.picks || {})) {
      const btn = document.querySelector(`[data-picker-token="imp-${k}"]`);
      if (btn && p.categoryId) btn.textContent = catName(ledgerState(), p.categoryId);
    }
  }

  function setImportCategory(ix, categoryId) {
    const imp = ui.import;
    const pick = imp?.picks?.[ix];
    if (!pick) return;
    pick.categoryId = categoryId;
    pick.userCat = true;
    const item = [...(imp.plan?.new || []), ...(imp.plan?.matched || []), ...(imp.plan?.possibleDuplicates || [])].find(x => x.index === ix);
    pick.learnKey = core().merchantKey(importRowNote(item?.row || {}));
    pick.merchantKey = pick.learnKey || pick.merchantKey;
    const li = document.querySelector(`[data-import-row="${ix}"]`);
    if (!li || !pick.learnKey) return;
    let lab = li.querySelector(".money-learn");
    if (!lab) {
      lab = document.createElement("label");
      lab.className = "money-learn";
      lab.innerHTML = `<input type="checkbox" data-import-learn="${ix}"><span></span>`;
      li.appendChild(lab);
      lab.querySelector("input").addEventListener("change", () => toggleImportLearn(ix, lab.querySelector("input").checked));
    }
    lab.querySelector("span").textContent = learnText(pick.learnKey, categoryId);
    if (pick.learn) toggleImportLearn(ix, true);
  }

  function toggleImportLearn(ix, checked) {
    const imp = ui.import;
    const pick = imp?.picks?.[ix];
    if (!pick) return;
    pick.learn = checked;
    if (!checked) return;
    imp.picks = applySameMerchantCategory(imp.picks, ix);
    refreshImportPickerLabels();
  }

  function bindImportSheet(root_, ledger) {
    const imp = ui.import;
    const B = bank();
    root_.querySelectorAll("[data-close-import]").forEach(b => b.addEventListener("click", closeImportWizard));
    root_.addEventListener("keydown", e => { if (e.key === "Escape") closeImportWizard(); });
    root_.querySelectorAll("[data-import-file-remove]").forEach(b => b.addEventListener("click", () => {
      imp.files.splice(Number(b.dataset.importFileRemove), 1);
      mountImportSheet();
    }));
    root_.querySelector("[data-import-back]")?.addEventListener("click", () => {
      imp.error = "";
      if (imp.step === 3) {
        if (imp.mapQueue.length) { imp.mapAt = imp.mapQueue.length - 1; showMapFile(); imp.step = 2; }
        else imp.step = 1;
      } else if (imp.step === 2 && imp.mapAt > 0) {
        imp.mapAt -= 1;
        showMapFile();
      } else imp.step = 1;
      mountImportSheet();
    });
    root_.querySelector("[data-import-copy-prompt]")?.addEventListener("click", async () => {
      const text = B.buildAiImportPrompt?.(ledgerState(), { lang: ctx.lang?.() || "en" }) || "";
      imp.promptCopied = await copyImportPrompt(text);
      mountImportSheet();
    });
    root_.querySelector(".money-import-prompt")?.addEventListener("toggle", e => { imp.aiPromptOpen = e.currentTarget.open; });
    root_.querySelector("[data-import-paste]")?.addEventListener("input", e => { imp.pasteText = e.target.value; imp.error = ""; });
    root_.querySelector("[data-import-map-toggle]")?.addEventListener("click", () => {
      imp.mappingOpen = !imp.mappingOpen;
      root_.querySelector("[data-import-map-panel]")?.classList.toggle("is-collapsed", !imp.mappingOpen);
    });
    root_.querySelector("[data-import-skip-pending]")?.addEventListener("click", e => {
      imp.skipPending = !imp.skipPending;
      e.currentTarget.setAttribute("aria-checked", imp.skipPending ? "true" : "false");
    });
    root_.querySelectorAll("[data-map-field]").forEach(sel => sel.addEventListener("change", () => {
      const f = sel.dataset.mapField;
      const v = Number(sel.value);
      imp.mapping[f] = v >= 0 ? v : -1;
      imp.parsed.presetId = "generic";
    }));
    root_.querySelectorAll("[data-import-account]").forEach(select => select.addEventListener("change", () => {
      imp.parsedFiles[Number(select.dataset.importAccount)].accountId = select.value;
      rebuildImportPlan();
      mountImportSheet();
    }));
    root_.querySelector("[data-import-owner]")?.addEventListener("change", e => {
      imp.ownerName = e.target.value.trim();
      const picks = imp.picks;
      rebuildImportPlan();
      Object.assign(imp.picks, picks);
      mountImportSheet();
    });
    const fileInput = root_.querySelector("[data-import-file]");
    const ingestFiles = list => {
      const files = [...(list || [])].filter(Boolean);
      if (!files.length) return;
      const entries = files.map(file => ({ name: file.name, bytes: null, error: false }));
      imp.files.push(...entries);
      files.forEach((file, i) => {
        const reader = new FileReader();
        reader.onload = () => { entries[i].bytes = new Uint8Array(reader.result); if (ui.import === imp) mountImportSheet(); };
        reader.onerror = reader.onabort = () => { entries[i].error = true; if (ui.import === imp) mountImportSheet(); };
        reader.readAsArrayBuffer(file);
      });
      mountImportSheet();
    };
    fileInput?.addEventListener("change", () => { ingestFiles(fileInput.files); fileInput.value = ""; });
    const drop = root_.querySelector(".money-import-drop");
    drop?.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("is-drag"); });
    drop?.addEventListener("dragleave", () => drop.classList.remove("is-drag"));
    drop?.addEventListener("drop", e => { e.preventDefault(); drop.classList.remove("is-drag"); ingestFiles(e.dataTransfer?.files); });
    root_.querySelector("[data-import-next]")?.addEventListener("click", async () => {
      imp.error = "";
      const B = bank();
      if (imp.step === 1) {
        if (!imp.files.length && !imp.pasteText?.trim()) {
          imp.error = t("请选择 CSV / XLSX 或粘贴 AI 结果", "Choose CSV / XLSX or paste AI output", "CSV / XLSX wählen oder KI-Ergebnis einfügen");
          mountImportSheet();
          return;
        }
        if (imp.files.some(f => f.error)) {
          imp.error = t("文件读取失败，请移除后重新选择", "File reading failed. Remove the file and select it again.", "Datei nicht lesbar. Bitte entfernen und erneut wählen.");
          mountImportSheet();
          return;
        }
        if (imp.files.some(f => !f.bytes)) {
          imp.error = t("文件还在读取", "Still reading the files", "Dateien werden noch gelesen");
          mountImportSheet();
          return;
        }
        imp.parsedFiles = [];
        imp.pasteParsed = null;
        const pushParsed = (name, sourceId, parsed) => {
          if (!parsed.unified && parsed.headerIndex < 0) return name;
          if (parsed.unified && sourceId === "ai") { imp.pasteParsed = parsed; return ""; }
          const suggestion = B.suggestAccount(ledgerState(), parsed, imp.parsedFiles.map(f => f.proposal).filter(Boolean));
          imp.parsedFiles.push({
            name, sourceId, parsed, ...suggestion,
            mapping: { ...(parsed.guessedMapping || {}) },
            needsMap: parsed.presetId === "generic",
          });
          return "";
        };
        const nextButton = root_.querySelector("[data-import-next]");
        nextButton.disabled = true;
        try {
          for (const [i, f] of imp.files.entries()) {
            const parsed = await B.parseFile(f.bytes, f.name);
            if (ui.import !== imp) return;
            const bad = pushParsed(f.name, `file:${i}:${f.name}`, parsed);
            if (bad) throw new Error("header");
          }
        } catch {
          if (ui.import !== imp) return;
          imp.error = t("无法读取账单。请使用含日期和金额列的 CSV，或未加密的 Amex XLSX（首个工作表）。", "Cannot read statement. Use CSV with date and amount columns, or an unencrypted Amex XLSX (first sheet).", "Auszug nicht lesbar. CSV mit Datum und Betrag oder unverschlüsselte Amex-XLSX (erstes Blatt) verwenden.");
          mountImportSheet();
          return;
        }
        if (imp.pasteText?.trim()) {
          const bad = pushParsed(t("AI 粘贴", "AI paste", "KI-Einfügen"), "ai", B.parseStatement(imp.pasteText));
          if (bad) {
            imp.error = t("粘贴内容无法识别表头", "Could not find a header in the pasted text", "Keine Kopfzeile im eingefügten Text");
            mountImportSheet();
            return;
          }
        }
        if (!ledgerState().settings.ownerNames.length && !imp.ownerName) {
          imp.ownerName = imp.parsedFiles.find(f => f.parsed.meta?.ownerName)?.parsed.meta.ownerName || "";
        }
        imp.mapQueue = imp.parsedFiles.filter(f => f.needsMap);
        imp.mapAt = 0;
        if (imp.mapQueue.length) { showMapFile(); imp.step = 2; }
        else { rebuildImportPlan(); imp.step = 3; }
      } else if (imp.step === 2) {
        if (!mappingReady(imp.mapping)) { imp.error = t("请至少指定日期和金额列", "Map at least date and amount", "Mindestens Datum und Betrag zuordnen"); mountImportSheet(); return; }
        imp.mapAt += 1;
        if (imp.mapAt < imp.mapQueue.length) showMapFile();
        else { rebuildImportPlan(); imp.step = 3; }
      }
      mountImportSheet();
    });
    const refreshCommitLabel = () => {
      const btn = root_.querySelector("[data-import-commit]");
      if (!btn) return;
      const n = importCommitCount();
      btn.textContent = t(`导入 ${n} 笔`, `Import ${n} entries`, `${n} Buchungen importieren`);
    };
    root_.querySelectorAll("[data-import-pick]").forEach(box => box.addEventListener("change", () => {
      const ix = Number(box.dataset.importPick);
      if (imp.picks[ix]) imp.picks[ix].include = box.checked;
      refreshCommitLabel();
    }));
    root_.querySelectorAll("[data-import-learn]").forEach(box => box.addEventListener("change", () => {
      toggleImportLearn(Number(box.dataset.importLearn), box.checked);
    }));
    root_.querySelectorAll("[data-import-merge]").forEach(box => box.addEventListener("change", () => {
      const ix = Number(box.dataset.importMerge);
      const sug = (imp.plan.suggestions || []).find(s => s.index === ix);
      if (!imp.picks[ix]) return;
      if (box.checked) {
        imp.picks[ix].mergeTxId = sug?.candidates?.[0]?.txId || sug?.candidates?.[0] || imp.picks[ix].suggestTxId;
        imp.picks[ix].include = false;
      } else {
        imp.picks[ix].mergeTxId = "";
        imp.picks[ix].include = true;
      }
      refreshCommitLabel();
    }));
    root_.querySelectorAll("[data-import-transfer]").forEach(box => box.addEventListener("change", () => {
      imp.transferPicks[Number(box.dataset.importTransfer)] = box.checked;
      refreshCommitLabel();
    }));
    // Any failure here must be visible: a quota error once made this button silently do nothing.
    root_.querySelector("[data-import-commit]")?.addEventListener("click", () => {
      try { runImportCommit(); }
      catch (error) {
        console.error("Life Ledger: import failed", error);
        ctx.toast?.(t(`导入出错：${error?.message || error}`, `Import failed: ${error?.message || error}`, `Import fehlgeschlagen: ${error?.message || error}`));
      }
    });
    const runImportCommit = () => {
      const B = bank();
      const plan = imp.plan;
      const picks = imp.picks;
      const newIndices = (plan.new || []).filter(n => picks[n.index]?.include && !picks[n.index]?.mergeTxId).map(n => n.index);
      const duplicateIndices = (plan.possibleDuplicates || []).filter(d => picks[d.index]?.include).map(d => d.index);
      const merges = {};
      (plan.matched || []).forEach(m => {
        if (picks[m.index]?.include === false) return;
        merges[m.index] = m.txId;
      });
      (plan.new || []).concat(plan.suggestions || []).forEach(item => {
        const mid = picks[item.index]?.mergeTxId;
        if (mid) merges[item.index] = mid;
      });
      const transfers = [];
      const possibleOwnIndices = [];
      const categoryOverrides = {};
      Object.entries(picks).forEach(([ix, p]) => { if (p?.categoryId && p.userCat) categoryOverrides[Number(ix)] = p.categoryId; });
      (plan.transfers || []).forEach((tr, i) => {
        if (!imp.transferPicks[i]) return;
        if (tr.kind === "possible-own") possibleOwnIndices.push(tr.txId || tr.index);
        else if (tr.kind === "withinFile") transfers.push({ rowAIndex: tr.rowA?._index, rowBIndex: tr.rowB?._index });
        else if (tr.kind === "ledger") transfers.push({ rowIndex: tr.rowIndex, ledgerTxId: tr.txId });
      });
      const out = B.commitImport(ledgerState(), plan, {
        accountId: imp.accountId || defaultAccountId(ledgerState()), includeNew: true, newIndices, duplicateIndices, merges, transfers,
        possibleOwnIndices, categoryOverrides, ownerName: imp.ownerName,
        accounts: [...new Map(imp.parsedFiles.filter(f => f.proposal && imp.parsedFiles.some(p => p.accountId === f.proposal.id)).map(f => [f.proposal.id, f.proposal])).values()],
      });
      let next = out.ledger;
      const batchId = out.batchId;
      const applyCat = item => {
        const pick = picks[item.index];
        if (!pick?.categoryId) return;
        const fp = item.fingerprint || B.fingerprint(item.row);
        const tx = next.transactions.find(x => x.importBatchId === batchId && x.bankFingerprint === fp);
        if (tx && tx.categoryId !== pick.categoryId) {
          const u = core().updateTransaction(next, tx.id, { categoryId: pick.categoryId });
          if (u?.ledger) next = u.ledger;
        }
      };
      (plan.new || []).filter(n => newIndices.includes(n.index)).forEach(applyCat);
      (plan.possibleDuplicates || []).filter(d => duplicateIndices.includes(d.index)).forEach(applyCat);
      const learned = new Set();
      Object.values(picks).forEach(p => {
        if (!p?.learn || !p.categoryId || !p.learnKey || learned.has(p.learnKey)) return;
        learned.add(p.learnKey);
        next = core().learnCategoryRule(next, p.learnKey, p.categoryId);
      });
      commit(next);
      const n = (out.ledger.meta.importBatches?.find(b => b.id === batchId)?.newTxIds?.length || 0)
        + (out.ledger.meta.importBatches?.find(b => b.id === batchId)?.merges?.length || 0);
      const batch = next.meta.importBatches?.find(b => b.id === batchId);
      const importedIds = new Set([...(batch?.newTxIds || []), ...(batch?.merges || []).map(m => m.txId)]);
      const latest = next.transactions.filter(tx => importedIds.has(tx.id)).map(tx => tx.date).sort().pop() || "";
      ui.importSummary = { n, batchId };
      closeImportWizard();
      if (latest && !latest.startsWith(nav.month)) nav.setMonth(latest.slice(0, 7));
      else render();
      Promise.resolve().then(autoTidy);
      ctx.toast?.(t(`已导入 ${n} 笔`, `Imported ${n} entries`, `${n} Buchungen importiert`), {
        actionLabel: t("撤销", "Undo", "Rückgängig"),
        onAction: () => {
          const undone = B.undoImport(ledgerState(), batchId);
          if (undone.undone) { commit(undone.ledger); render(); ctx.toast?.(t("已撤销导入", "Import undone", "Import rückgängig")); }
        },
      });
    };
  }

  /* ---------- quick-entry sheet ---------- */
  function sheetEl() {
    let el = document.getElementById("moneySheetRoot");
    if (!el) {
      el = document.createElement("div");
      el.id = "moneySheetRoot";
      document.body.appendChild(el);
    }
    return el;
  }

  function setEntryCategory(id, user) {
    const form = document.querySelector("#moneySheetRoot form");
    if (!form) return;
    form.elements.category.value = id || "";
    const btn = form.querySelector("[data-picker-btn]");
    if (btn) btn.textContent = id ? catName(ledgerState(), id) : t("选择类别", "Choose category", "Kategorie wählen");
    const guessEl = form.parentElement.querySelector("[data-guess]");
    const lab = form.querySelector("[data-learn]");
    if (!user) return;
    ui.catTouched = true;
    if (guessEl) guessEl.textContent = "";
    const key = core().merchantKey(form.elements.note.value);
    if (!lab) return;
    if (!key || !id) { lab.hidden = true; return; }
    lab.hidden = false;
    lab.querySelector("span").textContent = learnText(key, id);
  }

  function openSheet() {
    closeImportWizard();
    ui.catSheet = null;
    ui.sheetHost = "entry";
    const ledger = ledgerState();
    const today = ctx.iso(new Date());
    const day = today.startsWith(nav.month) ? today : (ui.pickedDay || `${nav.month}-01`);
    ui.sheet = { currency: ledger.settings.defaultCurrency, date: day, fx: null };
    ui.catTouched = false;
    const s = ledger.settings;
    const accounts = ledger.accounts.filter(a => !a.archived);
    beginPickers();
    const root_ = sheetEl();
    root_.innerHTML = `<div class="money-scrim" data-close-sheet></div>
      <div class="money-sheet" role="dialog" aria-modal="true" aria-labelledby="moneySheetTitle">
        <h3 id="moneySheetTitle">${t("记一笔", "Add entry", "Neuer Eintrag")}</h3>
        <p class="sub">${t("类别会根据备注自动猜一个，你可以改。", "The category is guessed from the note — change it anytime.", "Die Kategorie wird aus der Notiz erraten – jederzeit änderbar.")}</p>
        <form class="money-sheet-form" novalidate>
          <div class="money-entry ${s.perEntryCurrency ? "" : "no-cur"}">
            ${s.perEntryCurrency ? `<label><span>${t("币种", "Currency", "Währung")}</span><select name="currency">${CURRENCIES.map(c => `<option ${c === s.defaultCurrency ? "selected" : ""}>${c}</option>`).join("")}</select></label>` : ""}
            <label class="amount"><span>${t("金额", "Amount", "Betrag")}</span><input name="amount" inputmode="decimal" autocomplete="off" placeholder="0,00" required></label>
            <label><span>${t("类别", "Category", "Kategorie")}</span><input type="hidden" name="category" value="">${categoryPicker({ value: "", kind: "", ledger, onPick: id => setEntryCategory(id, true) })}</label>
          </div>
          <p class="money-guess" data-guess></p>
          <label class="money-learn" data-learn hidden><input type="checkbox"><span></span></label>
          <label class="money-field"><span>${t("备注", "Note", "Notiz")}</span><input name="note" autocomplete="off" placeholder="${esc(t("例如 Rewe、房租、咖啡", "e.g. Rewe, rent, coffee", "z. B. Rewe, Miete, Kaffee"))}"></label>
          <div class="money-entry-row">
            <label class="money-field"><span>${t("日期", "Date", "Datum")}</span><input name="date" type="date" value="${esc(day)}" max="${esc(today)}"></label>
            ${accounts.length > 1 ? `<label class="money-field"><span>${t("账户", "Account", "Konto")}</span><select name="account">${accounts.map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join("")}</select></label>` : ""}
          </div>
          <div class="money-fxline" data-fx hidden>
            <span data-fx-text></span>
            <label><span>${t("手动汇率", "Manual rate", "Kurs manuell")}</span><input name="rate" inputmode="decimal" autocomplete="off" placeholder="—"></label>
          </div>
          <p class="money-error" data-error role="alert"></p>
          <div class="money-sheet-actions">
            <button class="secondary-button" type="button" data-close-sheet>${t("取消", "Cancel", "Abbrechen")}</button>
            <button class="primary-button" type="submit">${t("保存", "Save", "Speichern")}</button>
          </div>
        </form>
      </div>`;
    const form = root_.querySelector("form");
    bindCategoryPickers(root_);
    const note = form.elements.note;
    const guessEl = root_.querySelector("[data-guess]");
    const updateGuess = () => {
      if (ui.catTouched) {
        const lab = form.querySelector("[data-learn]");
        const key = core().merchantKey(note.value);
        if (lab && !lab.hidden) {
          if (!key) lab.hidden = true;
          else lab.querySelector("span").textContent = learnText(key, form.elements.category.value);
        }
        return;
      }
      const g = core().guessCategory(ledgerState(), note.value);
      setEntryCategory(g.categoryId || "", false);
      guessEl.innerHTML = g.source === "none" ? "" : `${g.source === "rule" ? t("按你以前的选择", "From your earlier choice", "Aus deiner früheren Wahl") : t("按关键词猜测", "Guessed from keyword", "Aus Stichwort geraten")}${t("：", ": ", ": ")}<b>${esc(catName(ledgerState(), g.categoryId))}</b>`;
    };
    note.addEventListener("input", updateGuess);
    const refreshFx = () => updateFxLine(form);
    form.elements.currency?.addEventListener("change", refreshFx);
    form.elements.date.addEventListener("change", refreshFx);
    form.elements.amount.addEventListener("input", () => { if (ui.sheet.fx) renderFxText(form); });
    form.elements.rate.addEventListener("input", () => renderFxText(form));
    root_.querySelectorAll("[data-close-sheet]").forEach(b => b.addEventListener("click", closeSheet));
    form.addEventListener("submit", e => { e.preventDefault(); saveSheet(form); });
    root_.onkeydown = e => {
      if (e.key !== "Escape") return;
      if (pickerOpen) { closeCategoryPicker(true); return; }
      closeSheet();
    };
    requestAnimationFrame(() => {
      root_.classList.add("money-open");
      form.elements.amount.focus();
    });
  }

  function closeSheet() {
    if (ui.sheetHost === "cats") return;
    cancelAi();
    closeCategoryPicker(false);
    const el = document.getElementById("moneySheetRoot");
    if (!el) return;
    el.classList.remove("money-open");
    ui.sheet = null;
    const keepSettings = ui.sheetHost === "settings";
    ui.sheetHost = "";
    ui.editTxId = "";
    ui.editRecId = "";
    if (!keepSettings) ui.showSettings = false;
    setTimeout(() => { if (!ui.sheetHost) el.innerHTML = ""; }, 220);
    document.querySelector("#ledgerView [data-money-add]")?.focus();
  }

  function openSettingsSheet() {
    closeImportWizard();
    ui.sheetHost = "settings";
    ui.showSettings = true;
    const ledger = ledgerState();
    const root_ = sheetEl();
    root_.innerHTML = `<div class="money-scrim" data-close-sheet></div>
      <div class="money-sheet money-sheet--settings money-sheet--ios" role="dialog" aria-modal="true" aria-labelledby="moneySettingsTitle">
        <header class="money-sheet-head"><h3 id="moneySettingsTitle">${t("设置", "Settings", "Einstellungen")}</h3>
        <button class="icon-button" type="button" data-close-sheet aria-label="${esc(t("关闭", "Close", "Schließen"))}">×</button></header>
        ${settingsHtml(ledger)}
      </div>`;
    root_.querySelectorAll("[data-close-sheet]").forEach(b => b.addEventListener("click", closeSheet));
    bind(root_, ledger);
    bindAiSettings(root_);
    requestAnimationFrame(() => root_.classList.add("money-open"));
  }

  async function lookupRate(currency, iso) {
    const ledger = ledgerState();
    const target = ledger.settings.defaultCurrency;
    const reqDate = core().fxRequestDate(iso);
    const cache = ledger.meta.fxCache || {};
    const exact = cache[`${currency}:${reqDate}`];
    if (exact) return { rate: exact, rateDate: reqDate, source: "ecb" };
    if (ledger.settings.autoFx && root.fetch) {
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 5000);
        const res = await fetch(fxUrl(currency, iso, target), { signal: ctl.signal });
        clearTimeout(timer);
        if (res.ok) {
          const body = await res.json();
          const rate = Number(body?.rates?.[target]);
          if (rate > 0) {
            const date = body.date || reqDate;
            const next = ledgerState();
            next.meta.fxCache[`${currency}:${date}`] = rate;
            if (date !== reqDate) next.meta.fxCache[`${currency}:${reqDate}`] = rate;
            commit(next);
            return { rate, rateDate: date, source: "ecb" };
          }
        }
      } catch { /* offline → cached estimate below */ }
    }
    return core().cachedFxRate(ledgerState().meta.fxCache, currency, reqDate);
  }

  async function updateFxLine(form) {
    const cur = form.elements.currency?.value || ledgerState().settings.defaultCurrency;
    const box = form.querySelector("[data-fx]");
    ui.sheet.currency = cur;
    if (cur === ledgerState().settings.defaultCurrency) { box.hidden = true; ui.sheet.fx = null; return; }
    box.hidden = false;
    form.querySelector("[data-fx-text]").textContent = t("正在获取汇率…", "Fetching rate…", "Kurs wird geladen …");
    const asked = `${cur}:${form.elements.date.value}`;
    ui.sheet.fxKey = asked;
    const fx = await lookupRate(cur, form.elements.date.value);
    if (!ui.sheet || ui.sheet.fxKey !== asked) return;
    ui.sheet.fx = fx;
    renderFxText(form);
  }

  function manualRate(form) {
    const v = Number(String(form.elements.rate.value || "").replace(",", "."));
    return v > 0 ? v : 0;
  }

  function renderFxText(form) {
    const text = form.querySelector("[data-fx-text]");
    if (!text || !ui.sheet) return;
    const target = ledgerState().settings.defaultCurrency;
    const manual = manualRate(form);
    const fx = manual ? { rate: manual, source: "manual", rateDate: form.elements.date.value } : ui.sheet.fx;
    if (!fx) { text.textContent = t("没有可用汇率，请手动填写。", "No rate available — enter one manually.", "Kein Kurs verfügbar – bitte manuell eintragen."); return; }
    const amt = core().parseMoneyInput(form.elements.amount.value);
    const src = { ecb: t("欧洲央行", "ECB", "EZB"), estimate: t("估算", "estimate", "Schätzung"), manual: t("手动", "manual", "manuell") }[fx.source] || fx.source;
    text.textContent = `1 ${ui.sheet.currency} = ${fx.rate.toFixed(4)} ${target} · ${src} · ${dayLabel(fx.rateDate, false)}${amt ? ` → ${money(Math.round(amt * fx.rate), target)}` : ""}`;
  }

  function openEditSheet(txId) {
    closeImportWizard();
    const ledger = ledgerState();
    const tx = ledger.transactions.find(x => x.id === txId);
    if (!tx) return;
    ui.editTxId = txId;
    ui.sheetHost = "edit";
    ui.catSheet = null;
    const s = ledger.settings;
    const accounts = ledger.accounts.filter(a => !a.archived);
    const amountDisplay = (Math.abs(tx.originalCurrency ? tx.originalAmountMinor : tx.amountMinor) / 100).toFixed(2).replace(".", ",");
    beginPickers();
    const root_ = sheetEl();
    root_.innerHTML = `<div class="money-scrim" data-close-sheet></div>
      <div class="money-sheet" role="dialog" aria-modal="true" aria-labelledby="moneyEditTitle" tabindex="-1">
        <h3 id="moneyEditTitle">${iconButton(ledger, tx.note, tx.categoryId)} ${t("编辑记录", "Edit entry", "Eintrag bearbeiten")}</h3>
        <form class="money-sheet-form" data-edit-form novalidate>
          <label class="money-field"><span>${t("金额", "Amount", "Betrag")}</span><input name="amount" inputmode="decimal" value="${esc(amountDisplay)}" required></label>
          <label class="money-field"><span>${t("日期", "Date", "Datum")}</span><input name="date" type="date" value="${esc(tx.date)}"></label>
          <label class="money-field"><span>${t("备注", "Note", "Notiz")}</span><input name="note" value="${esc(tx.note || "")}"></label>
          <label class="money-field"><span>${t("显示名称", "Display name", "Anzeigename")}</span><input name="merchantName" maxlength="60" value="${esc(merchantOf(ledger, tx.note, tx.categoryId, tx.source === "import", tx.displayName).name)}"></label>
          <label class="money-field"><span>${t("类别", "Category", "Kategorie")}</span><input type="hidden" name="category" value="${esc(tx.categoryId)}">${categoryPicker({ value: tx.categoryId, kind: "", ledger, onPick: id => { const f = root_.querySelector("form"); if (f) { f.elements.category.value = id || ""; f.querySelector("[data-category-reason]")?.remove(); } } })}</label>
          ${tx.categoryReason ? `<p class="sub" data-category-reason>${esc(t("自动：", "Auto: ", "Automatisch: ") + categoryReasonText(tx.categoryReason))}</p>` : ""}
          ${s.perEntryCurrency ? `<label class="money-field"><span>${t("币种", "Currency", "Währung")}</span><select name="currency">${CURRENCIES.map(c => `<option ${(tx.originalCurrency || tx.currency) === c ? "selected" : ""}>${c}</option>`).join("")}</select></label>` : ""}
          ${accounts.length > 1 ? `<label class="money-field"><span>${t("账户", "Account", "Konto")}</span><select name="account">${accounts.map(a => `<option value="${esc(a.id)}" ${a.id === tx.accountId ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select></label>` : ""}
          <p class="money-error" data-error role="alert"></p>
          <div class="money-sheet-actions">
            <button class="secondary-button" type="button" data-edit-delete>${t("删除", "Delete", "Löschen")}</button>
            <button class="secondary-button" type="button" data-close-sheet>${t("取消", "Cancel", "Abbrechen")}</button>
            <button class="primary-button" type="submit">${t("保存", "Save", "Speichern")}</button>
          </div>
        </form>
      </div>`;
    bindCategoryPickers(root_);
    bindIconPickers(root_);
    const form = root_.querySelector("form");
    root_.querySelectorAll("[data-close-sheet]").forEach(b => b.addEventListener("click", closeSheet));
    form.addEventListener("submit", e => { e.preventDefault(); saveEditSheet(form, tx); });
    root_.querySelector("[data-edit-delete]")?.addEventListener("click", () => {
      const snap = core().removeTransaction(ledgerState(), tx.id);
      if (!snap) return;
      commit(snap.ledger);
      closeSheet();
      ctx.toast?.(t("已删除", "Deleted", "Gelöscht"), { actionLabel: t("撤销", "Undo", "Rückgängig"), onAction: () => { commit(core().restoreTransaction(ledgerState(), snap.removed, snap.index)); render(); } });
      render();
    });
    // Same Escape contract as the entry sheet; focus moves into the dialog so the key reaches it.
    root_.onkeydown = e => {
      if (e.key !== "Escape") return;
      if (pickerOpen) { closeCategoryPicker(true); return; }
      closeSheet();
    };
    root_.querySelector(".money-sheet").focus(); // dialog, not the amount field: no keyboard pop-up on phones
    requestAnimationFrame(() => root_.classList.add("money-open"));
  }

  function saveEditSheet(form, tx) {
    const err = form.querySelector("[data-error]");
    const token = core().parseAmountToken(form.elements.amount.value);
    if (token == null) { err.textContent = t("请输入金额", "Enter an amount", "Betrag eingeben"); return; }
    const categoryId = form.elements.category.value || tx.categoryId;
    const cat = ledgerState().categories.find(c => c.id === categoryId);
    const wasRefund = tx.amountMinor > 0 && ledgerState().categories.some(c => c.id === tx.categoryId && c.kind === "expense");
    const amountMinor = tx.transfer ? Math.sign(tx.amountMinor) * Math.abs(token)
      : cat?.kind === "income" || wasRefund ? Math.abs(token) : -Math.abs(token);
    const res = core().updateTransaction(ledgerState(), tx.id, {
      amountMinor, date: form.elements.date.value || tx.date, note: form.elements.note.value.trim(), categoryId,
      accountId: form.elements.account?.value || tx.accountId,
      ...(form.elements.merchantName.value.trim() !== form.elements.merchantName.defaultValue ? { merchantName: form.elements.merchantName.value } : {}),
    }, { lang: ctx.lang?.() });
    if (!res) { err.textContent = t("保存失败", "Could not save", "Speichern fehlgeschlagen"); return; }
    commit(res.ledger);
    closeSheet();
    ctx.toast?.(t("已更新", "Updated", "Aktualisiert"));
    render();
  }

  // Subscriptions / fixed costs come from bank data: the sheet shows facts (payee, amount, every payment), no editing.
  function payeeOf(tx) {
    const note = (tx?.note || "").trim();
    return note.includes(" — ") ? note.split(" — ")[0].trim() : "";
  }

  function openRecurringSheet(recId) {
    closeImportWizard();
    const ledger = ledgerState();
    const rec = core().subscriptionSources(ledger).find(r => r.id === recId);
    if (!rec) return;
    ui.sheetHost = "recurring";
    const today = ctx.iso(new Date());
    const posted = ledger.transactions
      // Match the same merchant/currency/amount; category alone must never link unrelated payments.
      .filter(tx => !tx.transfer && tx.amountMinor < 0 && (core().fixedSourceForTx(ledger, tx)?.id === rec.id))
      .sort((x, y) => y.date.localeCompare(x.date));
    const weekly = rec.cadence === "weekly";
    const perYear = weekly ? -rec.amountMinor * 52 : -rec.amountMinor * 12;
    const paidTotal = posted.reduce((sum, tx) => sum - tx.amountMinor, 0);
    const payee = rec.payee || posted.map(payeeOf).find(Boolean) || "";
    const account = ledger.accounts.find(x => x.id === (posted[0]?.accountId || rec.accountId))?.name || "";
    const row = (label, value) => value ? `<div class="money-ios-row"><span class="money-ios-label">${esc(label)}</span><span class="money-ios-control money-num">${esc(value)}</span></div>` : "";
    const root_ = sheetEl();
    root_.innerHTML = `<div class="money-scrim" data-close-sheet></div>
      <div class="money-sheet money-sheet--ios money-sheet--rec" role="dialog" aria-modal="true" aria-labelledby="moneyRecTitle">
        <header class="money-sheet-head"><div><h3 id="moneyRecTitle">${iconButton(ledger, rec.note || rec.label, rec.categoryId)} ${esc(merchantOf(ledger, rec.label || rec.note, rec.categoryId).name || catName(ledger, rec.categoryId))}</h3>
          <p class="money-rec-amount money-num">${esc(money(-rec.amountMinor, rec.currency))}<small> / ${weekly ? t("周", "week", "Woche") : t("月", "month", "Monat")}</small></p></div>
        <button class="icon-button" type="button" data-close-sheet aria-label="${esc(t("关闭", "Close", "Schließen"))}">×</button></header>
        <div class="money-ios-body">
          <div class="money-ios-card">
            ${row(t("收款方", "Paid to", "Empfänger"), payee || t("账单里未写明", "Not on the statement", "Nicht im Auszug"))}
            ${row(t("类别", "Category", "Kategorie"), catName(ledger, rec.categoryId))}
            ${row(t("扣款账户", "From account", "Vom Konto"), account)}
            ${row(t("下次扣款", "Next payment", "Nächste Zahlung"), dayLabel(nextDue(rec, today), false))}
            ${row(t("一年合计", "Per year", "Pro Jahr"), money(perYear, rec.currency, 0))}
          </div>
          <div>
            <p class="money-ios-cap">${esc(posted.length
              ? t(`实际扣款 · ${posted.length} 次 · 共 ${money(paidTotal, rec.currency)}`, `Payments · ${posted.length} · ${money(paidTotal, rec.currency)} in total`, `Zahlungen · ${posted.length} · insgesamt ${money(paidTotal, rec.currency)}`)
              : t("实际扣款", "Payments", "Zahlungen"))}</p>
            <div class="money-ios-card">${posted.length
              ? `<ul class="money-rows money-rec-posted">${posted.map(tx => `<li class="money-ios-row"><span class="money-ios-label">${esc(dayLabel(tx.date, false))}<small>${esc(core().cleanNote(tx.note))}</small></span><span class="money-ios-control money-num">${esc(money(-tx.amountMinor, tx.currency))}</span></li>`).join("")}</ul>`
              : `<p class="money-ios-empty">${t("账单里还没有这笔扣款。", "No payment on your statements yet.", "Noch keine Zahlung in deinen Auszügen.")}</p>`}</div>
          </div>
          <button type="button" class="money-link money-rec-remove" data-rec-delete>${t("这不是固定开销", "Not a fixed cost", "Keine Fixkosten")}</button>
        </div>
      </div>`;
    root_.querySelectorAll("[data-close-sheet]").forEach(btn => btn.addEventListener("click", closeSheet));
    bindIconPickers(root_);
    root_.querySelector("[data-rec-delete]")?.addEventListener("click", () => {
      const before = ledgerState();
      const index = before.recurring.findIndex(r => r.id === rec.id);
      const saved = before.settings.subscriptionSources.find(s => s.id === rec.id);
      const next = core().configureMoneySource(before, { kind: "subscription", id: rec.id, remove: true });
      if (!next) return;
      commit(next); closeSheet();
      ctx.toast?.(t("已移出固定开销", "Removed from fixed costs", "Aus Fixkosten entfernt"), {
        actionLabel: t("撤销", "Undo", "Rückgängig"), onAction: () => {
          const restored = index >= 0 ? core().restoreRecurringTemplate(ledgerState(), rec, index) : ledgerState();
          if (saved && !restored.settings.subscriptionSources.some(s => s.id === saved.id)) restored.settings.subscriptionSources.push(saved);
          restored.meta.dismissedRecurringKeys = restored.meta.dismissedRecurringKeys.filter(key => key !== core().subscriptionKey(rec));
          commit(restored); render();
        },
      });
      render();
    });
    requestAnimationFrame(() => root_.classList.add("money-open"));
  }

  function addRecurringFromCandidate(key) {
    const ledger = ledgerState();
    const cand = core().detectRecurringCandidates(ledger, { months: 3, today: ctx.iso(new Date()) }).find(c => c.id === key);
    if (!cand) return;
    const next = core().configureMoneySource(ledger, { kind: "subscription", transactionId: cand.transactionIds.at(-1) });
    if (!next) return;
    commit(next);
    render();
    ctx.toast?.(t("已确认固定项目", "Recurring item confirmed", "Wiederkehrender Posten bestätigt"));
  }

  function saveSheet(form) {
    const err = form.querySelector("[data-error]");
    let ledger = ledgerState();
    const amt = core().parseMoneyInput(form.elements.amount.value);
    if (!amt) { err.textContent = t("请输入金额", "Enter an amount", "Betrag eingeben"); form.elements.amount.focus(); return; }
    let categoryId = form.elements.category.value;
    if (!categoryId) {
      categoryId = ledger.categories.find(c => c.kind === "expense" && !c.archived && !c.isGroup && c.defaultSlug === "other")?.id
        || ledger.categories.find(c => c.kind === "expense" && !c.archived && !c.isGroup && /^(other|sonstiges|其他)$/i.test(c.name))?.id
        || ledger.categories.find(c => c.kind === "expense" && !c.archived && !c.isGroup)?.id || "";
    }
    const cat = ledger.categories.find(c => c.id === categoryId);
    if (!cat || cat.isGroup) { err.textContent = t("请选择类别", "Pick a category", "Kategorie wählen"); return; }
    if (!ledger.accounts.some(a => !a.archived)) ledger = core().normalize(ledger);
    const accountId = form.elements.account?.value || ledger.accounts.find(a => !a.archived)?.id;
    const note = form.elements.note.value.trim();
    let draft = {
      accountId, categoryId, note, date: form.elements.date.value || ctx.iso(new Date()),
      amountMinor: cat.kind === "income" ? amt : -amt,
      currency: form.elements.currency?.value || ledger.settings.defaultCurrency,
      source: "manual",
      categoryReason: ui.catTouched ? "" : (core().guessCategory(ledger, note, cat.kind === "income" ? amt : -amt).categoryReason || "fallback: no matching category rule"),
    };
    if (draft.currency !== ledger.settings.defaultCurrency) {
      const manual = manualRate(form);
      const fx = manual ? { rate: manual, source: "manual", rateDate: draft.date } : ui.sheet?.fx;
      if (!fx) { err.textContent = t("没有汇率：请联网或手动填写汇率。", "No rate: go online or enter one.", "Kein Kurs: online gehen oder manuell eintragen."); form.elements.rate.focus(); return; }
      draft = core().foreignEntryDraft(draft, fx, ledger.settings.defaultCurrency);
    }
    try {
      ({ ledger } = core().addTransaction(ledger, draft, { lang: ctx.lang?.() }));
    } catch {
      err.textContent = t("保存失败，请检查输入", "Could not save — check the fields", "Speichern fehlgeschlagen");
      return;
    }
    const learnOn = form.querySelector("[data-learn] input")?.checked;
    if (note && (!ui.catTouched || learnOn)) ledger = core().learnCategoryRule(ledger, note, categoryId);
    commit(ledger);
    closeSheet();
    ctx.toast?.(t("已记一笔", "Entry saved", "Eintrag gespeichert"));
    if (!draft.date.startsWith(nav.month)) nav.setMonth(draft.date.slice(0, 7));
    else render();
  }

  /* ---------- category manager ---------- */
  function editLabel(edit) {
    const code = String(ctx.lang?.() || "en").slice(0, 2);
    if (code === "zh") return edit.nameZh || edit.name || "";
    if (code === "de") return edit.nameDe || edit.name || "";
    return edit.name || "";
  }

  function catRow(ledger, c) {
    const fixed = ledger.settings.fixedCategoryIds.includes(c.id) ? `<small>${t("固定", "Fixed", "Fix")}</small>` : "";
    return `<button type="button" class="money-manage-row" data-cat-edit="${esc(c.id)}" style="--c:${catColor(ledger, c.id)}"><i class="money-dot"></i><span>${esc(catName(ledger, c.id))}</span>${fixed}<span aria-hidden="true">›</span></button>`;
  }

  function catListHtml(ledger) {
    const leaves = ledger.categories.filter(c => !c.isGroup && !c.archived);
    const archived = ledger.categories.filter(c => !c.isGroup && c.archived);
    const used = new Set();
    let blocks = "";
    for (const g of ledger.categories.filter(c => c.isGroup && !c.archived)) {
      const kids = leaves.filter(c => c.parentId === g.id);
      kids.forEach(c => used.add(c.id));
      if (!kids.length) continue;
      blocks += `<h4 class="money-picker-head">${esc(catName(ledger, g.id))}</h4>${kids.map(c => catRow(ledger, c)).join("")}`;
    }
    const rest = leaves.filter(c => !used.has(c.id));
    if (rest.length) blocks += `<h4 class="money-picker-head">${t("其他", "Other", "Weitere")}</h4>${rest.map(c => catRow(ledger, c)).join("")}`;
    if (archived.length) blocks += `<h4 class="money-picker-head">${t("已归档", "Archived", "Archiviert")}</h4>${archived.map(c => catRow(ledger, c)).join("")}`;
    const hints = Object.entries(ledger.meta.noteCategoryHints || {});
    const rules = hints.length
      ? `<ul class="money-rules">${hints.map(([key, id]) => `<li><span class="money-rule-key">${esc(key)}</span>${categoryPicker({ value: id, kind: "", ledger, onPick: catId => { const l = ledgerState(); l.meta.noteCategoryHints[key] = catId; commit(l); renderCatSheet(); } })}<button class="money-del" type="button" data-rule-del="${esc(key)}" aria-label="${esc(t("删除规则", "Delete rule", "Regel löschen"))}">×</button></li>`).join("")}</ul>`
      : `<p class="money-hint">${t("还没有规则。改类别时可以勾选记住商户。", "No rules yet. Tick the box when you re-categorise.", "Noch keine Regeln. Beim Ändern ankreuzen.")}</p>`;
    return `<h3>${t("类别", "Categories", "Kategorien")}</h3>
      <div class="money-manage-list">${blocks}</div>
      <button class="secondary-button" type="button" data-cat-new>＋ ${t("新类别", "New category", "Neue Kategorie")}</button>
      <h4 class="money-picker-head">${t("自动归类规则", "Rules", "Regeln")}</h4>
      ${rules}
      <div class="money-sheet-actions"><button class="secondary-button" type="button" data-close-cats>${t("完成", "Done", "Fertig")}</button></div>`;
  }

  function catEditorHtml(ledger, edit) {
    const groups = ledger.categories.filter(c => c.isGroup && !c.archived);
    const used = edit.id && core().categoryUsed(ledger, edit.id);
    const colors = [1, 2, 3, 4, 5, 6, 7, 8];
    return `<button class="money-link" type="button" data-cat-back>‹ ${t("类别", "Categories", "Kategorien")}</button>
      <h3>${edit.id ? t("编辑类别", "Edit category", "Kategorie") : t("新类别", "New category", "Neue Kategorie")}</h3>
      <form class="money-sheet-form" data-cat-form>
        <label class="money-field"><span>${t("名称", "Name", "Name")}</span><input class="money-input" name="name" required value="${esc(editLabel(edit))}"></label>
        <div class="money-colors" role="group" aria-label="${esc(t("颜色", "Colour", "Farbe"))}">${colors.map(n => `<button type="button" class="money-color${edit.color === `cat-${n}` ? " is-on" : ""}" data-cat-color="cat-${n}" style="--c:var(--cat-${n})" aria-pressed="${edit.color === `cat-${n}` ? "true" : "false"}"></button>`).join("")}</div>
        ${edit.kind === "income" ? "" : `<label class="money-field"><span>${t("分组", "Group", "Gruppe")}</span>
          <select class="money-select" name="parent"><option value="">${t("无", "None", "Keine")}</option>${groups.map(g => `<option value="${esc(g.id)}" ${g.id === edit.parentId ? "selected" : ""}>${esc(catName(ledger, g.id))}</option>`).join("")}</select>
        </label>`}
        <label class="money-toggle"><span>${t("固定开销", "Fixed cost", "Fixkosten")}</span><button class="money-switch" type="button" role="switch" aria-checked="${edit.fixed ? "true" : "false"}" data-cat-fixed></button></label>
        <p class="money-hint">${t("固定开销不计入每日图和可变预算。", "Fixed costs stay out of the daily chart and the variable budget.", "Fixkosten zählen nicht zum Tagesdiagramm und zum variablen Budget.")}</p>
        <p class="money-error" data-cat-error role="alert"></p>
        <div class="money-sheet-actions">
          ${edit.id ? `<button class="secondary-button" type="button" data-cat-archive>${edit.archived ? t("恢复", "Unarchive", "Wiederherstellen") : t("归档", "Archive", "Archivieren")}</button>` : ""}
          ${edit.id && !used ? `<button class="secondary-button" type="button" data-cat-delete>${t("删除", "Delete", "Löschen")}</button>` : ""}
          <button class="primary-button" type="submit">${t("保存", "Save", "Speichern")}</button>
        </div>
      </form>`;
  }

  function renderCatSheet() {
    if (!ui.catSheet || !ctx) return;
    beginPickers();
    ui.sheetHost = "cats";
    ui.sheet = null;
    const ledger = ledgerState();
    const root_ = sheetEl();
    const edit = ui.catSheet.edit;
    root_.innerHTML = `<div class="money-scrim" data-close-cats></div><div class="money-sheet" role="dialog" aria-modal="true">${edit ? catEditorHtml(ledger, edit) : catListHtml(ledger)}</div>`;
    bindCategoryPickers(root_);
    root_.querySelectorAll("[data-close-cats]").forEach(b => b.addEventListener("click", closeCategorySheet));
    root_.querySelector("[data-cat-new]")?.addEventListener("click", () => {
      const g = ledger.categories.find(c => c.isGroup && !c.archived);
      ui.catSheet.edit = { id: "", name: "", color: "cat-6", parentId: g?.id || "", fixed: false, archived: false };
      renderCatSheet();
      root_.querySelector("[name=name]")?.focus();
    });
    root_.querySelectorAll("[data-cat-edit]").forEach(b => b.addEventListener("click", () => {
      const c = ledger.categories.find(x => x.id === b.dataset.catEdit);
      if (!c || c.isGroup) return;
      ui.catSheet.edit = { id: c.id, name: c.name, nameZh: c.nameZh || "", nameDe: c.nameDe || "", kind: c.kind, color: /^cat-[1-8]$/.test(c.color) ? c.color : "cat-6", parentId: c.parentId || "", fixed: ledger.settings.fixedCategoryIds.includes(c.id), archived: c.archived === true };
      renderCatSheet();
    }));
    root_.querySelector("[data-cat-back]")?.addEventListener("click", () => { ui.catSheet.edit = null; renderCatSheet(); });
    root_.querySelectorAll("[data-cat-color]").forEach(b => b.addEventListener("click", () => {
      const typed = root_.querySelector("[name=name]")?.value;
      const code = String(ctx.lang?.() || "en").slice(0, 2);
      if (typed != null) {
        if (!ui.catSheet.edit.id || code === "en") ui.catSheet.edit.name = typed;
        else if (code === "zh") ui.catSheet.edit.nameZh = typed;
        else ui.catSheet.edit.nameDe = typed;
      }
      ui.catSheet.edit.color = b.dataset.catColor;
      renderCatSheet();
    }));
    root_.querySelector("[data-cat-fixed]")?.addEventListener("click", e => {
      ui.catSheet.edit.fixed = !ui.catSheet.edit.fixed;
      e.currentTarget.setAttribute("aria-checked", ui.catSheet.edit.fixed ? "true" : "false");
    });
    root_.querySelector("[data-cat-form]")?.addEventListener("submit", e => { e.preventDefault(); saveCatEditor(e.target); });
    root_.querySelector("[data-cat-archive]")?.addEventListener("click", () => {
      ui.catSheet.edit.archived = !ui.catSheet.edit.archived;
      const form = root_.querySelector("[data-cat-form]");
      if (form) saveCatEditor(form);
    });
    root_.querySelector("[data-cat-delete]")?.addEventListener("click", () => {
      const next = core().deleteCategory(ledgerState(), ui.catSheet.edit.id);
      if (!next) return;
      commit(next);
      ui.catSheet.edit = null;
      render();
      renderCatSheet();
    });
    root_.querySelectorAll("[data-rule-del]").forEach(b => b.addEventListener("click", () => {
      commit(core().forgetCategoryRule(ledgerState(), b.dataset.ruleDel));
      renderCatSheet();
    }));
    root_.onkeydown = e => {
      if (e.key !== "Escape") return;
      if (pickerOpen) { closeCategoryPicker(true); return; }
      if (ui.catSheet?.edit) { ui.catSheet.edit = null; renderCatSheet(); return; }
      closeCategorySheet();
    };
    requestAnimationFrame(() => root_.classList.add("money-open"));
  }

  function saveCatEditor(form) {
    const edit = ui.catSheet?.edit;
    if (!edit) return;
    const text = form.elements.name.value.trim();
    const err = form.querySelector("[data-cat-error]");
    if (!text) { if (err) err.textContent = t("请填写名称", "Enter a name", "Name eingeben"); return; }
    edit.parentId = form.elements.parent?.value || "";
    const code = String(ctx.lang?.() || "en").slice(0, 2);
    const draft = { id: edit.id, name: edit.name || text, color: edit.color, parentId: edit.parentId, kind: "expense", archived: edit.archived === true };
    if (!edit.id || code === "en") draft.name = text;
    else if (code === "zh") draft.nameZh = text;
    else if (code === "de") draft.nameDe = text;
    const res = core().upsertCategory(ledgerState(), draft);
    if (!res?.category) { if (err) err.textContent = t("无法保存", "Could not save", "Speichern fehlgeschlagen"); return; }
    const set = new Set(res.ledger.settings.fixedCategoryIds);
    if (edit.fixed) set.add(res.category.id); else set.delete(res.category.id);
    res.ledger.settings.fixedCategoryIds = [...set];
    commit(res.ledger);
    ui.catSheet.edit = null;
    render();
    renderCatSheet();
  }

  function openCategorySheet() {
    closeImportWizard();
    closeCategoryPicker(false);
    ui.sheet = null;
    ui.catSheet = { edit: null };
    ui.sheetHost = "cats";
    renderCatSheet();
  }

  function closeCategorySheet() {
    closeCategoryPicker(false);
    ui.catSheet = null;
    ui.sheetHost = "";
    const el = document.getElementById("moneySheetRoot");
    if (!el) return;
    el.classList.remove("money-open");
    setTimeout(() => { if (!ui.sheetHost) el.innerHTML = ""; }, 220);
    document.querySelector("[data-open-categories]")?.focus();
  }

  /* ---------- events ---------- */
  function bind(host, ledger) {
    host.querySelectorAll("[data-month]").forEach(b => b.addEventListener("click", () => {
      const d = Number(b.dataset.month);
      const today = ctx.iso(new Date()).slice(0, 7);
      ui.drill = ""; ui.chartDrill = ""; ui.pickedDay = ""; ui.listKind = "";
      nav.setMonth(d === 0 ? today : core().shiftYm(nav.month, d));
    }));
    host.querySelectorAll("[data-category-mode]").forEach(b => b.addEventListener("click", () => setCategoryMode(b.dataset.categoryMode, host)));
    const strip = host.querySelector(".money-history-months");
    if (strip) root.LifeLedgerInteraction.afterRender(() => {
      if (!strip.isConnected) return;
      const cur = strip.querySelector('[aria-current="true"]');
      const left = cur ? cur.offsetLeft - strip.clientWidth / 2 : strip.scrollWidth;
      return () => { strip.scrollLeft = left; };
    });
    host.querySelector("[data-history-range]")?.addEventListener("change", e => {
      try { root.localStorage?.setItem(HISTORY_YEAR_KEY, e.target.value); } catch {}
      render();
    });
    host.querySelectorAll("[data-history-month]").forEach(b => b.addEventListener("click", () => {
      ui.drill = ""; ui.chartDrill = ""; ui.pickedDay = ""; ui.listKind = "";
      nav.setMonth(b.dataset.historyMonth);
    }));
    host.querySelectorAll("[data-money-add]").forEach(b => b.addEventListener("click", openSheet));
    host.querySelectorAll("[data-money-import]").forEach(b => b.addEventListener("click", () => openImportWizard()));
    host.querySelectorAll("[data-import-undo]").forEach(b => b.addEventListener("click", () => {
      const B = bank();
      if (!B) return;
      const res = B.undoImport(ledgerState(), b.dataset.importUndo);
      if (res.undone) {
        ui.importSummary = null;
        commit(res.ledger);
        ctx.toast?.(t("已撤销该次导入", "That import was undone", "Import rückgängig gemacht"));
        render();
      }
    }));
    host.querySelectorAll("[data-money-review]").forEach(b => b.addEventListener("click", () => { ui.reviewApply = null; ui.reviewEarlier = false; openReviewSheet(); }));
    host.querySelectorAll("[data-source-toggle], [data-source-remove]").forEach(b => b.addEventListener("click", () => {
      const next = core().configureMoneySource(ledgerState(), { kind: b.dataset.sourceKind, id: b.dataset.sourceId, merchantKey: b.dataset.sourceKey, currency: b.dataset.sourceCurrency,
        transactionId: b.dataset.sourceTx, remove: b.hasAttribute("data-source-remove"), enabled: b.getAttribute("aria-checked") !== "true" });
      if (next) { commit(next); render(); openSettingsSheet(); }
    }));
    host.querySelector("[data-source-form]")?.addEventListener("submit", e => {
      e.preventDefault();
      const select = e.target.elements.transaction;
      const next = core().configureMoneySource(ledgerState(), { kind: select.selectedOptions[0]?.dataset.kind, transactionId: select.value });
      if (next) { commit(next); render(); openSettingsSheet(); }
    });
    host.querySelectorAll("[data-money-settings]").forEach(b => b.addEventListener("click", () => openSettingsSheet()));
    host.querySelector("[data-money-list-more]")?.addEventListener("click", () => { ui.listExpanded = true; render(); });
    host.querySelectorAll("[data-drill]").forEach(b => b.addEventListener("click", e => {
      if (e.target.closest("[data-chart-drill]")) return;

      ui.listKind = ui.categoryMode === "income" ? "income" : "expense";
      ui.drill = b.dataset.drill;
      ui.scrollList = window.matchMedia("(max-width: 650px)").matches;
      render();
    }));
    host.querySelectorAll("[data-chart-drill]").forEach(b => b.addEventListener("click", e => {
      e.stopPropagation();
      ui.chartDrill = b.dataset.chartDrill;
      const cat = ledger.categories.find(c => c.id === ui.chartDrill);
      if (cat?.isGroup && !ui.drill) ui.drill = ui.chartDrill;
      render();
    }));
    host.querySelector("[data-chart-drill-back]")?.addEventListener("click", () => { ui.chartDrill = ""; render(); });
    host.querySelectorAll("[data-list-kind]").forEach(el => {
      const hit = () => {
        setCategoryMode(el.dataset.listKind, host);
      };
      el.addEventListener("click", hit);
      el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); hit(); } });
    });
    host.querySelectorAll("[data-money-account]").forEach(button => button.addEventListener("click", () => {
      const id = button.dataset.moneyAccount;
      if (!id) ui.accountIds = null;
      else {
        const ids = new Set(ui.accountIds || []);
        if (ids.has(id)) ids.delete(id); else ids.add(id);
        ui.accountIds = ids.size ? [...ids] : null;
      }
      try { root.localStorage?.setItem(ACCOUNT_FILTER_KEY, JSON.stringify(ui.accountIds)); } catch { /* private mode: keep session choice */ }
      render();
    }));
    host.querySelector("[data-filter-open]")?.addEventListener("click", () => { ui.filterOpen = !ui.filterOpen; render(); });
    host.querySelector("[data-filter-close]")?.addEventListener("click", () => { ui.filterOpen = false; render(); });
    host.querySelectorAll("[data-chip-clear]").forEach(b => b.addEventListener("click", () => {
      const chips = listFilterChips(ledgerState());
      chips.find(c => c.key === b.dataset.chipClear)?.clear?.();
      render();
    }));
    host.querySelectorAll("[data-tx-row]").forEach(row => {
      const open = () => openEditSheet(row.dataset.id);
      row.addEventListener("click", open);
      row.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    });
    bindIconPickers(host);
    host.querySelectorAll("[data-fixed-tx]").forEach(b => b.addEventListener("click", () => openEditSheet(b.dataset.fixedTx)));
    host.querySelectorAll("[data-recurring-id]").forEach(b => b.addEventListener("click", () => openRecurringSheet(b.dataset.recurringId)));
    host.querySelectorAll("[data-recurring-move]").forEach(button => button.addEventListener("click", () => {
      const stored = ledgerState();
      const item = [...core().subscriptionSources(stored), ...core().detectRecurringCandidates(stored, { months: 3, today: ctx.iso(new Date()) })].find(r => r.id === button.dataset.recurringMove);
      if (!item) return;
      commit(core().setRecurringGroup(stored, item, button.dataset.recurringGroup));
      render();
      document.querySelector(`[data-recurring-move="${CSS.escape(item.id)}"]`)?.focus();
    }));
    host.querySelectorAll("[data-cand-add]").forEach(b => b.addEventListener("click", () => addRecurringFromCandidate(b.dataset.candAdd)));
    host.querySelectorAll("[data-cand-dismiss]").forEach(b => b.addEventListener("click", () => {
      const l = ledgerState();
      const set = new Set(l.meta.dismissedRecurringKeys || []);
      set.add(b.dataset.candDismiss);
      l.meta.dismissedRecurringKeys = [...set];
      commit(l);
      render();
    }));
    host.querySelector("[data-settings-add-account]")?.addEventListener("click", () => {
      ui.settingsAddAccount = true;
      if (ui.showSettings) openSettingsSheet();
      else render();
    });
    host.querySelector("[data-open-categories]")?.addEventListener("click", openCategorySheet);
    host.querySelectorAll("[data-filter]").forEach(el => {
      const ev = el.tagName === "INPUT" ? "input" : "change";
      el.addEventListener(ev, () => {
        ui.filters[el.dataset.filter] = el.value;
        if (ev === "input") {
          clearTimeout(bind.searchTimer);
          bind.searchTimer = setTimeout(() => { render(); const s = document.querySelector("#ledgerView [data-filter=search]"); s?.focus(); s?.setSelectionRange(s.value.length, s.value.length); }, 180);
        } else render();
      });
    });
    const setSetting = (key, value) => { const l = ledgerState(); l.settings[key] = value; commit(l); if (ui.showSettings) openSettingsSheet(); else render(); };
    host.querySelectorAll("[data-setting-toggle]").forEach(b => b.addEventListener("click", () => setSetting(b.dataset.settingToggle, !ledgerState().settings[b.dataset.settingToggle])));
    host.querySelector("[data-setting=defaultCurrency]")?.addEventListener("change", e => setSetting("defaultCurrency", e.target.value));
    host.querySelector("[data-setting=monthlyBudgetMinor]")?.addEventListener("change", e => setSetting("monthlyBudgetMinor", core().parseMoneyInput(e.target.value) || 0));
    host.querySelector("[data-setting=ownerNames]")?.addEventListener("change", e => setSetting("ownerNames", e.target.value.split(/[,，]/).map(s => s.trim()).filter(Boolean)));
    host.querySelector("[data-account-form]")?.addEventListener("submit", e => {
      e.preventDefault();
      const f = e.target;
      const name = f.elements.name.value.trim();
      if (!name) return;
      const l = ledgerState();
      l.accounts.push({ id: core().createId(), name: name.slice(0, 60), currency: l.settings.defaultCurrency, kind: f.elements.kind.value, icon: "wallet", color: "sage", archived: false, openingBalanceMinor: 0, openingDate: "" });
      commit(core().normalize(l));
      ui.settingsAddAccount = false;
      if (ui.showSettings) openSettingsSheet(); else render();
    });
  }

  let resizeBound = false;
  function render(host_, ctx_, nav_) {
    return core().withReadCache(() => renderBody(host_, ctx_, nav_));
  }

  function renderBody(host_, ctx_, nav_) {
    if (ctx_) ctx = ctx_;
    if (nav_) nav = nav_;
    const host = host_ || document.querySelector("#ledgerView .ledger-page");
    if (!host || !ctx || !nav) return false;
    const storedLedger = ledgerState();
    const ledger = core().scopeMoneyAccounts(storedLedger, selectedAccounts(storedLedger));
    const ym = nav.month;
    const today = ctx.iso(new Date());
    if ((nav.day || "") !== appliedNavDay) {
      appliedNavDay = nav.day || "";
      ui.pickedDay = appliedNavDay;
    }
    const mm = core().moneyMonth(ledger, ym, { today });
    const prev = core().moneyMonth(ledger, core().shiftYm(ym, -1), { today });
    const history = core().moneyHistory(ledger, historyYear());
    if (ui.drill && ui.categoryMode !== "income") {
      const drillCat = ledger.categories.find(c => c.id === ui.drill);
      const leafHit = mm.categories.some(c => c.categoryId === ui.drill);
      const groupHit = drillCat?.isGroup && core().categoryFilterIds(ledger, ui.drill);
      const groupRows = groupHit ? core().filterMoneyRows(ledger, ym, { categoryId: ui.drill }).flatMap(g => g.rows).length : 0;
      if (!drillCat || (!leafHit && !groupRows)) ui.drill = "";
    }
    if (ui.chartDrill && !ledger.categories.find(c => c.id === ui.chartDrill && c.isGroup)) ui.chartDrill = "";
    disposeCharts();
    host.classList.add("money-page");
    host.innerHTML = `${headerHtml(ym, ym >= today.slice(0, 7))}
      ${accountFilterHtml(storedLedger)}
      ${reviewEntryHtml(storedLedger)}
      <div class="money-dashboard">
        <div class="money-dashboard-main">
          ${overviewHtml(ledger, mm, prev, ym, storedLedger)}
          ${historyHtml(ledger, history)}
          ${listHtml(ledger, ym)}
        </div>
        <aside class="money-dashboard-side">
          ${categoriesHtml(ledger, mm)}
          ${fixedHtml(ledger, mm.fixedCosts)}
        </aside>
      </div>`;
    bind(host, ledger);
    // Donuts draw right after the page paints: ECharts' first init/setOption cost ~100 ms (4x CPU)
    // and blocked the switch. They animate in anyway, so one frame later is not visible.
    const drawToken = ++chartDrawToken;
    if (root.echarts) root.requestAnimationFrame(() => root.setTimeout(() => {
      if (drawToken === chartDrawToken && host.isConnected && host.closest?.(".view.active") !== null) drawCharts(host, ledger, mm);
    }, 0));
    if (ui.scrollList) {
      ui.scrollList = false;
      requestAnimationFrame(() => document.getElementById("moneyListCard")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
    root.dispatchEvent?.(new CustomEvent("money-rendered"));
    root.LifeLedgerViewHeaders?.mountViewArt?.("ledger");
    if (ui.import?.open) mountImportSheet();
    if (!resizeBound) {
      resizeBound = true;
      root.addEventListener?.("resize", () => Object.values(charts).forEach(c => c?.resize?.()));
    }
    bindFilterEscape();
    return true;
  }

  function bindFilterEscape() {
    if (escapeBound) return;
    escapeBound = true;
    document.addEventListener("keydown", e => {
      if (e.key !== "Escape") return;
      if (pickerOpen) return;
      if (ui.import?.open) {
        e.preventDefault();
        closeImportWizard();
        return;
      }
      if (document.body.dataset.activeView !== "ledger") return;
      if (ui.sheetHost) return;
      const active = listFilterChips(ledgerState()).length || ui.filters.search || ui.filterOpen;
      if (!active) return;
      e.preventDefault();
      ui.drill = "";

      ui.chartDrill = "";
      ui.pickedDay = "";
      ui.listKind = "";
      ui.filterOpen = false;
      ui.filters = { categoryId: "", currency: "", source: "", search: "" };
      render();
    });
  }

  root.LifeLedgerMoneyUI = {
    render,
    renderReviewAnalysis,
    disposeReviewAnalysis,
    openSheet: () => { if (ctx && nav) openSheet(); },
    openImport: opts => { if (ctx && nav) openImportWizard(opts); },
    fxUrl,
    categoryPickerRows,
    countUncategorized,
    applySameMerchantCategory,
    _ui: ui,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
