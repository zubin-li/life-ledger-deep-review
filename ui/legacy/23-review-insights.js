// Review-page helpers moved to ui/review-helpers.js; the insights and long-range pages are still bridges.
function analyticsApi() {
  return globalThis.LifeLedgerAnalytics;
}

function renderInsights() {
  window.LifeLedgerInsights?.render({
    state: () => state, save: () => saveState(), text: languageText, escape: escapeHtml,
    toast: showToast, changed: () => window.LifeLedgerViews.render("weekInsights"), lang: dateLocale, currentWeek: () => isoWeekKey(new Date()),
    // same rule as the photo wall: cloud edition → R2, everything else → this device
    cloud: () => !window.LifeLedgerStorageSuffix && cloudMode && cloudProvider === "cloudflare", ns: () => window.LifeLedgerStorageSuffix || "",
  });
}
function renderLongRange() {
  window.LifeLedgerLongRange?.render({
    state:()=>state,save:()=>saveState(),text:languageText,escape:escapeHtml,iso:isoDate,
    date:value=>formatLocalizedDate(parseDate(value),{year:'numeric',month:'short',day:'numeric'}),
    icon:renderIcon,status:value=>tr(`longTerm.${value}`),changed:()=>renderWeeklyWorkspace(),
    openMonth:key=>{syncJournalMonthOptions();$('#journalMonthFilter').value=key;setJournalMode('months');switchToView('timeline');},
    hairlineEmpty: hairlineEmptyMarkup,
    hydrateHairline: scope => hydrateHairlineMounts(scope || document),
  });
}
