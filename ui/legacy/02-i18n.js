const { i18n, dailyQuoteLibrary, monthNames, supportedLanguages } = LifeLedgerCore.i18n;
const requestedLanguage = new URLSearchParams(location.search).get("lang");
let currentLang = LifeLedgerCore.i18n.initialLanguage({
  search: location.search, stored: localStorage.getItem(LANGUAGE_KEY), explicit: localStorage.getItem(LANGUAGE_PREFERENCE_KEY),
});
