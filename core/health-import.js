// Apple Health import: reads the iPhone "Export All Health Data" file (export.zip, or the
// export.xml inside it) on-device, keeps sleep (one summary per night) plus daily steps,
// resting heart rate, HRV and VO2 max for the last ~13 months.
// The zip is streamed (Blob.slice + DecompressionStream), never loaded whole: exports run to
// hundreds of MB even when sleep is only a few weeks. Nothing leaves the device except the
// per-night summary, which syncs with the rest of the state (state.health.sleep).
(() => {
  const SLEEP = '<Record type="HKCategoryTypeIdentifierSleepAnalysis"';
  // Daily numbers next to sleep. Steps are summed (overlap removed); the rest are a daily average.
  // Exercise minutes are summed like steps (WHO counts weekly active minutes).
  const QTY = { StepCount: "steps", AppleExerciseTime: "exercise", RestingHeartRate: "rhr", HeartRateVariabilitySDNN: "hrv", VO2Max: "vo2" };
  const QTY_TAG = '<Record type="HKQuantityTypeIdentifier';
  const KIND = {
    HKCategoryValueSleepAnalysisInBed: "inBed",
    HKCategoryValueSleepAnalysisAsleep: "asleep",
    HKCategoryValueSleepAnalysisAsleepUnspecified: "asleep",
    HKCategoryValueSleepAnalysisAsleepCore: "core",
    HKCategoryValueSleepAnalysisAsleepDeep: "deep",
    HKCategoryValueSleepAnalysisAsleepREM: "rem",
    HKCategoryValueSleepAnalysisAwake: "awake",
  };
  const ASLEEP = ["asleep", "core", "deep", "rem"];

  // "2026-07-10 23:41:12 +0100" → { at: epoch ms, wall: "2026-07-11T00:41" }.
  // Apple writes every date with the offset of the moment of export (all "+0100" in a winter
  // export, summer included), so the wall clock is recomputed in the device's time zone.
  const walls = new Map();
  function wallClock(at, timeZone) {
    let f = walls.get(timeZone);
    if (!f) walls.set(timeZone, f = new Intl.DateTimeFormat("en-CA", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }));
    const p = Object.fromEntries(f.formatToParts(at).map(x => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  }
  function parseTime(text, timeZone) {
    const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2}):(\d{2}) ([+-])(\d{2})(\d{2})$/.exec(String(text || "").trim());
    if (!m) return null;
    const at = Date.parse(`${m[1]}T${m[2]}:${m[3]}:${m[4]}${m[5]}${m[6]}:${m[7]}`);
    return Number.isFinite(at) ? { at, wall: wallClock(at, timeZone) } : null;
  }
  // Apple's sleep day runs 18:00 → 18:00 and belongs to the day you wake up: shift the wall clock by +6 h.
  function nightOf(wall) {
    const d = new Date(`${wall}:00Z`);
    d.setUTCHours(d.getUTCHours() + 6);
    return d.toISOString().slice(0, 10);
  }
  function attrs(tag) {
    const out = {};
    for (const m of tag.matchAll(/(\w+)="([^"]*)"/g)) out[m[1]] = m[2];
    return out;
  }
  function sampleFromTag(tag, timeZone) {
    const a = attrs(tag);
    const kind = KIND[a.value];
    const start = parseTime(a.startDate, timeZone), end = parseTime(a.endDate, timeZone);
    if (!kind || !start || !end || end.at <= start.at) return null;
    return { kind, source: (a.sourceName || "").replace(/&amp;/g, "&").replace(/&apos;|&#39;/g, "'").replace(/&quot;/g, '"'), start, end };
  }

  // Known other units are converted to the one shown (HRV in seconds → ms); records in a unit that cannot be
  // converted (VO₂ as L/min without body weight) are skipped instead of summed as is (M6-16).
  const UNITS = { steps: {}, exercise: {}, rhr: { "count/s": 60 }, hrv: { s: 1000 }, vo2: { "L/min": null, "mL/min": null } };
  function qtyFromTag(tag, timeZone, since) {
    const a = attrs(tag), key = QTY[a.type?.slice(24)];
    if (!key || (since && String(a.startDate) < since)) return null;
    const factor = a.unit && a.unit in UNITS[key] ? UNITS[key][a.unit] : 1;
    if (factor == null) return null;
    const value = Number(a.value) * factor, start = parseTime(a.startDate, timeZone);
    if (!start || !(value > 0)) return null;
    if (key !== "steps" && key !== "exercise") return { key, day: start.wall.slice(0, 10), value };
    const end = parseTime(a.endDate, timeZone), source = a.sourceName || "";
    const endAt = Math.max(start.at, end?.at || start.at);
    // A record across midnight is split by time, so each day gets its own share (M6-15).
    // ponytail: two-way split; records longer than a day are not produced by Health.
    if (end && end.wall.slice(0, 10) !== start.wall.slice(0, 10) && endAt > start.at) {
      const cut = endAt - (Number(end.wall.slice(11, 13)) * 60 + Number(end.wall.slice(14, 16))) * 60000;
      if (cut > start.at && cut < endAt) {
        const first = Math.round(value * (cut - start.at) / (endAt - start.at));
        return [
          { key, day: start.wall.slice(0, 10), value: first, start: start.at, end: cut, source },
          { key, day: end.wall.slice(0, 10), value: value - first, start: cut, end: endAt, source },
        ].filter(q => q.value > 0);
      }
    }
    return { key, day: start.wall.slice(0, 10), value, start: start.at, end: endAt, source };
  }

  // Scans a stream of XML text chunks for sleep and the daily quantities without holding the file.
  async function scanText(chunks, onSample, timeZone, onQty, since, onExportDate) {
    let carry = "", headChunks = onExportDate ? 3 : 0;
    const head = {};
    const needles = onQty ? [SLEEP, QTY_TAG] : [SLEEP];
    for await (const chunk of chunks) {
      const text = carry + chunk;
      if (headChunks > 0) { // <ExportDate value="2026-12-17 08:00:00 +0100"/> sits at the top of export.xml
        headChunks--;
        const m = text.match(/<ExportDate value="(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-]\d{2})(\d{2})"/);
        if (m) { const at = Date.parse(`${m[1]}T${m[2]}${m[3]}:${m[4]}`); if (at) head.at = new Date(at).toISOString(); }
        // <Me DateOfBirth=… BiologicalSex=…> follows it: age and sex pick the fitness reference table.
        const me = text.match(/<Me [^>]*>/)?.[0];
        if (me) {
          const a = attrs(me);
          const sex = { HKBiologicalSexMale: "male", HKBiologicalSexFemale: "female" }[a.HKCharacteristicTypeIdentifierBiologicalSex] || "";
          const birth = /^\d{4}-\d{2}-\d{2}$/.test(a.HKCharacteristicTypeIdentifierDateOfBirth || "") ? a.HKCharacteristicTypeIdentifierDateOfBirth : "";
          if (birth || sex) head.me = { birth, sex };
        }
        if (head.at && (me || !headChunks)) { headChunks = 0; onExportDate(head.at, head.me || null); }
      }
      let pos = 0, keepFrom = -1;
      const next = needles.map(n => text.indexOf(n)); // each needle searched again only once passed
      for (;;) {
        needles.forEach((n, k) => { if (next[k] >= 0 && next[k] < pos) next[k] = text.indexOf(n, pos); });
        const k = next[1] >= 0 && (next[0] < 0 || next[1] < next[0]) ? 1 : 0;
        const i = next[k];
        if (i < 0) break;
        const j = text.indexOf(">", i);
        if (j < 0) { keepFrom = i; break; }
        const tag = text.slice(i, j + 1);
        if (k === 0) { const s = sampleFromTag(tag, timeZone); if (s) onSample(s); }
        else { const q = qtyFromTag(tag, timeZone, since); if (Array.isArray(q)) q.forEach(onQty); else if (q) onQty(q); }
        pos = j + 1;
      }
      carry = keepFrom >= 0 ? text.slice(keepFrom) : text.slice(Math.max(pos, text.length - SLEEP.length));
    }
  }

  // The export keeps every device's raw step records; Watch and iPhone count the same walk.
  // Health's own total takes each stretch of time from one source in priority order. Same rule
  // as the public export checkers (marrowhealthapp.com, allenwang0 health-export-lab): Watch,
  // then iPhone, then other apps by volume; a lower source counts only the share of its record
  // that no higher source covered (steps assumed even across the record).
  function sourceRank(source) { return /watch/i.test(source) ? 0 : /iphone/i.test(source) ? 1 : 2; }
  function uncovered(a, b, cover) { // cover: sorted, merged [start, end] pairs
    let left = b - a;
    for (const [x, y] of cover) { if (x >= b) break; if (y > a) left -= Math.min(b, y) - Math.max(a, x); }
    return left;
  }
  function mergeCover(cover, add) {
    const xs = [...cover, ...add].sort((p, q) => p[0] - q[0]), out = [];
    for (const [a, b] of xs) { const last = out.at(-1); if (last && a <= last[1]) last[1] = Math.max(last[1], b); else out.push([a, b]); }
    return out;
  }
  function sumSteps(samples) {
    const byDay = {}, seen = new Set();
    for (const s of samples) {
      // The same record twice (re-synced device) counts once (M6-14).
      const key = `${s.source}\u0000${s.start}\u0000${s.end}\u0000${s.value}`;
      if (seen.has(key)) continue;
      seen.add(key);
      ((byDay[s.day] ||= {})[s.source] ||= []).push(s);
    }
    const out = {};
    for (const [day, bySource] of Object.entries(byDay)) {
      const vol = list => list.reduce((a, s) => a + s.value, 0);
      const order = Object.entries(bySource).sort((p, q) => (sourceRank(p[0]) - sourceRank(q[0])) || (vol(q[1]) - vol(p[1])));
      let cover = [], total = 0;
      for (const [, list] of order) {
        for (const s of list) {
          const len = s.end - s.start;
          total += len > 0 ? s.value * Math.max(0, uncovered(s.start, s.end, cover)) / len
            : cover.some(([x, y]) => s.start >= x && s.start < y) ? 0 : s.value;
        }
        cover = mergeCover(cover, list.filter(s => s.end > s.start).map(s => [s.start, s.end]));
      }
      if (total >= 1) out[day] = Math.round(total);
    }
    return out;
  }
  function dailyAverage(samples, digits) {
    const acc = {};
    for (const s of samples) { const a = acc[s.day] ||= [0, 0]; a[0] += s.value; a[1]++; }
    const f = 10 ** digits;
    return Object.fromEntries(Object.entries(acc).map(([d, [sum, n]]) => [d, Math.round(sum / n * f) / f]));
  }

  // ---- zip (central directory → one entry, streamed) ----
  const u16 = (v, o) => v.getUint16(o, true);
  const u32 = (v, o) => v.getUint32(o, true);
  const u64 = (v, o) => u32(v, o) + u32(v, o + 4) * 2 ** 32;
  const view = async (blob, from, to) => new DataView(await blob.slice(from, to).arrayBuffer());

  async function zipEntries(blob) {
    const tailStart = Math.max(0, blob.size - 65557);
    const tail = await view(blob, tailStart, blob.size);
    let eocd = -1;
    for (let i = tail.byteLength - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("not-zip");
    let count = u16(tail, eocd + 10), size = u32(tail, eocd + 12), offset = u32(tail, eocd + 16);
    if (count === 0xffff || size === 0xffffffff || offset === 0xffffffff) {
      const loc = eocd - 20;
      if (loc < 0 || u32(tail, loc) !== 0x07064b50) throw new Error("not-zip");
      const z = await view(blob, u64(tail, loc + 8), u64(tail, loc + 8) + 56);
      if (u32(z, 0) !== 0x06064b50) throw new Error("not-zip");
      count = u64(z, 32); size = u64(z, 40); offset = u64(z, 48);
    }
    const cd = await view(blob, offset, offset + size);
    const names = new TextDecoder();
    const entries = [];
    for (let p = 0, n = 0; n < count && p + 46 <= cd.byteLength && u32(cd, p) === 0x02014b50; n++) {
      const nameLen = u16(cd, p + 28), extraLen = u16(cd, p + 30), commentLen = u16(cd, p + 32);
      const e = { method: u16(cd, p + 10), compSize: u32(cd, p + 20), size: u32(cd, p + 24), local: u32(cd, p + 42), name: names.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen)) };
      for (let x = p + 46 + nameLen, end = x + extraLen; x + 4 <= end;) {
        const id = u16(cd, x), len = u16(cd, x + 2);
        if (id === 1) { // zip64 sizes: only the fields that overflowed, in this order
          let q = x + 4;
          if (e.size === 0xffffffff) { e.size = u64(cd, q); q += 8; }
          if (e.compSize === 0xffffffff) { e.compSize = u64(cd, q); q += 8; }
          if (e.local === 0xffffffff) e.local = u64(cd, q);
        }
        x += 4 + len;
      }
      entries.push(e);
      p += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  }
  // The main export is the largest .xml that is not the clinical (CDA) file; its name is localised.
  function pickExport(entries) {
    return entries.filter(e => /\.xml$/i.test(e.name) && !/cda/i.test(e.name) && !/(^|\/)\._/.test(e.name))
      .sort((a, b) => b.size - a.size)[0] || null;
  }
  async function entryStream(blob, e) {
    const h = await view(blob, e.local, e.local + 30);
    if (u32(h, 0) !== 0x04034b50) throw new Error("not-zip");
    const start = e.local + 30 + u16(h, 26) + u16(h, 28);
    const raw = blob.slice(start, start + e.compSize).stream();
    if (e.method === 0) return raw;
    if (e.method !== 8) throw new Error("zip-method");
    if (typeof DecompressionStream !== "function") throw new Error("no-decompress");
    return raw.pipeThrough(new DecompressionStream("deflate-raw"));
  }
  // Counts bytes on the way through so the UI can show progress.
  function counted(stream, total, onProgress) {
    let seen = 0, last = -1;
    return stream.pipeThrough(new TransformStream({ transform(chunk, ctl) {
      seen += chunk.byteLength;
      const pct = total ? Math.min(99, Math.floor(seen / total * 100)) : 0;
      if (pct !== last) { last = pct; onProgress?.(pct); }
      ctl.enqueue(chunk);
    } }));
  }
  async function* textChunks(byteStream) {
    const reader = byteStream.pipeThrough(new TextDecoderStream()).getReader();
    for (;;) { const { done, value } = await reader.read(); if (done) return; yield value; }
  }

  // ---- per-night summary ----
  const minutes = list => {
    const xs = list.map(s => [s.start.at, s.end.at]).sort((a, b) => a[0] - b[0]);
    let total = 0, cur = null;
    for (const [a, b] of xs) {
      if (!cur || a > cur[1]) { if (cur) total += cur[1] - cur[0]; cur = [a, b]; }
      else cur[1] = Math.max(cur[1], b);
    }
    if (cur) total += cur[1] - cur[0];
    return Math.round(total / 60000);
  };
  // Sources that only guess sleep from phone use rank below real trackers.
  const weak = source => /screen ?time|offscreen|white noise|cosleep/i.test(source);
  // Asleep samples more than 2 h apart are separate sleeps; the longest is the night, the rest naps.
  function sessions(asleep) {
    const out = [];
    for (const s of [...asleep].sort((a, b) => a.start.at - b.start.at)) {
      const cur = out.at(-1);
      if (cur && s.start.at - cur.end <= 2 * 3600000) { cur.list.push(s); cur.end = Math.max(cur.end, s.end.at); }
      else out.push({ start: s.start.at, end: s.end.at, list: [s] });
    }
    return out;
  }
  function summarize(samples) {
    const nights = {};
    for (const s of samples) {
      const key = nightOf(s.start.wall);
      ((nights[key] ||= {})[s.source] ||= []).push(s);
    }
    const out = {};
    for (const [day, bySource] of Object.entries(nights)) {
      // Watch + iPhone (+ other apps) all write the same night: keep one source, the one with
      // stages, then a real tracker, then the most sleep. Adding sources up would double-count.
      const ranked = Object.entries(bySource).map(([source, list]) => {
        const asleep = list.filter(s => ASLEEP.includes(s.kind));
        return { source, list, asleep, staged: asleep.some(s => s.kind !== "asleep"), strong: !weak(source), total: minutes(asleep) };
      }).sort((a, b) => (b.staged - a.staged) || (b.strong - a.strong) || (b.total - a.total));
      const best = ranked[0];
      const inBedAll = ranked.flatMap(r => r.list.filter(s => s.kind === "inBed"));
      let night;
      if (best.asleep.length) {
        const parts = sessions(best.asleep);
        // A real night beats a longer daytime nap: pick the longest stretch that started outside 10:00–18:00 (M6-29).
        const nightParts = parts.filter(p => { const h = +p.list[0].start.wall.slice(11, 13); return h < 10 || h >= 18; });
        const main = (nightParts.length ? nightParts : parts).reduce((a, b) => (minutes(b.list) > minutes(a.list) ? b : a));
        const inMain = s => s.start.at < main.end && s.end.at > main.start;
        const of = kind => minutes(best.list.filter(s => s.kind === kind && inMain(s)));
        const first = main.list[0], last = main.list.reduce((m, s) => (s.end.at > m.end.at ? s : m));
        const hour = +first.start.wall.slice(11, 13);
        if (hour >= 10 && hour < 18) { // only a daytime sleep this day: a nap, no night recorded
          night = { asleep: 0, deep: 0, core: 0, rem: 0, awake: 0, nap: best.total, inBed: minutes(inBedAll), bed: "", wake: "", source: best.source };
        } else night = {
          asleep: minutes(main.list), deep: of("deep"), core: of("core"), rem: of("rem"), awake: of("awake"),
          nap: best.total - minutes(main.list), inBed: minutes(inBedAll),
          bed: first.start.wall.slice(11), wake: last.end.wall.slice(11), source: best.source,
        };
      } else {
        const first = best.list.reduce((m, s) => (s.start.at < m.start.at ? s : m)), last = best.list.reduce((m, s) => (s.end.at > m.end.at ? s : m));
        night = { asleep: 0, deep: 0, core: 0, rem: 0, awake: 0, nap: 0, inBed: minutes(inBedAll), bed: first.start.wall.slice(11), wake: last.end.wall.slice(11), source: best.source };
      }
      if (night.asleep || night.inBed || night.nap) out[day] = night;
    }
    return out;
  }

  async function readFile(file, onProgress, timeZone) {
    return (await readExport(file, onProgress, timeZone)).sleep;
  }
  // Quantities older than ~13 months are skipped while reading: they would be dropped by merge anyway.
  async function readExport(file, onProgress, timeZone, now = new Date().toISOString()) {
    const samples = [], qty = { steps: [], exercise: [], rhr: [], hrv: [], vo2: [] };
    const since = new Date(Date.parse(now) - 402 * 86400000).toISOString().slice(0, 10);
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    let stream, total = file.size;
    if (head[0] === 0x50 && head[1] === 0x4b) {
      const entry = pickExport(await zipEntries(file));
      if (!entry) throw new Error("no-export");
      stream = await entryStream(file, entry);
      total = entry.size;
    } else {
      stream = file.stream();
    }
    let exportedAt = "", profile = null;
    // Sleep older than the kept window is dropped while reading instead of held until the end (M6-19).
    await scanText(textChunks(counted(stream, total, onProgress)), s => { if (nightOf(s.start.wall) >= since) samples.push(s); }, timeZone, q => qty[q.key].push(q), since, (at, me) => { exportedAt = at; profile = me; });
    return { sleep: summarize(samples), steps: sumSteps(qty.steps), exercise: sumSteps(qty.exercise), profile, vitals: { rhr: dailyAverage(qty.rhr, 0), hrv: dailyAverage(qty.hrv, 0), vo2: dailyAverage(qty.vo2, 1) }, exportedAt };
  }
  // Newer export wins for the nights it contains; older nights stay. Only ~13 months are kept (a year plus the
  // month needed for "same time last year"):
  // the full history (back to 2019 here, ~190 KB) would ride along with every sync for nothing.
  // ponytail: fixed 400-day window; make it a setting if long-term sleep trends are ever shown.
  function merge(prev, nights, now = new Date().toISOString(), steps = {}, vitals = {}, exportedAt = "", exercise = {}, profile = null) {
    const cutoff = new Date(Date.parse(now) - 400 * 86400000).toISOString().slice(0, 10);
    const recent = all => Object.fromEntries(Object.entries(all).filter(([d]) => d >= cutoff));
    const old = prev && typeof prev === "object" ? prev : {};
    const days = Object.keys(nights).filter(d => d >= cutoff).sort();
    // An export older than the one already imported only fills days that are missing; it never replaces a day
    // a newer, more complete export already wrote (M6-7).
    const older = !!(exportedAt && old.exportedAt && exportedAt < old.exportedAt);
    const join = (had = {}, got = {}) => (older ? { ...got, ...had } : { ...had, ...got });
    const v = {};
    for (const k of ["rhr", "hrv", "vo2"]) v[k] = recent(join(old.vitals?.[k], vitals[k]));
    return {
      ...old,
      sleep: recent(join(old.sleep, nights)),
      steps: recent(join(old.steps, steps)),
      exercise: recent(join(old.exercise, exercise)),
      vitals: v,
      ...(profile && !older ? { profile } : {}),
      ...(exportedAt && !older ? { exportedAt } : {}),
      importedAt: now,
      lastImport: { nights: days.length, from: days[0] || "", to: days.at(-1) || "" },
    };
  }

  // ---- UI glue (browser only) ----
  const lang = () => (document.documentElement.lang || "zh").slice(0, 2);
  const say = (zh, en, de) => ({ en, de }[lang()] || zh);
  let busy = false;
  function pickAndImport(onStatus) {
    if (busy) return;
    let input = document.getElementById("healthImportInput");
    if (!input) {
      input = Object.assign(document.createElement("input"), { type: "file", id: "healthImportInput", hidden: true, accept: ".zip,.xml,application/zip,text/xml" });
      document.body.append(input);
      input.addEventListener("change", async () => {
        const file = input.files?.[0];
        input.value = "";
        if (!file) return;
        busy = true;
        const status = input._onStatus;
        try {
          // Wall clock times use the zone of the first import, so a later import while travelling does not shift
          // old nights by hours (M6-25).
          const timeZone = window.LifeLedgerData.read()?.health?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
          const { sleep: nights, steps, vitals, exportedAt, exercise, profile } = await readExport(file, pct => status?.(say(`正在读取 ${pct}%`, `Reading ${pct}%`, `Lese ${pct} %`)), timeZone);
          const n = Object.keys(nights).length;
          const hasVitals = Object.values(vitals).some(v => Object.keys(v).length); // vitals alone are a valid import (M6-17)
          if (!n && !Object.keys(steps).length && !hasVitals) throw new Error("no-sleep");
          window.LifeLedgerData.update(data => { data.health = { ...merge(data.health, nights, undefined, steps, vitals, exportedAt, exercise, profile), ...(timeZone ? { timeZone } : {}) }; });
          const state = window.LifeLedgerData.read();
          if (n) window.LifeLedgerTodayCards?.show("sleep");
          if (Object.keys(state.health.steps).length) window.LifeLedgerTodayCards?.show("steps");
          if (Object.keys(state.health.vitals.rhr).length) window.LifeLedgerTodayCards?.show("vitals");
          window.LifeLedgerPage?.renderToday();
          const sd = Object.keys(steps).length; // this import only, not everything imported before (M6-18)
          window.LifeLedgerPage.showToast(say(`已导入 ${n} 晚睡眠、${sd} 天步数`, `Imported ${n} nights of sleep, ${sd} days of steps`, `${n} Nächte Schlaf, ${sd} Tage Schritte importiert`));
        } catch (error) {
          console.error(error);
          const code = String(error?.message || "");
          window.LifeLedgerPage.showToast(code === "no-sleep" ? say("这个文件里没有睡眠记录", "No sleep records in this file", "Keine Schlafdaten in dieser Datei")
            : code === "no-decompress" ? say("这个浏览器太旧，解不开压缩包；先在“文件”里解压，再选 export.xml", "This browser can't unzip; unzip in Files and pick export.xml", "Dieser Browser kann nicht entpacken; in Dateien entpacken und export.xml wählen")
            : say("读不了这个文件：请选“健康”导出的 export.zip", "Can't read this file: pick the Health export.zip", "Datei nicht lesbar: bitte export.zip aus Health wählen"));
        } finally {
          busy = false;
          status?.("");
        }
      });
    }
    input._onStatus = onStatus;
    input.click();
  }

  globalThis.LifeLedgerHealth = { parseTime, nightOf, scanText, zipEntries, pickExport, summarize, sumSteps, dailyAverage, readFile, readExport, merge, pickAndImport, isBusy: () => busy };
})();
