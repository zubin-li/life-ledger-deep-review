// Extra Today cards: weather, 7-day rhythm, habit heatmap, frequency calendar, photo wall, day photos, focus.
// Plain DOM fed from the page API (window.LifeLedgerPage, ui/page-api.js); today-cards.js lays them out.
// Ported from 858ede8 (today-extras.js / weather-widget.js) onto the 780b6a1 base.
(() => {
  // The page's API (ui/page-api.js): functions, and pageState for the shared page values.
  const { activeHabits, colors, dailyHabits, displayHabitName, escapeHtml, focusTodayStats, getLog,
    handleFocusQuickPrimary, isFutureDate, isoDate, mergeDemoTimelinePhotos, monthKey, openDrawer, parseDate,
    periodTargetFor, renderIcon, selectPlanningDate, setDailyToolPage, switchToView, tr, versionFor, weekdayShortName } = window.LifeLedgerPage;
  const pageState = window.LifeLedgerPage.page;
  const appData = () => window.LifeLedgerData.read();
  const view = document.getElementById("todayView");
  if (!view) return;
  const $ = (s, r = document) => r.querySelector(s);
  function categoryAccentFill(colorName) {
    const key = (colorName || "sage").replace(/[^a-z0-9-]/gi, "") || "sage";
    const picked = getComputedStyle(document.documentElement).getPropertyValue(`--accent-${key}`).trim();
    if (picked) return picked;
    return getComputedStyle(document.documentElement).getPropertyValue("--accent-sage").trim() || "#3a8f7a";
  }
  const lang = () => pageState.currentLang;
  const t = window.LifeLedgerPage.twText;
  // Demo preview workspace keeps its own settings and media, so it can never touch the real ones.
  const NS = new URLSearchParams(location.search).get("local-preview") ? `-preview-${new URLSearchParams(location.search).get("local-preview")}` : "";
  window.LifeLedgerStorageSuffix = NS;
  const read = k => { try { return JSON.parse(localStorage.getItem(k + NS)); } catch { return null; } };
  // Choices listed in LifeLedgerPrefs sync in the cloud edition (layout, city, palette, habit shown).
  const save = (k, v) => { try { localStorage.setItem(k + NS, JSON.stringify(v)); } catch {} if (!NS && window.LifeLedgerPrefs?.keys().includes(k)) window.LifeLedgerPrefs.changed(); };
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Line icons (24px, 1.8 stroke) for card chips — same drawing style as the habit icons.
  const paint = (el, name) => { const c = colors[name] || colors.sage; el.style.setProperty("--w-solid", c.solid); el.style.setProperty("--w-soft", c.soft); };
  // The card shells are React (ui/views/TodayWidgetShells.jsx); this script fills them.
  function shell(id) {
    const card = window.LifeLedgerTodayCards.card(id);
    card.querySelector(".tc-card-hit")?.setAttribute("aria-label", t(id));
    return card;
  }
  function setHit(card, parts) {
    const label = parts.map(s => String(s ?? "").trim()).filter(Boolean).join(", ");
    const btn = card.querySelector(".tc-card-hit");
    if (btn && label) btn.setAttribute("aria-label", label);
  }
  function wireHit(card, fn) {
    card.querySelector(".tc-card-hit")?.addEventListener("click", e => {
      if (view.classList.contains("tc-editing")) return;
      fn(e);
    });
  }
  const cards = Object.fromEntries(["weather", "rhythm", "heatmap", "wall", "wall2", "wall3", "freq", "photos", "focus", "spending"].map(id => [id, shell(id)]));
  const shown = id => !cards[id].hidden;

  // One-letter weekday ("日" / "S") for columns too narrow for "周日" / "Sun"; CSS swaps it in via data-n.
  const narrowDay = label => lang() === "zh" ? label.slice(-1) : label.slice(0, 1);
  // ---- 7-day rhythm (from 858ede8 renderTodayContext) ----
  function rhythm() {
    const end = parseDate(pageState.selectedPlanningDate), days = [];
    for (let off = 6; off >= 0; off--) {
      const d = new Date(end); d.setDate(end.getDate() - off);
      const key = isoDate(d), scored = dailyHabits(key);
      days.push({ key, label: weekdayShortName(d.getDay()), done: scored.filter(h => getLog(key).completed.includes(h.id)).length, total: scored.length, future: isFutureDate(key) });
    }
    const past = days.filter(d => !d.future), sumDone = past.reduce((s, d) => s + d.done, 0), sumAll = past.reduce((s, d) => s + d.total, 0);
    const c = cards.rhythm;
    $(".tw-rhythm-pct", c).textContent = `${sumAll ? Math.round(sumDone / sumAll * 100) : 0}%`;
    $(".tw-rhythm-pct", c).title = t("rhythmAvg");
    $(".tw-rhythm-days", c).innerHTML = days.map(d => `<li><button type="button" data-date="${d.key}" class="${d.key === pageState.selectedPlanningDate ? "is-selected" : ""}" ${d.future ? "disabled" : ""}><span data-n="${escapeHtml(narrowDay(d.label))}">${escapeHtml(d.label)}</span><i style="--fill:${d.total ? d.done / d.total : 0}"></i><b>${d.future ? "—" : `${d.done}/${d.total}`}</b></button></li>`).join("");
    const tm = parseDate(pageState.selectedPlanningDate); tm.setDate(tm.getDate() + 1);
    $(".tw-rhythm-tomorrow", c).textContent = `${t("tomorrow")} · ${t("tomorrowCount", { n: dailyHabits(isoDate(tm)).length })}`;
    setHit(c, [t("rhythm"), $(".tw-rhythm-pct", c).textContent, tr("review.rhythm")]);
  }
  function openRhythmReview() {
    const show = () => {
      const details = document.getElementById("reviewDetailedMetrics");
      if (details) details.open = true;
      document.querySelector(".chart-panel")?.scrollIntoView({ block: "nearest" });
    };
    if (typeof switchToView !== "function") return;
    Promise.resolve(switchToView("review")).then(() => requestAnimationFrame(show));
  }
  cards.rhythm.addEventListener("click", e => {
    const b = e.target.closest("button[data-date]");
    if (b) { selectPlanningDate(b.dataset.date); return; }
    if (e.target.closest(".tc-card-hit, a, input, select, textarea, button")) return;
    if (view.classList.contains("tc-editing")) return;
    cards.rhythm.querySelector(".tc-card-hit")?.click();
  });
  wireHit(cards.rhythm, openRhythmReview);

  // ---- habit heatmap (from 858ede8 today-extras heatmap) ----
  const PAL = { green: "#00ad7c", blue: "#258fe5" };
  const heatColor = (p, lv) => p === "spectrum" ? `hsl(${8 + lv * 26} 75% 53%)` : PAL[p] || PAL.green;
  const heatBg = (p, lv) => lv ? `color-mix(in srgb, ${heatColor(p, lv)} ${20 + lv * 10}%, var(--tw-surface))` : "var(--tw-heat-empty)";
  const dayScore = key => { const habits = dailyHabits(key), done = habits.filter(h => getLog(key).completed.includes(h.id)).length, future = isFutureDate(key); return { done, total: habits.length, future, ratio: habits.length && !future ? done / habits.length : 0 }; };
  const level = r => (r ? Math.max(1, Math.ceil(r * 4)) * 2 : 0);   // 0,2,4,6,8 → five visible steps
  function heatCell(key, palette, extra = "") {
    const d = dayScore(key), lv = level(d.ratio), label = `${key} · ${d.future ? "—" : `${d.done}/${d.total}`}`;
    return `<button type="button" class="tw-heat-cell${d.future ? " is-future" : ""}${key === pageState.selectedPlanningDate ? " is-selected" : ""}${key === isoDate(new Date()) ? " is-today" : ""}${extra}" data-date="${key}" title="${label}" aria-label="${label}" ${d.future ? "disabled" : ""} style="background:${heatBg(palette, lv)}"></button>`;
  }
  function heatmap() {
    const c = cards.heatmap, size = c.dataset.size || "S", sel = parseDate(pageState.selectedPlanningDate), y = sel.getFullYear(), m = sel.getMonth();
    const palette = read("life-ledger-heatmap-palette") || "green";
    paint(c.firstElementChild, "sage"); c.firstElementChild.style.setProperty("--w-solid", heatColor(palette, 6));
    const locale = { en: "en-GB", zh: "zh-CN", de: "de-DE" }[lang()];
    const grid = $(".tw-heat-grid", c), wd = $(".tw-heat-weekdays", c);
    c.classList.toggle("is-weeks", size === "M");
    const names = [1, 2, 3, 4, 5, 6, 0].map(d => `<span>${escapeHtml(weekdayShortName(d)).slice(0, lang() === "zh" ? 2 : 2)}</span>`).join("");
    if (size === "M") {
      // Last 26 weeks, Monday rows, newest week on the right — a real contribution heatmap.
      const mon = new Date(sel); mon.setDate(sel.getDate() - ((sel.getDay() + 6) % 7) - 25 * 7);
      const cells = [];
      for (let i = 0; i < 26 * 7; i++) { const d = new Date(mon); d.setDate(mon.getDate() + i); cells.push(heatCell(isoDate(d), palette)); }
      grid.innerHTML = cells.join(""); wd.innerHTML = names;
      $(".tw-heat-month", c).textContent = t("heat26");
    } else {
      wd.innerHTML = names;
      const offset = (new Date(y, m, 1).getDay() + 6) % 7, cells = Array.from({ length: offset }, () => `<span class="tw-heat-cell is-spacer" aria-hidden="true"></span>`);
      for (let day = 1; day <= new Date(y, m + 1, 0).getDate(); day++) cells.push(heatCell(isoDate(new Date(y, m, day, 12)), palette));
      while (cells.length < 42) cells.push(`<span class="tw-heat-cell is-spacer" aria-hidden="true"></span>`);
      grid.innerHTML = cells.join("");
      $(".tw-heat-month", c).textContent = new Intl.DateTimeFormat(locale, { year: size === "L" ? "numeric" : undefined, month: "short" }).format(new Date(y, m, 1, 12));
    }
    // L: month stats — completion rate, full days, best streak.
    let done = 0, all = 0, full = 0, run = 0, best = 0;
    for (let day = 1; day <= new Date(y, m + 1, 0).getDate(); day++) {
      const d = dayScore(isoDate(new Date(y, m, day, 12))); if (d.future) break;
      done += d.done; all += d.total; if (d.total && d.done === d.total) { full++; run++; best = Math.max(best, run); } else run = 0;
    }
    $(".tw-heat-stats", c).innerHTML = [[t("heatRate"), `${all ? Math.round(done / all * 100) : 0}%`], [t("heatFull"), `${full}`], [t("heatBest"), `${best} ${t("days")}`]].map(([k, v]) => `<div><b>${escapeHtml(v)}</b><span>${escapeHtml(k)}</span></div>`).join("");
    $(".tw-heat-legend", c).innerHTML = `<span>${escapeHtml(t("less"))}</span>${[0, 2, 4, 6, 8].map(lv => `<i style="background:${heatBg(palette, lv)}"></i>`).join("")}<span>${escapeHtml(t("more"))}</span>`;
  }
  cards.heatmap.addEventListener("click", e => { const d = e.target.closest("[data-date]")?.dataset.date; if (d && !view.classList.contains("tc-editing")) openDrawer(d); });

  // ---- weather (data logic from 858ede8 today-extras; drawing by weather-widget.js) ----
  let city = read("life-ledger-weather-city"), forecast = null, stamp = 0, busy = false, searchAbort;
  if (city && !(Number.isFinite(city.latitude) && Number.isFinite(city.longitude))) city = null;
  // The sample persona lives in Berlin: the demo shows real Berlin weather until a city is chosen.
  // (checked lazily: the demo is seeded after this script runs)
  // Until a city is chosen (user 10/27): Germany → Berlin, UK → London, Chinese → Beijing, from the system
  // region first, then the app language. Not saved, so choosing a city always wins.
  const regionCity = () => {
    const tag = (navigator.languages?.[0] || navigator.language || "").toLowerCase(), region = tag.split("-").slice(1).find(p => p.length === 2) || "";
    const by = { de: ["Berlin", 52.52, 13.405], at: ["Berlin", 52.52, 13.405], ch: ["Berlin", 52.52, 13.405], gb: ["London", 51.5072, -0.1276], uk: ["London", 51.5072, -0.1276], cn: ["北京", 39.9042, 116.4074] };
    const hit = by[region] || (tag.startsWith("zh") ? by.cn : null) || { de: by.de, zh: by.cn, en: by.gb }[lang()] || by.gb;
    return { name: hit[0] === "北京" && lang() !== "zh" ? "Beijing" : hit[0], latitude: hit[1], longitude: hit[2] };
  };
  const demoCity = () => {
    if (city) return;
    city = window.LifeLedgerDemoWorkspace?.isDemoActive?.(appData()) ? { name: "Berlin", latitude: 52.52, longitude: 13.405 } : regionCity();
  };
  const kind = code => ((code >= 71 && code <= 77) || code === 85 || code === 86) ? "snow" : code >= 95 ? "storm" : ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) ? "rain" : code > 1 ? "cloud" : "clear";
  async function json(url, signal) {
    const ctl = new AbortController(), abort = () => ctl.abort(), timer = setTimeout(abort, 12000);
    signal?.addEventListener("abort", abort, { once: true });
    try { const r = await fetch(url, { signal: ctl.signal, credentials: "omit" }); if (!r.ok) throw new Error(String(r.status)); return await r.json(); }
    finally { clearTimeout(timer); signal?.removeEventListener("abort", abort); }
  }
  const valid = d => d?.current?.time && Array.isArray(d.hourly?.time) && d.hourly.time.length > 2;
  function status(text, attention = false) { const s = $("#weatherStatus"); s.textContent = text; s.hidden = !attention; }
  function drawWeather() {
    demoCity();
    const empty = $(".weather-empty", cards.weather);
    empty.hidden = Boolean(city); cards.weather.classList.toggle("is-empty", !city);
    if (forecast && city) window.LifeLedgerWeather?.update(forecast, city, lang(), t, kind, pageState.selectedPlanningDate);
    const temp = $("#weatherDetail .weather-temp", cards.weather)?.textContent || (city ? "" : t("weatherEmptyTitle"));
    setHit(cards.weather, [t("weather"), temp, t("setCity")]);
  }
  async function loadWeather(force = false) {
    demoCity();
    if (!city || busy) return;
    const key = `${city.latitude},${city.longitude},31-16`, cache = read("life-ledger-weather-cache");
    if (!forecast && cache?.city === key && valid(cache.data)) { forecast = cache.data; stamp = cache.stamp; drawWeather(); }
    if (!force && forecast && Date.now() - stamp < 30 * 60 * 1000) { status(`${t("updated")} ${forecast.current.time.slice(11, 16)}`); return; }
    const asked = city; busy = true; status(t("loading"), !forecast);
    try {
      const url = new URL("https://api.open-meteo.com/v1/forecast");
      url.search = new URLSearchParams({ latitude: city.latitude, longitude: city.longitude, current: "temperature_2m,weather_code", hourly: "temperature_2m,precipitation_probability,precipitation,snowfall,weather_code", past_days: "31", forecast_days: "16", timezone: "auto" });
      const data = await json(url);
      if (!valid(data)) throw new Error("invalid");
      if (city !== asked) return;
      forecast = data; stamp = Date.now(); save("life-ledger-weather-cache", { city: key, stamp, data });
      drawWeather(); status(`${t("updated")} ${data.current.time.slice(11, 16)}`);
    } catch { status(forecast ? t("cached") : t("unavailable"), true); }
    finally { busy = false; if (city !== asked) void loadWeather(true); }
  }
  function setCity(place) {
    city = { name: place.name, latitude: place.latitude, longitude: place.longitude };
    save("life-ledger-weather-city", city); forecast = null; window.LifeLedgerWeather?.clear(); drawWeather(); void loadWeather(true);
  }
  // City search UI, shown in the weather card's settings (edit mode).
  function weatherSettings(box) {
    // No nested <form>: the settings sheet is already a form, and the parser would drop it.
    box.innerHTML = `<div class="tw-city-form"><label><span>${escapeHtml(t("city"))}</span><input type="search" maxlength="100" autocomplete="off" value="${escapeHtml(city?.name || "")}"></label><button type="button" class="secondary-button">${escapeHtml(t("search"))}</button></div><div class="tw-city-results"></div>`;
    $("input", box).addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); search(); } });
    $(".tw-city-form button", box).addEventListener("click", () => search());
    const search = async () => {
      const name = $("input", box).value.trim(), out = $(".tw-city-results", box);
      if (name.length < 2) return;
      searchAbort?.abort(); searchAbort = new AbortController(); out.textContent = t("loading");
      try {
        const data = await json(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name, count: "5", language: lang(), format: "json" })}`, searchAbort.signal);
        const places = (data.results || []).filter(p => Number.isFinite(p.latitude) && Number.isFinite(p.longitude));
        out.innerHTML = places.length ? places.map((p, i) => `<button type="button" class="tw-city" data-i="${i}">${escapeHtml([p.name, p.admin1, p.country].filter(Boolean).join(" · "))}</button>`).join("") : escapeHtml(t("noCity"));
        out.onclick = ev => { const b = ev.target.closest("[data-i]"); if (!b) return; setCity(places[Number(b.dataset.i)]); $("input", box).value = city.name; out.textContent = `✓ ${city.name}`; };
      } catch (err) { if (err.name !== "AbortError") out.textContent = t("unavailable"); }
    };
  }
  wireHit(cards.weather, () => window.LifeLedgerTodayCards?.openSettings("weather"));
  setInterval(() => { if (!document.hidden) void loadWeather(); }, 30 * 60 * 1000);

  // ---- photo wall (from 858ede8 today-extras wall; tiny IndexedDB store) ----
  // Any number of walls (user 10/21): each instance has its own store and prefs (suffix "", "-2", "-3"…).
  function makeWall(W, id, suffix) {
    const local = (() => {
      let db;
      const open = () => db ||= new Promise((ok, no) => { const r = indexedDB.open("life-ledger-wall" + suffix + NS, 1); r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id" }); r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; ok(r.result); }; r.onerror = () => no(r.error); });
      const run = (mode, fn) => open().then(d => new Promise((ok, no) => { const tx = d.transaction("photos", mode), q = fn(tx.objectStore("photos")); tx.oncomplete = () => ok(q.result); tx.onerror = tx.onabort = () => no(tx.error || q.error); }));
      return { all: () => run("readonly", s => s.getAll()), put: row => run("readwrite", s => s.put(row)), delete: id => run("readwrite", s => s.delete(id)) };
    })();
    // Cloud edition (user 10/28): files in your own R2 (/api/wall/<id>), the list in the synced record (state.wallMedia),
    // so every device shows the same wall. The first device that opens with photos in its browser brings them up.
    const cloudOn = () => !NS && pageState.cloudMode && pageState.cloudProvider === "cloudflare";
    const MEDIA_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const cloud = (() => {
      const blobs = new Map();
      const list = () => (Array.isArray(appData().wallMedia?.[id]) ? appData().wallMedia[id] : null);
      const writeList = rows => { window.LifeLedgerData.update(data => { data.wallMedia = { ...(data.wallMedia || {}), [id]: rows.map(({ blob, ...row }) => row) }; }); };
      async function upload(row) {
        const r = await fetch(`/api/wall/${row.id}`, { method: "PUT", headers: { "content-type": row.type }, body: row.blob, credentials: "same-origin" });
        if (!r.ok) throw new Error(`upload ${r.status}`);
        blobs.set(row.id, row.blob);
      }
      async function blob(row) {
        if (blobs.has(row.id)) return blobs.get(row.id);
        const r = await fetch(`/api/wall/${row.id}`, { credentials: "same-origin" });
        if (!r.ok) throw new Error(`read ${r.status}`);
        const b = await r.blob(); blobs.set(row.id, b); return b;
      }
      return {
        list,
        async all() {
          let rows = list();
          if (!rows) {
            // Seed only after the cloud record has been read, so another device's wall is never overwritten.
            if (!window.LifeLedgerCloudPulled) { waiting = true; return []; }
            waiting = false;
            const mine = (await local.all().catch(() => [])).filter(r => MEDIA_ID.test(r.id) && r.blob).sort((a, b) => a.created - b.created);
            if (!mine.length) return [];
            for (const row of mine) await upload(row);
            if (!list()) writeList(mine);
            rows = list() || [];
          }
          const out = [];
          for (const row of rows) { try { out.push({ ...row, blob: await blob(row) }); } catch {} }
          return out;
        },
        async put(row) {
          const rows = list() || [], known = rows.some(r => r.id === row.id);
          if (!known) await upload(row);
          writeList(known ? rows.map(r => (r.id === row.id ? row : r)) : rows.concat(row));
        },
        async delete(mediaId) {
          const r = await fetch(`/api/wall/${mediaId}`, { method: "DELETE", credentials: "same-origin" });
          if (!r.ok) throw new Error(`delete ${r.status}`);
          blobs.delete(mediaId); writeList((list() || []).filter(row => row.id !== mediaId));
        },
      };
    })();
    const store = { all: () => (cloudOn() ? cloud : local).all(), put: row => (cloudOn() ? cloud : local).put(row), delete: mediaId => (cloudOn() ? cloud : local).delete(mediaId) };
    let wallSig = "", waiting = false;
    let wall = [], wallAt = 0, wallTimer, wallUrl, wallLoaded = false, wallHold = false;
    const wallPrefs = () => ({ auto: true, fit: "cover", ...(read("life-ledger-wall-prefs" + suffix) || {}) });
    const pos = row => `${row.x ?? 50}% ${row.y ?? 50}%`;
    function mediaEl(row, { controls = false } = {}) {
      const video = row.type.startsWith("video/"), media = document.createElement(video ? "video" : "img");
      media.src = URL.createObjectURL(row.blob);
      if (video) Object.assign(media, { muted: true, loop: true, playsInline: true, controls });
      else media.alt = row.name;
      media.style.objectPosition = pos(row); media.style.objectFit = wallPrefs().fit;
      return media;
    }
    function renderWall() {
      const stage = $(".tw-wall-stage", W);
      $("video", stage)?.pause(); stage.replaceChildren();
      if (wallUrl) { URL.revokeObjectURL(wallUrl); wallUrl = null; }
      const row = wall[wallAt];
      W.classList.toggle("is-empty", !row); W.classList.toggle("is-fit", wallPrefs().fit === "contain");
      if (row) {
        const media = mediaEl(row); wallUrl = media.src; stage.append(media);
        if (media.tagName === "VIDEO" && !reduced() && wallOnScreen()) media.play().catch(() => {});
        stage.setAttribute("aria-label", `${t("wall")} · ${wallAt + 1} / ${wall.length} · ${t("wallTip")}`);
      } else {
        stage.innerHTML = `<div class="tw-empty"><div class="tw-art" data-art="empty-photos"></div><strong>${escapeHtml(t("wallAddHint"))}</strong><p>${escapeHtml(t("wallEmptyShort"))}</p></div>`; arts(W);
        stage.setAttribute("aria-label", t("wall"));
      }
      $(".tw-wall-dots", W).innerHTML = wall.length > 1 ? wall.map((_, i) => `<i class="${i === wallAt ? "on" : ""}"></i>`).join("") : "";
      W.querySelectorAll(".tw-wall-nav").forEach(b => { b.hidden = wall.length < 2; });
      clearTimeout(wallTimer); wallTimer = 0;
      if (wallPrefs().auto && wall.length > 1 && !wallHold && !reduced() && wallOnScreen()) wallTimer = setTimeout(() => step(1), 8000);
    }
    const step = d => { if (wall.length < 2) return; wallAt = (wallAt + d + wall.length) % wall.length; renderWall(); };
    const wallOnScreen = () => shown(id) && view.classList.contains("active") && !document.hidden;
    function wallVisibility() {
      const video = $(".tw-wall-stage video", W);
      if (!wallOnScreen()) { clearTimeout(wallTimer); wallTimer = 0; video?.pause(); return; }
      if (video && !reduced()) video.play().catch(() => {});
      if (wallPrefs().auto && wall.length > 1 && !wallTimer) renderWall();
    }
    document.addEventListener("visibilitychange", wallVisibility);
    new MutationObserver(wallVisibility).observe(view, { attributes: true, attributeFilter: ["class"] });
    new MutationObserver(wallVisibility).observe(W, { attributes: true, attributeFilter: ["hidden"] });
    async function addMedia(files, status) {
      try {
        if (wall.length + files.length > 20) throw new Error("invalid");
        const ok = f => f.size && f.size <= 50 * 1024 * 1024 && (/^image\/(jpeg|png|webp|gif)$/.test(f.type) || (/^video\//.test(f.type) && document.createElement("video").canPlayType(f.type)));
        if (!files.every(ok)) throw new Error("invalid");
        const now = Date.now(); for (const [i, f] of files.entries()) { const row = { id: crypto.randomUUID(), name: f.name, type: f.type, blob: f, created: now + i, x: 50, y: 50 }; await store.put(row); wall.push(row); }
        wallAt = Math.max(0, wall.length - files.length); status.textContent = t("wallLocal");
      } catch (e) { status.textContent = e.message === "invalid" ? t("invalidMedia") : t("storageError"); }
      finally { renderWall(); }
    }
    function loadWall() {
      if (wallLoaded || !shown(id)) return;
      wallLoaded = true; wallSig = cloudOn() ? JSON.stringify(cloud.list()) : "";
      store.all().then(rows => {
        wall = rows.sort((a, b) => a.created - b.created); wallAt = Math.min(wallAt, Math.max(0, wall.length - 1)); renderWall();
      }).catch(() => {});
    }
    // On the card: tap the sides, swipe, or arrow keys switch; tapping an empty wall opens its settings.
    let swiped = false;
    W.addEventListener("click", e => {
      if (swiped) { swiped = false; return; }
      const a = e.target.closest("[data-wall]")?.dataset.wall;
      if (a) { step(a === "next" ? 1 : -1); return; }
      if (!wall.length) window.LifeLedgerTodayCards?.openSettings(id);
    });
    $(".tw-wall-stage", W).addEventListener("keydown", e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); step(e.key === "ArrowRight" ? 1 : -1); } });
    let swipeX = null;
    W.addEventListener("pointerdown", e => { swipeX = e.pointerType === "mouse" ? null : e.clientX; });
    W.addEventListener("pointerup", e => { if (swipeX !== null && Math.abs(e.clientX - swipeX) > 40 && !view.classList.contains("tc-editing")) { swiped = true; setTimeout(() => { swiped = false; }, 400); step(e.clientX < swipeX ? 1 : -1); } swipeX = null; });
    W.addEventListener("pointercancel", () => { swipeX = null; });

    // Settings: add / remove, auto-play, fill or fit, and a focus point per photo (tap or drag the preview).
    function wallSettings(box) {
      const p = wallPrefs();
      box.innerHTML = `<div class="tw-wall-set">
        <div class="tw-wall-set-head"><span>${escapeHtml(t("wallMedia"))} · ${wall.length}/20</span><button type="button" class="secondary-button tw-wall-add">＋ ${escapeHtml(t("addMedia"))}</button><input class="tw-wall-files" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" multiple hidden></div>
        <div class="tw-wall-thumbs" role="listbox" aria-label="${escapeHtml(t("wallMedia"))}"></div>
        <div class="tw-wall-preview" tabindex="0" aria-label="${escapeHtml(t("wallFocus"))}"><i class="tw-wall-pin" aria-hidden="true"></i></div>
        <p class="tc-note tw-wall-hint">${escapeHtml(t("wallFocus"))}</p>
        <div class="tw-wall-opts"><label class="tw-check"><input type="checkbox" class="tw-wall-auto" ${p.auto ? "checked" : ""}> ${escapeHtml(t("wallAuto"))}</label>
          <span class="tw-seg" role="radiogroup" aria-label="${escapeHtml(t("wallFit"))}"><button type="button" data-fit="cover" aria-checked="${p.fit === "cover"}">${escapeHtml(t("fill"))}</button><button type="button" data-fit="contain" aria-checked="${p.fit === "contain"}">${escapeHtml(t("fit"))}</button></span>
          <button type="button" class="text-button tw-wall-remove">${escapeHtml(t("remove"))}</button></div>
        <p class="tw-caption tw-wall-status" role="status"></p></div>`;
      const prev = $(".tw-wall-preview", box), pin = $(".tw-wall-pin", box), status = $(".tw-wall-status", box);
      let urls = [];
      wallHold = true; clearTimeout(wallTimer); wallTimer = 0;
      const st = $(".tw-wall-stage", W).getBoundingClientRect();
      if (st.width && st.height) prev.style.setProperty("--ar", (st.width / st.height).toFixed(3));
      box.closest("dialog")?.addEventListener("close", () => { wallHold = false; urls.forEach(u => URL.revokeObjectURL(u)); urls = []; renderWall(); }, { once: true });
      const paint = () => {
        urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
        $(".tw-wall-set-head span", box).textContent = `${t("wallMedia")} · ${wall.length}/20`;
        $(".tw-wall-thumbs", box).innerHTML = wall.map((r, i) => { const u = URL.createObjectURL(r.blob); urls.push(u); return `<button type="button" role="option" data-i="${i}" aria-selected="${i === wallAt}" aria-label="${escapeHtml(r.name)}">${r.type.startsWith("video/") ? `<video src="${u}" muted></video>` : `<img src="${u}" alt="">`}</button>`; }).join("");
        prev.querySelector("img, video")?.remove();
        const row = wall[wallAt];
        prev.hidden = $(".tw-wall-hint", box).hidden = $(".tw-wall-remove", box).hidden = !row;
        if (!row) return;
        const m = mediaEl(row); urls.push(m.src); m.style.objectFit = wallPrefs().fit; prev.prepend(m);
        pin.style.left = `${row.x ?? 50}%`; pin.style.top = `${row.y ?? 50}%`;
      };
      const setPoint = e => {
        const row = wall[wallAt]; if (!row) return;
        const r = prev.getBoundingClientRect();
        row.x = Math.round(Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100)));
        row.y = Math.round(Math.min(100, Math.max(0, (e.clientY - r.top) / r.height * 100)));
        const m = prev.querySelector("img, video"); m.style.objectPosition = pos(row); pin.style.left = `${row.x}%`; pin.style.top = `${row.y}%`;
      };
      const commit = () => { const row = wall[wallAt]; if (row) store.put(row).catch(() => {}); renderWall(); };
      prev.addEventListener("pointerdown", e => { prev.setPointerCapture(e.pointerId); setPoint(e); });
      prev.addEventListener("pointermove", e => { if (prev.hasPointerCapture(e.pointerId)) setPoint(e); });
      prev.addEventListener("pointerup", commit);
      prev.addEventListener("keydown", e => {
        const row = wall[wallAt], d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key];
        if (!row || !d) return; e.preventDefault();
        row.x = Math.min(100, Math.max(0, (row.x ?? 50) + d[0])); row.y = Math.min(100, Math.max(0, (row.y ?? 50) + d[1])); paint(); commit();
      });
      $(".tw-wall-add", box).addEventListener("click", () => $(".tw-wall-files", box).click());
      $(".tw-wall-files", box).addEventListener("change", async e => { await addMedia([...e.target.files], status); e.target.value = ""; paint(); });
      $(".tw-wall-thumbs", box).addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (!b) return; wallAt = Number(b.dataset.i); renderWall(); paint(); });
      $(".tw-wall-auto", box).addEventListener("change", e => { save("life-ledger-wall-prefs" + suffix, { ...wallPrefs(), auto: e.target.checked }); renderWall(); });
      $(".tw-seg", box).addEventListener("click", e => { const b = e.target.closest("[data-fit]"); if (!b) return; save("life-ledger-wall-prefs" + suffix, { ...wallPrefs(), fit: b.dataset.fit }); box.querySelectorAll("[data-fit]").forEach(x => x.setAttribute("aria-checked", String(x === b))); renderWall(); paint(); });
      $(".tw-wall-remove", box).addEventListener("click", async () => {
        const row = wall[wallAt]; if (!row || !(await window.appConfirm(t("removeConfirm")))) return;
        await store.delete(row.id).catch(() => {}); wall.splice(wallAt, 1); wallAt = Math.max(0, Math.min(wallAt, wall.length - 1)); renderWall(); paint();
      });
      paint();
    }
    // The sample workspace starts with a filled, visible photo wall (persona photos stored like user media).
    async function seedDemo(names) {
      if ((await store.all()).length) return;
      for (const [i, name] of names.entries()) {
        try { const blob = await (await fetch(`./assets/demo-memories/${name}.jpg`)).blob(); await store.put({ id: "demo-" + name, name, type: "image/jpeg", blob, created: i, x: 50, y: 50 }); } catch {}
      }
      wallLoaded = false; window.LifeLedgerTodayCards?.show(id); loadWall();
    }
    // Another device changed this wall (cloud edition): load it again.
    function sync() { if (cloudOn() && wallLoaded && (waiting || JSON.stringify(cloud.list()) !== wallSig)) { wallLoaded = false; loadWall(); } }
    return { renderWall, loadWall, wallSettings, seedDemo, sync, W };
  }

  const walls = { wall: makeWall(cards.wall, "wall", ""), wall2: makeWall(cards.wall2, "wall2", "-2"), wall3: makeWall(cards.wall3, "wall3", "-3") };
  const loadWall = () => Object.values(walls).forEach(w => w.loadWall());
  setTimeout(() => {
    if (!window.LifeLedgerDemoWorkspace?.isDemoActive?.(appData()) || read("life-ledger-wall-demo-seeded")) return;
    save("life-ledger-wall-demo-seeded", 1);
    void walls.wall.seedDemo(["spree-sunset", "run-park", "meetup-talk", "weekend-hike", "analyst-desk", "dinner-friends"]);
    // a second wall shows that any card can be added more than once (user 10/21)
    void walls.wall2.seedDemo(["dashboard-screen", "team-whiteboard", "notebook-plan", "german-books"]);
  }, 1200);

  // ---- frequency habits (weekly / monthly targets): this month's record distribution (user 10/21) ----
  const freqHabits = date => activeHabits(date).filter(h => ["weekly", "monthly"].includes(versionFor(h, date)?.frequency));
  let freqPick = read("life-ledger-freq-habit");
  function freq() {
    const c = cards.freq, date = pageState.selectedPlanningDate, sel = parseDate(date), y = sel.getFullYear(), m = sel.getMonth();
    const list = freqHabits(date), tabs = $(".tw-freq-tabs", c), grid = $(".tw-freq-grid", c), count = $(".tw-freq-count", c);
    c.classList.toggle("is-empty", !list.length);
    if (!list.length) { tabs.innerHTML = ""; $(".tw-heat-weekdays", c).innerHTML = ""; count.textContent = ""; $(".tw-freq-month", c).textContent = ""; grid.innerHTML = `<div class="tw-empty tw-freq-empty"><div class="tw-art" data-art="empty-habits"></div><strong>${escapeHtml(t("freqEmptyTitle"))}</strong><p>${escapeHtml(t("freqEmpty"))}</p></div>`; arts(c); return; }
    const habit = list.find(h => h.id === freqPick) || list[0], v = versionFor(habit, date), color = (colors[habit.color] || colors.sage).solid;
    paint(c.firstElementChild, colors[habit.color] ? habit.color : "sage");
    $(".tw-freq-month", c).textContent = new Intl.DateTimeFormat({ en: "en-GB", zh: "zh-CN", de: "de-DE" }[lang()], { month: "short" }).format(new Date(y, m, 1, 12));
    tabs.innerHTML = list.length > 1 ? list.map(h => `<button type="button" role="tab" data-h="${escapeHtml(h.id)}" aria-selected="${h === habit}">${escapeHtml(displayHabitName(h))}</button>`).join("") : `<strong>${escapeHtml(displayHabitName(habit))}</strong>`;
    tabs.insertAdjacentHTML("afterbegin", `<span class="tw-freq-icon" style="--c:${color}">${renderIcon(habit.icon)}</span>`);
    $(".tw-heat-weekdays", c).innerHTML = [1, 2, 3, 4, 5, 6, 0].map(d => `<span>${escapeHtml(weekdayShortName(d))}</span>`).join("");
    const offset = (new Date(y, m, 1).getDay() + 6) % 7, cells = Array.from({ length: offset }, () => `<span class="tw-heat-cell is-spacer" aria-hidden="true"></span>`);
    let monthDone = 0;
    for (let day = 1; day <= new Date(y, m + 1, 0).getDate(); day++) {
      const key = isoDate(new Date(y, m, day, 12)), done = getLog(key).completed.includes(habit.id), future = isFutureDate(key);
      if (done) monthDone++;
      cells.push(`<button type="button" class="tw-heat-cell tw-freq-day${done ? " is-done" : ""}${future ? " is-future" : ""}${key === date ? " is-selected" : ""}" data-date="${key}" aria-pressed="${done}" aria-label="${key}" ${future ? "disabled" : ""} style="--c:${color}">${day}</button>`);
    }
    while (cells.length < 42) cells.push(`<span class="tw-heat-cell is-spacer" aria-hidden="true"></span>`);
    grid.innerHTML = cells.join("");
    // Week target counts Monday–Sunday of the selected date; month target counts the month.
    let n = monthDone;
    if (v.frequency === "weekly") { const mon = new Date(sel); mon.setDate(sel.getDate() - ((sel.getDay() + 6) % 7)); n = 0; for (let i = 0; i < 7; i++) { const d = new Date(mon); d.setDate(mon.getDate() + i); if (getLog(isoDate(d)).completed.includes(habit.id)) n++; } }
    const target = periodTargetFor(v) || 1;
    count.textContent = `${n}/${target}`; count.title = t(v.frequency === "weekly" ? "freqWeek" : "freqMonth", { done: n, target });
    c.firstElementChild.style.setProperty("--p", Math.min(1, n / target));
    $(".tw-ring", c).setAttribute("aria-label", count.title);
  }
  cards.freq.addEventListener("click", e => {
    const h = e.target.closest("[data-h]")?.dataset.h;
    if (h) { freqPick = h; save("life-ledger-freq-habit", h); freq(); return; }
    const d = e.target.closest("[data-date]")?.dataset.date;
    if (d) openDrawer(d);
  });

  // ---- day photos: cloud edition from private storage, local editions from this device (user 10/27) ----
  let photoAsk = 0;
  async function photos() {
    const c = cards.photos, list = $(".tw-photo-list", c), note = $(".tw-photo-note", c), date = pageState.selectedPlanningDate;
    const emptyArt = text => { list.innerHTML = `<div class="tw-empty"><div class="tw-art" data-art="photos-day-empty"></div><strong>${escapeHtml(t("photosLocalTitle"))}</strong><p>${escapeHtml(text)}</p></div>`; note.textContent = ""; arts(c); };
    const demo = window.LifeLedgerDemoWorkspace?.isDemoActive?.(appData());
    if (!demo && (!pageState.photosEnabled || !pageState.photoMemories)) { emptyArt(t("photosLocal")); return; }
    const ask = ++photoAsk;
    let rows = [];
    try { rows = await pageState.photoMemories?.listRange(date, date) || []; } catch {}
    rows = mergeDemoTimelinePhotos(rows, date, date);
    if (ask !== photoAsk) return;
    if (!rows.length) { emptyArt(t("photosEmpty")); return; }
    list.innerHTML = rows.slice(0, 3).map(p => `<img src="${escapeHtml(p.url)}" alt="" loading="lazy">`).join("");
    note.textContent = "";
  }
  $(".tw-open-day", cards.photos).addEventListener("click", () => openDrawer(pageState.selectedPlanningDate));

  // ---- focus: mirrors the original timer; the button runs the original start/pause ----
  function focus() {
    const c = cards.focus, src = $("#focusInlineTimer"), btn = $("#focusQuickPrimary")?.textContent || "";
    $(".tw-focus-ring strong", c).textContent = $("#focusInlineTime")?.textContent || "25:00";
    $(".tw-focus-topic", c).textContent = $("#focusInlineLabel")?.textContent || "";
    $(".tw-focus-today", c).textContent = `${t("focusToday")} · ${focusTodayStats().minutes} ${t("min")}`;
    $(".tw-focus-start", c).textContent = btn;
    const p = Number(src?.style.getPropertyValue("--focus-inline-progress")) || 0;
    const running = btn === tr("focus.pause"), paused = btn === tr("focus.resume"), brk = ($("#focusInlinePhase")?.textContent || "") === tr("focus.phaseBreak");
    c.classList.toggle("is-running", running);
    if (c.firstElementChild) c.firstElementChild.style.setProperty("--p", String(p));
    const art = $(".tw-focus-art", c);
    if (art) art.dataset.art = paused ? "focus-paused" : brk ? "focus-break" : p > 0.999 ? "focus-complete" : "focus-idle";
    arts(c);
    setHit(c, [t("focus"), $(".tw-focus-ring strong", c).textContent, tr("focus.overviewTitle")]);
  }
  $(".tw-focus-start", cards.focus).addEventListener("click", () => handleFocusQuickPrimary());
  wireHit(cards.focus, () => {
    if (typeof setDailyToolPage === "function") setDailyToolPage("focus");
    document.querySelector('[data-card="tools"]')?.scrollIntoView({ block: "nearest" });
  });
  const focusSrc = $("#focusInlineTimer");
  if (focusSrc) new MutationObserver(() => { if (shown("focus")) focus(); }).observe(focusSrc, { subtree: true, characterData: true, childList: true });

  // Today card = today's total, count, and a Mon–today spend strip (owner 11-15).
  function spending() {
    const c = cards.spending;
    const L = window.LifeLedgerLedger;
    const ledger = appData().ledger ? L?.normalize(appData().ledger, { lang: pageState.currentLang }) : L?.normalize(null, { lang: pageState.currentLang });
    const today = pageState.selectedPlanningDate;
    const locale = ({ en: "en-GB", zh: "zh-CN", de: "de-DE" }[pageState.currentLang] || "de-DE");
    const cur = ledger?.settings?.defaultCurrency || "EUR";
    const detail = ledger ? L.spendingTodayDetail(ledger, today, { lang: pageState.currentLang }) : { totalMinor: 0, expenseCount: 0 };
    const todayMinor = detail.totalMinor;
    const ledgerHasEntries = Boolean(ledger?.transactions?.length);
    const amountEl = $(".tw-spend-amount", c);
    const text = ledger ? L.formatMoney(todayMinor, cur, locale) : "—";
    const prev = c.dataset.spendToday || "";
    if (window.LifeLedgerInteraction?.rollText && prev && text !== prev) window.LifeLedgerInteraction.rollText(amountEl, text, prev);
    else amountEl.textContent = text;
    c.dataset.spendToday = text;
    $(".tw-spend-count", c).textContent = !detail.expenseCount ? ""
      : detail.expenseCount === 1 ? t("spendingTodayCountOne") : t("spendingTodayCountMany", { n: detail.expenseCount });
    const end = parseDate(today);
  const weekBars = [];
    for (let off = 6; off >= 0; off -= 1) {
      const d = new Date(end);
      d.setDate(end.getDate() - off);
      const key = isoDate(d);
      const minor = ledger ? Math.abs(L.rangeSummary(ledger, key, key).expenseMinor) : 0;
      weekBars.push({ key, minor, label: weekdayShortName(d.getDay()), isToday: key === today });
    }
    const maxMinor = Math.max(1, ...weekBars.map(b => b.minor));
    $(".tw-spend-week-bars", c).innerHTML = weekBars.map(b => {
      const h = Math.max(4, Math.round((b.minor / maxMinor) * 100));
      return `<li class="${b.isToday ? "is-today" : ""}" style="--h:${h}"><i aria-hidden="true"></i><span data-n="${escapeHtml(narrowDay(b.label))}">${escapeHtml(b.label)}</span></li>`;
    }).join("");
    $(".tw-spend-empty", c).hidden = Boolean(todayMinor);
    c.classList.toggle("is-empty", !todayMinor);
    c.classList.toggle("has-ledger-history", Boolean(ledgerHasEntries));
    const showSpendEmptyEnter = !todayMinor && !ledgerHasEntries;
    c.classList.toggle("ll-empty-enter", showSpendEmptyEnter);
    if (showSpendEmptyEnter) c.dataset.spendEmptyEnter = "1";
    else delete c.dataset.spendEmptyEnter;
    setHit(c, [t("spending"), text, t("spendingQuickTitle")]);
  }
  function pulseTodaySpendControl(btn) {
    window.LifeLedgerInteraction?.pressBump?.(btn, "is-spend-press");
  }
  function openLedgerForPlanningDay(event) {
    pulseTodaySpendControl(event?.currentTarget);
    if (typeof switchToView !== "function") return;
    window.LifeLedgerLedgerUI?.openToDay?.(pageState.selectedPlanningDate);
    switchToView("ledger");
  }
  function openTodayLedgerSheet(event) {
    pulseTodaySpendControl(event?.currentTarget);
    ensureTodayLedgerSheet().open();
  }
  let todayLedgerSheetApi;
  function ensureTodayLedgerSheet() {
    if (todayLedgerSheetApi) return todayLedgerSheetApi;
    const rootEl = document.createElement("div");
    rootEl.id = "todayLedgerSheet";
    rootEl.className = "today-ledger-sheet";
    rootEl.hidden = true;
    rootEl.innerHTML = `<div class="today-ledger-sheet-backdrop" data-tls-close tabindex="-1"></div>
      <div class="today-ledger-sheet-panel panel" role="dialog" aria-modal="true" aria-labelledby="todayLedgerSheetTitle">
        <header class="today-ledger-sheet-head">
          <h2 id="todayLedgerSheetTitle"></h2>
          <button type="button" class="icon-button" data-tls-close aria-label="">×</button>
        </header>
        <p class="today-ledger-sheet-total"><span class="today-ledger-sheet-total-label"></span><b class="today-ledger-sheet-total-amt"></b></p>
        <form class="today-ledger-sheet-form" id="todayLedgerQuickForm">
          <div class="today-ledger-sheet-input-row">
            <input name="quick" type="text" enterkeyhint="done" autocomplete="off" />
            <button type="button" class="ledger-tx-cat-chip today-ledger-sheet-cat" hidden></button>
          </div>
          <button type="submit" class="primary-button" data-tls-save></button>
        </form>
        <div class="today-ledger-sheet-recent">
          <small class="today-ledger-sheet-recent-label"></small>
          <ul class="today-ledger-sheet-list"></ul>
        </div>
        <button type="button" class="text-button today-ledger-sheet-full" data-tls-full></button>
      </div>`;
    document.body.appendChild(rootEl);
    const titleEl = $(".today-ledger-sheet-head h2", rootEl);
    const totalLabel = $(".today-ledger-sheet-total-label", rootEl);
    const totalAmt = $(".today-ledger-sheet-total-amt", rootEl);
    const form = $("#todayLedgerQuickForm", rootEl);
    const input = $("input[name=quick]", form);
    const catChip = $(".today-ledger-sheet-cat", rootEl);
    const saveBtn = $("[data-tls-save]", rootEl);
    const recentLabel = $(".today-ledger-sheet-recent-label", rootEl);
    const recentList = $(".today-ledger-sheet-list", rootEl);
    const fullBtn = $("[data-tls-full]", rootEl);
    const panel = $(".today-ledger-sheet-panel", rootEl);
    let sheetCategoryOverride = null;
    function close() {
      rootEl.classList.remove("is-open");
      rootEl.classList.add("is-closing");
      sheetCategoryOverride = null;
      const reduced = document.documentElement.classList.contains("motion-reduced");
      setTimeout(() => {
        rootEl.hidden = true;
        rootEl.classList.remove("is-closing");
      }, reduced ? 0 : 220);
    }
    function refreshCatChip() {
      const L = window.LifeLedgerLedger;
      const ledger = appData().ledger ? L?.normalize(appData().ledger, { lang: pageState.currentLang }) : L?.normalize(null, { lang: pageState.currentLang });
      if (!ledger || !input.value.trim()) {
        catChip.hidden = true;
        return;
      }
      const parsed = L.parseQuickEntry(input.value, ledger, { lang: pageState.currentLang, today: pageState.selectedPlanningDate });
      if (!parsed.ok || !parsed.draft) {
        catChip.hidden = true;
        return;
      }
      const categoryId = sheetCategoryOverride || parsed.draft.categoryId;
      const cat = ledger.categories.find(c => c.id === categoryId);
      const name = cat ? L.localizedCategoryName(cat, pageState.currentLang) : t("spendingQuickOther");
      catChip.textContent = name;
      catChip.dataset.categoryId = categoryId;
      catChip.hidden = false;
    }
    function cycleSheetCategory() {
      const L = window.LifeLedgerLedger;
      const ledger = appData().ledger ? L?.normalize(appData().ledger, { lang: pageState.currentLang }) : null;
      if (!ledger || !input.value.trim()) return;
      const parsed = L.parseQuickEntry(input.value, ledger, { lang: pageState.currentLang, today: pageState.selectedPlanningDate });
      if (!parsed.ok || !parsed.draft) return;
      const kind = parsed.draft.amountMinor < 0 ? "expense" : "income";
      const cats = ledger.categories.filter(c => !c.archived && !c.isGroup && c.kind === kind);
      if (!cats.length) return;
      const currentId = sheetCategoryOverride || parsed.draft.categoryId;
      const idx = Math.max(0, cats.findIndex(c => c.id === currentId));
      sheetCategoryOverride = cats[(idx + 1) % cats.length].id;
      window.LifeLedgerInteraction?.pressBump?.(catChip, "is-spend-press");
      refreshCatChip();
    }
    function refreshRecent() {
      const L = window.LifeLedgerLedger;
      const ledger = appData().ledger ? L?.normalize(appData().ledger, { lang: pageState.currentLang }) : null;
      const locale = pageState.currentLang === "zh" ? "zh-CN" : pageState.currentLang === "de" ? "de-DE" : "en-GB";
      recentLabel.textContent = t("spendingQuickRecent");
      if (!ledger?.transactions?.length) {
        recentList.innerHTML = "";
        return;
      }
      const rows = ledger.transactions
        .filter(tx => tx.date === pageState.selectedPlanningDate)
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 3);
      recentList.innerHTML = rows.map(tx => {
        const cat = ledger.categories.find(c => c.id === tx.categoryId);
        const note = tx.note || L.localizedCategoryName(cat, pageState.currentLang) || "";
        const amt = L.formatMoney(tx.amountMinor, tx.currency || ledger.settings.defaultCurrency, locale);
        const fill = categoryAccentFill(cat?.color);
        const iconHtml = typeof renderIcon === "function"
          ? renderIcon(cat?.icon || "more", "ledger-cat-icon-svg")
          : escapeHtml(String(cat?.icon || "more").slice(0, 1).toUpperCase());
        return `<li><span class="today-ledger-sheet-row-icon ledger-tx-cat" style="--accent:${escapeHtml(fill)}" aria-hidden="true">${iconHtml}</span><span class="today-ledger-sheet-row-note">${escapeHtml(note)}</span><span class="today-ledger-sheet-row-amt">${escapeHtml(amt)}</span></li>`;
      }).join("");
    }
    function refreshSheetCopy() {
      titleEl.textContent = t("spendingQuickTitle");
      saveBtn.textContent = t("spendingQuickSave");
      fullBtn.textContent = `${t("spendingQuickFull")} →`;
      input.placeholder = t("spendingHint");
      input.setAttribute("aria-label", t("spendingQuickTap"));
      rootEl.querySelectorAll("[data-tls-close]").forEach(btn => {
        btn.setAttribute("aria-label", t("spendingClose"));
      });
      const L = window.LifeLedgerLedger;
      const ledger = appData().ledger ? L?.normalize(appData().ledger, { lang: pageState.currentLang }) : L?.normalize(null, { lang: pageState.currentLang });
      const locale = pageState.currentLang === "zh" ? "zh-CN" : pageState.currentLang === "de" ? "de-DE" : "en-GB";
      const detail = ledger ? L.spendingTodayDetail(ledger, pageState.selectedPlanningDate, { lang: pageState.currentLang }) : { totalMinor: 0 };
      const cur = ledger?.settings?.defaultCurrency || "EUR";
      // Same sign and serif figure as the card, so the sheet reads as the card opened up.
      totalLabel.textContent = t("spendingToday");
      const totalText = L.formatMoney(detail.totalMinor, cur, locale);
      const prevTotal = totalAmt.dataset.rollValue || "";
      if (window.LifeLedgerInteraction?.rollText && prevTotal && prevTotal !== totalText) {
        window.LifeLedgerInteraction.rollText(totalAmt, totalText, prevTotal);
      } else {
        totalAmt.textContent = totalText;
        totalAmt.dataset.rollValue = totalText;
      }
      refreshRecent();
      refreshCatChip();
    }
    const closeBtns = rootEl.querySelectorAll("[data-tls-close]");
    closeBtns.forEach(btn => btn.addEventListener("click", close));
    form.addEventListener("submit", e => {
      e.preventDefault();
      const result = window.LifeLedgerLedgerUI?.quickAdd?.(input.value, pageState.selectedPlanningDate, {
        categoryId: sheetCategoryOverride || undefined,
      });
      if (!result?.ok) {
        input.classList.add("is-error");
        input.setAttribute("aria-invalid", "true");
        return;
      }
      input.classList.remove("is-error");
      input.removeAttribute("aria-invalid");
      input.value = "";
      sheetCategoryOverride = null;
      spending();
      refreshSheetCopy();
      panel.classList.add("is-saved");
      setTimeout(() => panel.classList.remove("is-saved"), 480);
    });
    input.addEventListener("input", () => {
      sheetCategoryOverride = null;
      refreshCatChip();
    });
    catChip.addEventListener("click", cycleSheetCategory);
    fullBtn.addEventListener("click", () => {
      close();
      openLedgerForPlanningDay();
    });
    document.addEventListener("keydown", e => {
      if (rootEl.hidden || !rootEl.classList.contains("is-open")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    });
    todayLedgerSheetApi = {
      open() {
        refreshSheetCopy();
        rootEl.hidden = false;
        requestAnimationFrame(() => {
          rootEl.classList.add("is-open");
          input.focus();
        });
      },
      close,
      refresh: refreshSheetCopy,
    };
    return todayLedgerSheetApi;
  }
  $(".tw-spend-open", cards.spending).addEventListener("click", openLedgerForPlanningDay);
  wireHit(cards.spending, openTodayLedgerSheet);

  // Mount every hairline placeholder (data-art) inside a card once; hairline.js caches the SVGs.
  function arts(scope) { scope.querySelectorAll(".tw-art[data-art]").forEach(n => window.LifeLedgerHairline?.mount(n, n.dataset.art)); }
  function labels() {
    view.querySelectorAll("[data-tw]").forEach(n => { n.textContent = t(n.dataset.tw); });
    Object.values(walls).forEach(({ W }) => { $('[data-wall="prev"]', W).setAttribute("aria-label", t("prev")); $('[data-wall="next"]', W).setAttribute("aria-label", t("next")); });
    $("#weatherHour").setAttribute("aria-label", t("hour"));
    view.querySelectorAll(".tw-wall-stage[aria-label]").forEach(stage => { stage.setAttribute("aria-label", stage.getAttribute("aria-label").replace(/^[^·]+/, t("wall") + " ").replace(/·[^·]+$/, m => stage.getAttribute("aria-label").split("·").length > 2 ? "· " + t("wallTip") : m)); });
  }
  function render() {
    labels();
    window.LifeLedgerViews.render("todayWidgets");
    if (shown("rhythm")) rhythm();
    if (shown("heatmap")) heatmap();
    if (shown("photos")) void photos();
    if (shown("focus")) focus();
    if (shown("spending")) spending();
    if (shown("freq")) freq();
    drawWeather(); void loadWeather();
    loadWall();
    arts(cards.weather);
  }

  // Month card shows moods only (heatmap is its own card now, user 10/18).
  if (pageState.calendarViewMode === "heatmap") window.LifeLedgerPage.setCalendarViewMode("mood");

  const heatSettings = box => {
    box.innerHTML = `<label class="tw-setting"><span>${escapeHtml(t("palette"))}</span><select>${["green", "blue", "spectrum"].map(p => `<option value="${p}">${escapeHtml(t(p))}</option>`).join("")}</select></label>`;
    const s = $("select", box); s.value = read("life-ledger-heatmap-palette") || "green";
    s.addEventListener("change", () => { save("life-ledger-heatmap-palette", s.value); heatmap(); });
  };
  // Per-card hooks for the grid (TodayCards.jsx owns sizes and default visibility).
  window.LifeLedgerTodayCards.extend({
    weather: { settings: weatherSettings, relabel: box => { $(".tw-city-form span", box).textContent = t("city"); $(".tw-city-form button", box).textContent = t("search"); }, onShow: () => { drawWeather(); void loadWeather(); } },
    freq: { onShow: freq },
    rhythm: { onShow: rhythm },
    heatmap: { settings: heatSettings, relabel: heatSettings, onShow: heatmap },
    ...Object.fromEntries(Object.entries(walls).map(([id, w]) => [id, { settings: w.wallSettings, onShow: w.loadWall }])),
    photos: { onShow: photos },
    focus: { onShow: focus },
    spending: { onShow: spending },
  });
  // Another device changed the city or a card choice (cloud edition): read them again and redraw.
  function reload() {
    const next = read("life-ledger-weather-city");
    if (JSON.stringify(next) !== JSON.stringify(city)) {
      city = next && Number.isFinite(next.latitude) && Number.isFinite(next.longitude) ? next : null;
      forecast = null; window.LifeLedgerWeather?.clear(); drawWeather(); void loadWeather(true);
    }
    freqPick = read("life-ledger-freq-habit");
    render();
  }
  window.LifeLedgerTodayWidgets = { render, reload, syncWalls: () => Object.values(walls).forEach(w => w.sync()), text: t };
  setTimeout(render);
})();
