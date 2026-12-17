// Apple Health sleep import: reads the iPhone "Export All Health Data" file (export.zip, or the
// export.xml inside it) on-device, keeps only sleep, and folds it into one summary per night.
// The zip is streamed (Blob.slice + DecompressionStream), never loaded whole: exports run to
// hundreds of MB even when sleep is only a few weeks. Nothing leaves the device except the
// per-night summary, which syncs with the rest of the state (state.health.sleep).
(() => {
  const SLEEP = '<Record type="HKCategoryTypeIdentifierSleepAnalysis"';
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

  // "2026-12-10 23:41:12 +0100" → { at: epoch ms, wall: "2026-12-10T23:41" }
  function parseTime(text) {
    const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2}):(\d{2}) ([+-])(\d{2})(\d{2})$/.exec(String(text || "").trim());
    if (!m) return null;
    const at = Date.parse(`${m[1]}T${m[2]}:${m[3]}:${m[4]}${m[5]}${m[6]}:${m[7]}`);
    return Number.isFinite(at) ? { at, wall: `${m[1]}T${m[2]}:${m[3]}` } : null;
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
  function sampleFromTag(tag) {
    const a = attrs(tag);
    const kind = KIND[a.value];
    const start = parseTime(a.startDate), end = parseTime(a.endDate);
    if (!kind || !start || !end || end.at <= start.at) return null;
    return { kind, source: (a.sourceName || "").replace(/&amp;/g, "&").replace(/&apos;|&#39;/g, "'").replace(/&quot;/g, '"'), start, end };
  }

  // Scans a stream of XML text chunks for sleep records without holding the file.
  async function scanText(chunks, onSample) {
    let carry = "";
    for await (const chunk of chunks) {
      const text = carry + chunk;
      let pos = 0, keepFrom = -1;
      for (;;) {
        const i = text.indexOf(SLEEP, pos);
        if (i < 0) break;
        const j = text.indexOf(">", i);
        if (j < 0) { keepFrom = i; break; }
        const s = sampleFromTag(text.slice(i, j + 1));
        if (s) onSample(s);
        pos = j + 1;
      }
      carry = keepFrom >= 0 ? text.slice(keepFrom) : text.slice(Math.max(pos, text.length - SLEEP.length));
    }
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
  function summarize(samples) {
    const nights = {};
    for (const s of samples) {
      const key = nightOf(s.start.wall);
      ((nights[key] ||= {})[s.source] ||= []).push(s);
    }
    const out = {};
    for (const [day, bySource] of Object.entries(nights)) {
      // Watch + iPhone (+ other apps) all write the same night: keep one source, the one with
      // stages, then the most sleep. Adding sources up would double-count.
      const ranked = Object.entries(bySource).map(([source, list]) => {
        const asleep = list.filter(s => ASLEEP.includes(s.kind));
        return { source, list, asleep, staged: asleep.some(s => s.kind !== "asleep"), total: minutes(asleep) };
      }).sort((a, b) => (b.staged - a.staged) || (b.total - a.total));
      const best = ranked[0];
      const of = kind => minutes(best.list.filter(s => s.kind === kind));
      const bed = (best.asleep.length ? best.asleep : best.list).reduce((m, s) => (s.start.at < m.start.at ? s : m));
      const wake = (best.asleep.length ? best.asleep : best.list).reduce((m, s) => (s.end.at > m.end.at ? s : m));
      const inBedAll = ranked.flatMap(r => r.list.filter(s => s.kind === "inBed"));
      const night = {
        asleep: best.total, deep: of("deep"), core: of("core"), rem: of("rem"), awake: of("awake"),
        inBed: minutes(inBedAll), bed: bed.start.wall.slice(11), wake: wake.end.wall.slice(11), source: best.source,
      };
      if (night.asleep || night.inBed) out[day] = night;
    }
    return out;
  }

  async function readFile(file, onProgress) {
    const samples = [];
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
    await scanText(textChunks(counted(stream, total, onProgress)), s => samples.push(s));
    return summarize(samples);
  }
  // Newer export wins for the nights it contains; older nights stay.
  function merge(prev, nights, now = new Date().toISOString()) {
    const days = Object.keys(nights).sort();
    return {
      ...(prev && typeof prev === "object" ? prev : {}),
      sleep: { ...(prev?.sleep || {}), ...nights },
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
          const nights = await readFile(file, pct => status?.(say(`正在读取 ${pct}%`, `Reading ${pct}%`, `Lese ${pct} %`)));
          const n = Object.keys(nights).length;
          if (!n) throw new Error("no-sleep");
          state.health = merge(state.health, nights);
          saveState();
          window.LifeLedgerTodayCards?.show("sleep");
          window.renderToday?.();
          showToast(say(`已导入 ${n} 晚睡眠`, `Imported ${n} nights of sleep`, `${n} Nächte Schlaf importiert`));
        } catch (error) {
          console.error(error);
          const code = String(error?.message || "");
          showToast(code === "no-sleep" ? say("这个文件里没有睡眠记录", "No sleep records in this file", "Keine Schlafdaten in dieser Datei")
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

  globalThis.LifeLedgerHealth = { parseTime, nightOf, scanText, zipEntries, pickExport, summarize, readFile, merge, pickAndImport, isBusy: () => busy };
})();
