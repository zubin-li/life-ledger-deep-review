/* Bank statement import — parse, plan, commit, undo. No DOM. FSL-1.1-MIT — Life Ledger project. */
(function (root) {
  const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
  const CP1252 = {
    0x80: "\u20AC", 0x82: "\u201A", 0x83: "\u0192", 0x84: "\u201E", 0x85: "\u2026", 0x86: "\u2020", 0x87: "\u2021",
    0x88: "\u02C6", 0x89: "\u2030", 0x8A: "\u0160", 0x8B: "\u2039", 0x8C: "\u0152", 0x8E: "\u017D", 0x91: "\u2018",
    0x92: "\u2019", 0x93: "\u201C", 0x94: "\u201D", 0x95: "\u2022", 0x96: "\u2013", 0x97: "\u2014", 0x98: "\u02DC",
    0x99: "\u2122", 0x9A: "\u0161", 0x9B: "\u203A", 0x9C: "\u0153", 0x9E: "\u017E", 0x9F: "\u0178",
  };

  function core() {
    return root.LifeLedgerLedger;
  }

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }
  // Undo compares against this post-import image; call again after the wizard applies its own picks.
  function sealImportUndo(ledger, batchId) {
    const batch = ledger.meta?.importBatches?.find(b => b.id === batchId);
    if (!batch) return ledger;
    const affected = new Set([...(batch.newTxIds || []), ...(batch.merges || []).map(m => m.txId), ...(batch.transferLinks || []).flatMap(l => l.txIds || [])]);
    batch.undoAfter = ledger.transactions.filter(t => affected.has(t.id)).map(clone);
    return ledger;
  }


  function createId() {
    if (root.crypto?.randomUUID) return root.crypto.randomUUID();
    return `import-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
  }

  function decodeBytes(uint8) {
    const u8 = uint8 instanceof Uint8Array ? uint8 : new Uint8Array(uint8 || []);
    // Excel's "Unicode text" export is UTF-16 with a byte-order mark (M3-34).
    if (u8[0] === 0xff && u8[1] === 0xfe) return new TextDecoder("utf-16le").decode(u8.subarray(2));
    if (u8[0] === 0xfe && u8[1] === 0xff) return new TextDecoder("utf-16be").decode(u8.subarray(2));
    // Valid UTF-8 is UTF-8: a real Windows-1252 export with any umlaut or € fails the strict decode.
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(u8);
    } catch {
      return decodeCp1252(u8);
    }
  }

  function decodeCp1252(u8) {
    let out = "";
    for (let i = 0; i < u8.length; i++) {
      const b = u8[i];
      out += b >= 0x80 && CP1252[b] ? CP1252[b] : String.fromCharCode(b);
    }
    return out;
  }

  async function parseFile(bytes, name = "") {
    // A bank statement is far below 8 MB; anything larger would freeze the page while it is paired (M3-30).
    const size = bytes?.byteLength ?? bytes?.length ?? 0;
    if (!/\.xlsx$/i.test(name) && size > 8 * 1024 * 1024) throw new Error("Statement file is too large (over 8 MB). Export a shorter date range.");
    if (!/\.xlsx$/i.test(name)) return parseStatement(decodeBytes(bytes));
    // Read the ZIP directory so files written with data descriptors also work.
    const data = new Uint8Array(bytes);
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const fail = () => { throw new Error("Unreadable XLSX: expected an unencrypted bank statement in sheet1 with date and amount columns."); };
    const limit = 16 * 1024 * 1024;
    if (data.length < 22 || data.length > 32 * 1024 * 1024) return fail();
    let end = data.length - 22;
    while (end >= Math.max(0, data.length - 65557) && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < Math.max(0, data.length - 65557)) return fail();
    if (end + 22 + view.getUint16(end + 20, true) !== data.length) return fail();
    if (view.getUint16(end + 4, true) || view.getUint16(end + 6, true)) return fail();
    const count = view.getUint16(end + 10, true);
    let at = view.getUint32(end + 16, true);
    if (count > 4096 || at + view.getUint32(end + 12, true) > end) return fail();
    const xml = {};
    for (let i = 0; i < count; i++) {
      if (at + 46 > end || view.getUint32(at, true) !== 0x02014b50) return fail();
      const flags = view.getUint16(at + 8, true);
      const method = view.getUint16(at + 10, true);
      const size = view.getUint32(at + 20, true);
      const expanded = view.getUint32(at + 24, true);
      const nameSize = view.getUint16(at + 28, true);
      const next = at + 46 + nameSize + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
      if (next > end) return fail();
      const path = new TextDecoder().decode(data.subarray(at + 46, at + 46 + nameSize));
      if (path === "xl/sharedStrings.xml" || path === "xl/worksheets/sheet1.xml") {
        const local = view.getUint32(at + 42, true);
        if (flags & 1 || ![0, 8].includes(method) || expanded > limit || local + 30 > data.length
          || view.getUint32(local, true) !== 0x04034b50) return fail();
        const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
        if (start + size > at) return fail();
        let content = data.subarray(start, start + size);
        if (method === 8) {
          try {
            const reader = new Blob([content]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
            const chunks = [];
            let length = 0;
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              length += value.length;
              if (length > expanded || length > limit) { await reader.cancel(); return fail(); }
              chunks.push(value);
            }
            content = new Uint8Array(length);
            let offset = 0;
            for (const chunk of chunks) { content.set(chunk, offset); offset += chunk.length; }
          } catch { return fail(); }
        }
        if (content.length !== expanded) return fail();
        let crc = 0xffffffff;
        for (const byte of content) {
          crc ^= byte;
          for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
        }
        if (((crc ^ 0xffffffff) >>> 0) !== view.getUint32(at + 16, true)) return fail();
        xml[path] = new TextDecoder().decode(content);
      }
      at = next;
    }
    const sheet = xml["xl/worksheets/sheet1.xml"];
    if (!sheet || !/<worksheet\b/.test(sheet)) return fail();
    const unescapeXml = s => s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, entity) => {
      if (entity[0] !== "#") return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[entity.toLowerCase()];
      const n = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
    });
    const texts = s => [...s.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(m => unescapeXml(m[1])).join("");
    const shared = [...(xml["xl/sharedStrings.xml"] || "").matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m => texts(m[1]));
    const records = [];
    for (const row of sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const cells = [];
      for (const cell of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = cell[1].match(/\br=["']([A-Z]+)\d+["']/);
        if (!ref) return fail();
        let col = 0;
        for (const letter of ref[1]) col = col * 26 + letter.charCodeAt(0) - 64;
        if (col > 256) return fail();
        const type = cell[1].match(/\bt=["']([^"']+)["']/)?.[1];
        const body = cell[2] || "";
        const value = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1] || "";
        if (type === "s" && (!/^\d+$/.test(value) || shared[Number(value)] === undefined)) return fail();
        cells[col - 1] = type === "s" ? shared[Number(value)] : type === "inlineStr" ? texts(body) : unescapeXml(value);
      }
      records.push(Array.from({ length: cells.length }, (_, i) => `"${String(cells[i] || "").replace(/"/g, '""')}"`).join(";"));
    }
    const parsed = parseStatement(records.join("\n"));
    const m = parsed.guessedMapping;
    if (parsed.headerIndex < 0 || !(m.date >= 0 && (m.amount >= 0 || m.soll >= 0 || m.haben >= 0))) return fail();
    return parsed;
  }

  // Only a day that exists on the calendar: 31.02. is unreadable, not booked as a date that never was (M3-15).
  function realIso(iso) {
    // A year like 9999 is a typo; listed as unreadable instead of stretching every month range to it (M3-16).
    if (!ISO_DATE.test(iso) || iso < "1970" || iso > "2199") return "";
    const at = new Date(`${iso}T12:00:00Z`);
    return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === iso ? iso : "";
  }

  function parseGermanDate(value) {
    const s = String(value || "").trim().replace(/^"|"$/g, "");
    // An Excel date cell holds a day count from 1899-12-30 (M3-48); 20000–80000 is 1954–2119.
    if (/^\d{5}(?:\.\d+)?$/.test(s) && Number(s) >= 20000 && Number(s) <= 80000) {
      return new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 864e5).toISOString().slice(0, 10);
    }
    let m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
    if (m) {
      // German order (day first) unless that cannot be a date and the US order can: 12/31/2026 (M3-15).
      let [first, second] = [Number(m[1]), Number(m[2])];
      if (s.includes("/") && second > 12 && first <= 12) [first, second] = [second, first];
      const iso = `${m[3]}-${String(second).padStart(2, "0")}-${String(first).padStart(2, "0")}`;
      return realIso(iso);
    }
    m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{2})$/);
    if (m) {
      const yr = Number(m[3]);
      const full = yr >= 70 ? 1900 + yr : 2000 + yr;
      const day = m[1].padStart(2, "0");
      const month = m[2].padStart(2, "0");
      const iso = `${full}-${month}-${day}`;
      return realIso(iso);
    }
    return realIso(s);
  }

  // ponytail: 10 billion in any currency; larger values are typos or overflow, listed as unreadable.
  const MAX_AMOUNT_MINOR = 1e12;

  // One reader for every statement amount (M3-12/M3-13): exactly one sign, digits with "." or "," separators.
  // The last separator is the decimal point when 1–2 digits follow it, otherwise a thousands separator, so
  // "1.200" and "1,200" are 1200 everywhere — the same rule as the entry form (core parseMoneyInput).
  function parseGermanAmount(value) {
    let s = String(value || "").trim().replace(/^"|"$/g, "").replace(/["']/g, "").replace(/\s/g, "").replace(/€|EUR$/gi, "");
    if (!s) return null;
    let sign = 1;
    if (s.endsWith("-")) {
      sign = -1;
      s = s.slice(0, -1);
    } else if (s.startsWith("-")) {
      sign = -1;
      s = s.slice(1);
    } else if (s.startsWith("+")) {
      s = s.slice(1);
    }
    if (!/^\d[\d.,]*$/.test(s) && !/^[.,]\d{1,2}$/.test(s)) return null;
    const lastSep = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
    const decimals = lastSep >= 0 ? s.length - lastSep - 1 : 0;
    const whole = lastSep >= 0 && decimals >= 1 && decimals <= 2 ? s.slice(0, lastSep) : s;
    // Thousands groups must be real groups ("1.200.000"), so a date such as "31.10.2026" is not an amount.
    if (/[.,]/.test(whole) && (/[.]/.test(whole) && /[,]/.test(whole) || !/^\d{1,3}([.,]\d{3})+$/.test(whole))) return null;
    if (whole !== s && whole.includes(s[lastSep])) return null; // "1.234.56": the decimal mark cannot also group
    s = whole === s ? s.replace(/[.,]/g, "") : `${whole.replace(/[.,]/g, "")}.${s.slice(lastSep + 1)}`;
    const minor = Math.round(Number(s || "0") * 100);
    if (!Number.isFinite(minor) || Math.abs(minor) > MAX_AMOUNT_MINOR) return null;
    return sign * minor;
  }

  function parseDecimalAmount(value) {
    return parseGermanAmount(String(value || "").replace(/€|EUR$/gi, ""));
  }

  function splitCsvRecords(text, delimiter) {
    const rows = [];
    let row = [];
    let cell = "";
    let inQ = false;
    const delim = delimiter || ";";
    const src = String(text || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      const next = src[i + 1];
      if (ch === '"') {
        if (inQ && next === '"') { cell += '"'; i++; }
        else inQ = !inQ;
      } else if (!inQ && ch === delim) {
        row.push(cell);
        cell = "";
      } else if (!inQ && ch === "\n") {
        row.push(cell);
        if (row.length > 1 || row[0] !== "" || rows.length) rows.push(row);
        row = [];
        cell = "";
      } else cell += ch;
    }
    row.push(cell);
    if (row.length > 1 || row[0] !== "" || rows.length) rows.push(row);
    return rows.map(r => r.map(c => c.replace(/^"|"$/g, "").replace(/""/g, '"').trim()));
  }

  function normHeader(c) {
    return String(c || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/\s+/g, " ");
  }

  const BANK_LABELS = {
    sparkasse: "Sparkasse", ing: "ING", dkb: "DKB", n26: "N26", comdirect: "comdirect",
    commerzbank: "Commerzbank", deutsche: "Deutsche Bank", postbank: "Postbank",
    kreditkarte: "Kreditkarte", "amex-de": "American Express",
  };

  function suggestAccount(ledger, parsed, proposals = []) {
    const iban = String(parsed.meta?.ownIban || "").replace(/\s/g, "").toUpperCase();
    const name = BANK_LABELS[parsed.presetId] || "Bank";
    const accounts = (ledger.accounts || []).filter(a => !a.archived);
    const ibanOf = a => String(a.iban || "").replace(/\s/g, "").toUpperCase();
    const nameMatches = a => {
      const key = personKey(a.name);
      return (` ${key} `).includes(` ${personKey(name)} `)
        || (parsed.presetId === "amex-de" && /\bamex\b/.test(key));
    };
    const match = (iban && accounts.find(a => ibanOf(a) === iban))
      || accounts.find(a => nameMatches(a) && !(iban && ibanOf(a) && ibanOf(a) !== iban));
    if (match) return { accountId: match.id, proposal: null };
    const proposal = proposals.find(a => a.name === name && ibanOf(a) === iban) || {
      id: createId(), name, currency: "EUR", kind: /amex|kreditkarte/.test(parsed.presetId) ? "credit" : "checking",
      icon: "wallet", color: "sage", archived: false, openingBalanceMinor: 0, openingDate: "",
      ...(iban ? { iban } : {}),
    };
    return { accountId: proposal.id, proposal };
  }

  const PRESETS = [
    {
      id: "sparkasse",
      detect: cols => cols.some(c => /^(auftragskonto|order account)$/i.test(c)) && cols.some(c => /^(buchungstag|day of entry)$/i.test(c)),
      guess: cols => {
        const ix = name => cols.findIndex(c => name.test(c));
        return {
          date: ix(/buchungstag|day of entry/i),
          bookingDate: ix(/valutadatum|value date/i),
          payee: ix(/beguenstigter|begünstigter|zahlungspflichtiger|beneficiary\/payer/i),
          text: ix(/verwendungszweck|^purpose$/i),
          text2: ix(/buchungstext|posting text/i),
          iban: ix(/account number \/ iban|kontonummer\/iban/i),
          amount: ix(/^(betrag|amount)$/i),
          currency: ix(/waehrung|währung|currency/i),
          status: ix(/^info$/i),
        };
      },
    },
    {
      id: "ing",
      detect: cols => cols[0] === "Buchung" && cols.some(c => /wertstellung/i.test(c)) && cols.some(c => /betrag/i.test(c)),
      guess: cols => ({
        date: cols.indexOf("Buchung"),
        bookingDate: cols.findIndex(c => /wertstellung/i.test(c)),
        payee: cols.findIndex(c => /auftraggeber|empf/i.test(c)),
        text: cols.findIndex(c => /buchungstext/i.test(c)),
        text2: cols.findIndex(c => /verwendungszweck/i.test(c)),
        amount: cols.findIndex(c => /^betrag$/i.test(c)),
        currency: cols.filter(c => /währung|waehrung/i.test(c)).pop() ? cols.lastIndexOf(cols.find(c => /währung|waehrung/i.test(c))) : -1,
        status: cols.findIndex(c => /buchungstext/i.test(c)),
      }),
    },
    {
      id: "dkb",
      detect: cols =>
        cols.some(c => /^buchungsdatum$/i.test(c))
        && cols.some(c => /^status$/i.test(c))
        && cols.some(c => /betrag/i.test(c))
        && !cols.some(c => /^soll$/i.test(c)),
      guess: cols => ({
        date: cols.findIndex(c => /^buchungsdatum$/i.test(c)),
        bookingDate: cols.findIndex(c => /wertstellung/i.test(c)),
        payee: cols.findIndex(c => /zahlungsempf/i.test(c)),
        payer: cols.findIndex(c => /zahlungspflicht/i.test(c)),
        text: cols.findIndex(c => /verwendungszweck/i.test(c)),
        amount: cols.findIndex(c => /betrag/i.test(c)),
        status: cols.findIndex(c => /^status$/i.test(c)),
        currency: -1,
      }),
    },
    {
      id: "n26",
      detect: cols => cols.some(c => /amount \(eur\)/i.test(c)) && (
        cols.some(c => /booking date/i.test(c)) || cols.some(c => /^payee$/i.test(String(c || "").trim()))
      ),
      guess: cols => {
        const ix = re => cols.findIndex(c => re.test(c));
        const date = ix(/booking date/i);
        const payee = ix(/partner name/i);
        const type = ix(/^type$/i);
        const originalAmount = ix(/original amount/i);
        const originalCurrency = ix(/original currency/i);
        return {
          date: date >= 0 ? date : ix(/^date$/i),
          bookingDate: ix(/value date/i),
          payee: payee >= 0 ? payee : ix(/^payee$/i),
          text: ix(/payment reference/i),
          amount: ix(/amount \(eur\)/i),
          currency: -1,
          status: type >= 0 ? type : ix(/transaction type/i),
          iban: ix(/partner iban/i),
          originalAmount: originalAmount >= 0 ? originalAmount : ix(/amount \(foreign currency\)/i),
          originalCurrency: originalCurrency >= 0 ? originalCurrency : ix(/type foreign currency/i),
          fxRate: ix(/exchange rate/i),
        };
      },
    },
    {
      id: "kreditkarte",
      detect: cols => cols.some(c => /^soll$/i.test(c)) && cols.some(c => /^haben$/i.test(c)) && cols.some(c => /beschreibung/i.test(c)),
      guess: cols => ({
        date: cols.findIndex(c => /belegdatum/i.test(c)),
        bookingDate: cols.findIndex(c => /^buchungsdatum$/i.test(c)),
        text: cols.findIndex(c => /beschreibung/i.test(c)),
        soll: cols.findIndex(c => /^soll$/i.test(c)),
        haben: cols.findIndex(c => /^haben$/i.test(c)),
        status: cols.findIndex(c => /^status$/i.test(c)),
        bankId: cols.findIndex(c => /referenz/i.test(c)),
        currency: -1,
      }),
    },
    {
      // ponytail: only the known AMEX DE columns — a generic Datum/Betrag file must not have its signs flipped
      id: "amex-de",
      detect: cols => {
        const cells = cols.map(c => String(c || "").trim());
        const has = re => cells.some(c => re.test(c));
        if (!has(/^datum$/i) || !has(/^beschreibung$/i) || !has(/^betrag$/i)) return false;
        if (has(/^soll$/i) || has(/^haben$/i)) return false;
        return cells.every(c => /^(datum|beschreibung|betrag|karteninhaber|konto #|erweiterte details|weitere details|kategorie|erscheint auf ihrer abrechnung als|adresse|stadt|plz|land|betreff)$/i.test(c));
      },
      guess: cols => ({
        date: cols.findIndex(c => /^datum$/i.test(c)),
        payee: cols.findIndex(c => /erscheint auf ihrer abrechnung als/i.test(c)),
        text: cols.findIndex(c => /^beschreibung$/i.test(c)),
        amount: cols.findIndex(c => /^betrag$/i.test(c)),
        currency: -1,
      }),
    },
  ];

  function detectDelimiter(lines) {
    let semi = 0;
    let comma = 0;
    // Excel's Unicode-text export separates columns with tabs (M3-34).
    const tabs = lines.slice(0, 40).filter(line => line.includes("\t")).length;
    if (tabs && tabs >= lines.slice(0, 40).filter(line => line.trim()).length / 2
      && !lines.slice(0, 40).some(line => line.includes(";"))) return "\t";
    for (const line of lines.slice(0, 40)) {
      if (!line.trim()) continue;
      const qSemi = (line.match(/;/g) || []).length;
      const qComma = (line.match(/,/g) || []).length;
      if (qSemi >= qComma) semi += qSemi;
      else comma += qComma;
    }
    return comma > semi ? "," : ";";
  }

  function findHeader(records) {
    for (let i = 0; i < records.length; i++) {
      const cols = records[i].map(normHeader);
      const raw = records[i];
      const preset = PRESETS.find(p => p.detect(raw) || p.detect(cols));
      if (preset) return { headerIndex: i, columns: raw, preset };
    }
    for (let i = 0; i < records.length; i++) {
      const cols = records[i];
      const joined = cols.join(";").toLowerCase();
      if (/(datum|buchung|date|betrag|amount|soll)/.test(joined) && cols.length >= 3) {
        return { headerIndex: i, columns: cols, preset: null };
      }
    }
    return { headerIndex: -1, columns: [], preset: null };
  }

  function extractMeta(records, headerIndex) {
    const meta = { closingBalanceMinor: null, closingBalanceDate: "" };
    for (let i = 0; i < headerIndex && i < records.length; i++) {
      const line = records[i].join(";");
      const low = line.toLowerCase();
      if (/^erstellt für\s*;*$/i.test(line.trim())) {
        const next = records.slice(i + 1, headerIndex).find(r => r.some(c => String(c).trim()));
        const name = next?.map(c => String(c).trim()).filter(Boolean).join(" ");
        if (name && name.length <= 160 && !/konto|datum|betrag|transaktion/i.test(name)) meta.ownerName = name;
      }
      if (/kontostand|neuer saldo/.test(low)) {
        for (const cell of records[i]) {
          const amt = parseGermanAmount(cell);
          if (amt !== null) meta.closingBalanceMinor = amt;
        }
        const dm = line.match(/(\d{1,2}\.\d{1,2}\.\d{4})/);
        if (dm) meta.closingBalanceDate = parseGermanDate(dm[1]);
      }
      if (records[i][0] && /^saldo$/i.test(records[i][0].trim())) {
        const amt = parseGermanAmount(records[i][1]);
        if (amt !== null) meta.closingBalanceMinor = amt;
      }
      const z0 = String(records[i][0] || "").trim().toLowerCase();
      if (z0 === "zeitraum" || z0 === "abrechnungszeitraum") {
        const joined = records[i].join(";");
        const range = joined.match(/(\d{1,2}\.\d{1,2}\.\d{4})\s*-\s*(\d{1,2}\.\d{1,2}\.\d{4})/);
        if (range) meta.closingBalanceDate = parseGermanDate(range[2]);
      }
    }
    return meta;
  }

  const UNIFIED_FIELDS = ["date", "amount", "currency", "payee", "description", "category", "type"];

  function extractAiCsvPayload(text) {
    const src = String(text || "");
    let body = src.trim();
    const fence = body.match(/```(?:csv)?\s*([\s\S]*?)```/i);
    if (fence) body = fence[1].trim();
    let aiReport = null;
    const report = src.match(/ROWS\s*=\s*(\d+)\s+TOTAL\s*=\s*([-+]?\d+(?:\.\d+)?)/i);
    if (report) {
      aiReport = { rows: Number(report[1]), totalMinor: Math.round(Number(report[2]) * 100) };
    }
    body = body.replace(/^\s*ROWS\s*=\s*\d+\s+TOTAL\s*=\s*[-+]?\d+(?:\.\d+)?\s*$/gim, "").trim();
    return { body, aiReport };
  }

  function tryUnifiedParse(text) {
    const { body, aiReport } = extractAiCsvPayload(text);
    const records = splitCsvRecords(body, ",");
    let headerIndex = -1;
    let fieldMap = null;
    let columns = [];
    for (let i = 0; i < Math.min(records.length, 8); i++) {
      const cols = records[i].map(c => String(c || "").trim().toLowerCase());
      const have = new Set(cols);
      if (UNIFIED_FIELDS.every(f => have.has(f))) {
        headerIndex = i;
        columns = records[i].map(c => String(c || "").trim());
        fieldMap = Object.fromEntries(UNIFIED_FIELDS.map(f => [f, cols.indexOf(f)]));
        if (have.has("account")) fieldMap.account = cols.indexOf("account");
        break;
      }
    }
    if (headerIndex < 0 || !fieldMap) return null;
    const rows = records.slice(headerIndex + 1).filter(r => r.some(c => String(c || "").trim() !== ""));
    return { headerIndex, columns, rows, fieldMap, aiReport, delimiter: "," };
  }

  function resolveCategoryByLabel(ledger, label, lang) {
    const name = String(label || "").trim();
    if (!name) return "";
    const L = core();
    const base = L?.normalize ? L.normalize(ledger, { lang }) : ledger;
    const needle = name.toLowerCase();
    const hit = (base.categories || []).find(c => !c.archived && !c.isGroup && (
      (c.name || "").toLowerCase() === needle
      || (c.nameZh || "").toLowerCase() === needle
      || (c.nameDe || "").toLowerCase() === needle
      || (L?.localizedCategoryName && L.localizedCategoryName(c, lang).toLowerCase() === needle)
    ));
    return hit?.id || "";
  }

  function fallbackCategoryId(ledger, amountMinor) {
    const kind = amountMinor >= 0 ? "income" : "expense";
    const slug = kind === "income" ? "other-income" : "other";
    const categories = ledger.categories || [];
    const bySlug = categories.find(c => !c.archived && !c.isGroup && c.kind === kind && c.defaultSlug === slug);
    if (bySlug) return bySlug.id;
    return categories.find(c => !c.archived && !c.isGroup && c.kind === kind && /^(other|sonstiges|其他)$/i.test(c.name))?.id || "";
  }

  function personKey(name) {
    return String(name || "")
      .normalize("NFD").replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .split(" ")
      .filter(Boolean)
      .sort()
      .join(" ");
  }

  function payeeMatchesOwner(row, ledger) {
    if (core().isLivingExpenseIncome(row)) return false;
    const payeeKey = personKey(([row?.payee, row?.text, row?.note].find(s => typeof s === "string" && s.trim()) || "").split(/\s*[—–]\s*/)[0]);
    if (!payeeKey) return false;
    const owners = (ledger?.settings?.ownerNames || []).map(personKey).filter(Boolean);
    return owners.includes(payeeKey);
  }

  function cardRepaymentAccount(row, ledger) {
    if (row.amountMinor >= 0 || !core().isCreditCardBill([row.payee, row.text, row.note].filter(Boolean).join(" "))) return null;
    const cards = ledger.accounts.filter(a => a.kind === "credit" && !a.archived && a.id !== row.accountId && moneyCurrency(a) === moneyCurrency(row));
    const text = [row.payee, row.text, row.note].filter(Boolean).join(" ").toLowerCase();
    const issuers = [/american express|\bamex\b/, /barclay/, /advanzia/, /\bvisa\b/, /mastercard/];
    const issuer = issuers.find(re => re.test(text));
    const matches = issuer ? cards.filter(a => issuer.test(a.name.toLowerCase())) : [];
    if (matches.length === 1) return matches[0];
    if (!issuer && cards.length === 1) return cards[0];
    return null;
  }

  function missingCardStatements(ledger) {
    const gaps = new Map();
    for (const tx of ledger.transactions) {
      if (tx.source !== "import") continue;
      const card = cardRepaymentAccount(tx, ledger);
      if (!card) continue;
      const month = tx.date.slice(0, 7);
      if (ledger.transactions.some(row => row.accountId === card.id && row.source === "import" && moneyCurrency(row) === moneyCurrency(tx) && row.date.startsWith(month))) continue;
      if (!gaps.has(card.id)) gaps.set(card.id, { accountId: card.id, name: card.name, months: new Set() });
      gaps.get(card.id).months.add(month);
    }
    return [...gaps.values()].flatMap(gap => {
      const ranges = [];
      for (const month of [...gap.months].sort()) {
        const previous = ranges.at(-1);
        if (previous && core().shiftYm(previous.end, 1) === month) previous.end = month;
        else ranges.push({ accountId: gap.accountId, name: gap.name, start: month, end: month });
      }
      return ranges;
    });
  }

  /** Re-evaluate automatic repayments against this card's preceding 45-day statement window.
   * Missing statements leave an expense; importing their rows later replaces it with a transfer. */
  function repairCardRepayments(ledger) {
    const cardRows = new Map();
    for (const tx of ledger.transactions) {
      if (tx.source !== "import") continue;
      if (!cardRows.has(tx.accountId)) cardRows.set(tx.accountId, []);
      cardRows.get(tx.accountId).push(tx);
    }
    let changed = 0;
    const transactions = ledger.transactions.map(tx => {
      if (tx.accountTransfer || tx.amountMinor >= 0 || tx.source !== "import" || tx.categorySource === "manual") return tx;
      const card = cardRepaymentAccount(tx, ledger);
      if (!card || (!tx.transfer && !tx.categoryReason && tx.importBatchId)) return tx;
      const cat = ledger.categories.find(c => c.id === tx.categoryId);
      if (cat && cat.defaultSlug !== "credit-card" && !/^fallback/.test(tx.categoryReason || "")) return tx;
      if (tx.categoryReason === "saved category rule" || (tx.transfer && tx.transferAccountId && tx.transferAccountId !== card.id)) return tx;
      // Explicit pair confirmations are authoritative and never recomputed.
      if (ledger.meta?.importBatches?.some(b => b.transferLinks?.some(link => link.txIds?.includes(tx.id)))) return tx;
      // Only re-evaluate transfers this rule set itself; manual or legacy ones are the user's call.
      if (tx.transfer && tx.categoryReason !== "issuer: card repayment transfer") return tx;
      // ponytail: coverage = any same-currency card row 1–45 days before (owner-tested rule); an exact
      // statement-total match was tried for M3-4 but breaks fees/carry-over, so it waits for a product decision.
      const covered = (cardRows.get(card.id) || []).some(row => moneyCurrency(row) === moneyCurrency(tx) && row.date < tx.date && dayDiff(row.date, tx.date) <= 45);
      const categoryId = covered ? "" : ledger.categories.find(c => !c.archived && c.defaultSlug === "credit-card")?.id;
      if (categoryId === undefined) return tx;
      const categoryReason = covered ? "issuer: card repayment transfer" : "issuer: card statement missing";
      const transferAccountId = covered ? card.id : "";
      if (!!tx.transfer === covered && tx.categoryId === categoryId && tx.categoryReason === categoryReason && (tx.transferAccountId || "") === transferAccountId) return tx;
      changed += 1;
      return { ...tx, transfer: covered, transferAccountId, categoryId, categoryReason };
    });
    return changed ? { ledger: { ...ledger, transactions }, changed } : { ledger, changed };
  }

  /** Rules improve after rows were imported. Re-run them on rows a rule (not the user, not the statement) classified,
   * then re-evaluate card repayments. Explicit manual categories are preserved; legacy private receipts
   * without provenance are repaired only when the person-name rule identifies other income. */
  function refreshImportedRows(ledger) {
    const lite = ruleLedger(ledger);
    let changed = 0;
    const transactions = ledger.transactions.map(tx => {
      if (tx.source === "import" && tx.transfer && !tx.accountTransfer
        && tx.categoryReason === "matched account owner: transfer" && core().isLivingExpenseIncome(tx)) {
        const categoryId = fallbackCategoryId(ledger, tx.amountMinor);
        if (!categoryId) return tx;
        changed += 1;
        return { ...tx, transfer: false, transferAccountId: "", categoryId, categoryReason: "matched living expenses" };
      }
      const legacyOther = !tx.categoryReason && tx.categorySource !== "manual"
        && ledger.categories.some(c => c.id === tx.categoryId && c.defaultSlug === "other");
      if (tx.source !== "import" || tx.transfer || tx.accountTransfer || tx.recurringId
        || tx.categorySource === "manual") return tx;
      const auto = legacyOther || /^(matched |fallback|student services|refund)/.test(tx.categoryReason || "");
      if (!auto && (tx.categoryReason || tx.amountMinor <= 0)) return tx;
      const g = core()?.guessCategory?.(lite, tx.note, tx.amountMinor, { bankImport: true, normalized: true });
      if (!auto && g?.categoryReason !== "matched private income") return tx;
      // Only a real rule hit moves a row; "no rule matched" keeps it where it is (review queue, user choice later).
      if (!g?.categoryId || g.categoryId === tx.categoryId || /^fallback/.test(g.categoryReason || "")) return tx;
      changed += 1;
      return { ...tx, categoryId: g.categoryId, categoryReason: g.categoryReason || tx.categoryReason };
    });
    const cards = repairCardRepayments(changed ? { ...ledger, transactions } : ledger);
    return { ledger: cards.ledger, changed: changed + cards.changed };
  }

  function isCardPaymentCredit(row, ledger) {
    if (row.amountMinor <= 0 || !ledger.accounts.some(a => a.id === row.accountId && a.kind === "credit")) return false;
    const text = [row.payee, row.text, row.purpose, row.note].filter(Boolean).join(" ").normalize("NFD").replace(/\p{M}/gu, "");
    return /(?:zahlung|uberweisung)(?:\s*\/\s*(?:zahlung|uberweisung))?\s+erhalten|payment\s+received/i.test(text);
  }

  function isRepaymentTransferRow(row, ledger) {
    return payeeMatchesOwner(row, ledger);
  }

  function buildAiImportPrompt(ledger, options = {}) {
    const L = core();
    const lang = String(options.lang || "en").slice(0, 2);
    const base = L?.normalize ? L.normalize(ledger, { lang }) : ledger;
    const loc = cat => (L?.localizedCategoryName ? L.localizedCategoryName(cat, lang) : cat.name) || cat.name;
    const expense = base.categories.filter(c => c.kind === "expense" && !c.archived && !c.isGroup).map(loc);
    const income = base.categories.filter(c => c.kind === "income" && !c.archived && !c.isGroup).map(loc);
    const cc = base.categories.find(c => c.kind === "expense" && !c.archived && c.defaultSlug === "credit-card");
    const ccName = cc ? loc(cc) : ({ zh: "信用卡还款", de: "Kreditkartenabrechnung" }[lang] || "Credit card bill");
    const header = "date,amount,currency,payee,description,category,type,account";
    const intro = {
      zh: "请把这个月的全部账单（PDF、截图或 CSV）一起附上，并输出每一行。不要跳过或合并任何一行。",
      en: "Attach every statement for the month (PDF, screenshot, or CSV) and output every row. Do not skip or merge rows.",
      de: "Hänge alle Auszüge dieses Monats an (PDF, Screenshot oder CSV) und gib jede Zeile aus. Keine Zeilen auslassen oder zusammenfassen.",
    }[lang] || "Attach every statement for the month (PDF, screenshot, or CSV) and output every row. Do not skip or merge rows.";
    const rules = {
      zh: [
        `输出为 UTF-8 CSV，表头必须完全是：${header}`,
        "date：ISO 格式 YYYY-MM-DD",
        "amount：带符号的小数，点号分隔（支出为负，收入为正）",
        "currency：ISO 货币代码",
        "payee、description：原文尽量保留",
        `category：以下名称之一（当前界面语言），不确定则留空：\n支出：${expense.join("、")}\n收入：${income.join("、")}`,
        "type：按金额符号填 income 或 expense。不要自行判断转账，应用会把不同账单里符号相反、金额相同、日期接近的行配成一对。",
        "account：填写这一行来自哪一份账单或哪张卡。同一份账单用同一个名称；只有一份账单时可以留空。",
        `信用卡账单扣款（American Express、Visa、Mastercard 等）仍要输出，类别用「${ccName}」。`,
        "只在一个代码块内输出 CSV，不要其他说明",
        "代码块后单独一行：ROWS=<行数> TOTAL=<金额合计>",
      ],
      en: [
        `UTF-8 CSV, comma-separated, header exactly: ${header}`,
        "date: ISO YYYY-MM-DD; amount: signed decimal with a dot (expenses negative, income positive)",
        "currency: ISO code; payee and description: as on the statement",
        `category: one of these names (current UI language), or empty if unsure:\nExpenses: ${expense.join(", ")}\nIncome: ${income.join(", ")}`,
        "type: income or expense according to the sign. Do not try to detect transfers — the app pairs rows from different statements that have opposite signs, the same amount, and close dates.",
        "account: the statement or card name this row comes from. Use one name per statement; leave it empty when there is only one statement.",
        `Still output credit-card bill payments (American Express, Visa, Mastercard, …) and set category to "${ccName}".`,
        "Output ONLY the CSV inside one fenced code block",
        "After the block, one line: ROWS=<count> TOTAL=<sum of amounts>",
      ],
      de: [
        `UTF-8-CSV, kommagetrennt, Kopfzeile genau: ${header}`,
        "date: ISO YYYY-MM-DD; amount: vorzeichenbehaftete Dezimalzahl mit Punkt (Ausgaben negativ, Einnahmen positiv)",
        "currency: ISO-Code; payee und description: wie im Auszug",
        `category: einer dieser Namen (aktuelle UI-Sprache), sonst leer:\nAusgaben: ${expense.join(", ")}\nEinnahmen: ${income.join(", ")}`,
        "type: income oder expense nach dem Vorzeichen. Überweisungen nicht selbst erkennen — die App paart Zeilen aus verschiedenen Auszügen mit entgegengesetztem Vorzeichen, gleichem Betrag und nahem Datum.",
        "account: Name des Auszugs oder der Karte, aus dem die Zeile stammt. Pro Auszug derselbe Name; bei nur einem Auszug leer lassen.",
        `Kreditkartenabrechnungen (American Express, Visa, Mastercard …) trotzdem ausgeben, Kategorie „${ccName}“.`,
        "Nur die CSV in einem Codeblock ausgeben",
        "Danach eine Zeile: ROWS=<Anzahl> TOTAL=<Summe der Beträge>",
      ],
    }[lang] || [];
    return [intro, "", ...rules.map((line, i) => `${i + 1}. ${line}`)].join("\n");
  }

  function parseStatement(text) {
    const unified = tryUnifiedParse(text);
    if (unified) {
      return {
        unified: true,
        headerIndex: unified.headerIndex,
        delimiter: unified.delimiter,
        columns: unified.columns,
        rows: unified.rows,
        fieldMap: unified.fieldMap,
        guessedMapping: {},
        presetId: "unified",
        meta: { aiReport: unified.aiReport || null },
      };
    }
    const flat = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const lines = flat.split("\n");
    const delimiter = detectDelimiter(lines);
    const records = splitCsvRecords(flat, delimiter);
    const { headerIndex, columns, preset } = findHeader(records);
    if (headerIndex < 0) {
      return { headerIndex: -1, delimiter, columns: [], rows: [], guessedMapping: {}, presetId: "generic", meta: {} };
    }
    const rows = records.slice(headerIndex + 1).filter(r => r.some(c => c !== ""));
    const amexLike = preset?.id === "amex-de" && !plainBankLayout(columns, rows) ? preset : null;
    const known = preset?.id === "amex-de" ? amexLike : preset;
    const presetId = known?.id || "generic";
    const guessedMapping = known ? known.guess(columns) : guessGenericMapping(columns);
    const meta = extractMeta(records, headerIndex);
    const ownColumn = columns.findIndex(c => /^(auftragskonto|order account)$/i.test(c));
    const ownIbans = [...new Set(rows.map(r => String(r[ownColumn] || "").replace(/\s/g, "").toUpperCase()).filter(Boolean))];
    if (ownIbans.length === 1) meta.ownIban = ownIbans[0];
    return { headerIndex, delimiter, columns, rows, guessedMapping, presetId, meta };
  }

  // M3-6: AMEX lists purchases as positive amounts. A bare "Datum, Beschreibung, Betrag" file with no AMEX-only
  // column whose amounts are mostly negative is an ordinary bank export: keep its signs instead of flipping them.
  function plainBankLayout(columns, rows) {
    const amexOnly = /^(karteninhaber|konto #|erweiterte details|weitere details|erscheint auf ihrer abrechnung als)$/i;
    if (columns.some(c => amexOnly.test(String(c || "").trim()))) return false;
    const at = columns.findIndex(c => /^betrag$/i.test(String(c || "").trim()));
    let negative = 0, positive = 0;
    for (const row of rows) {
      const n = parseGermanAmount(row[at]);
      if (n < 0) negative++;
      else if (n > 0) positive++;
    }
    if (negative !== positive) return negative > positive;
    // A tie (one salary, one purchase) is decided by the date style: AMEX writes 04/11/2026, German banks
    // 04.11.2026. Without AMEX dates the file keeps its own signs (M3-6).
    const day = columns.findIndex(c => /^datum$/i.test(String(c || "").trim()));
    return !rows.some(row => /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(String(row[day] || "").trim()));
  }

  function guessGenericMapping(columns) {
    const ix = re => columns.findIndex(c => re.test(c));
    return {
      date: ix(/buchung|beleg|datum|date/i),
      bookingDate: ix(/wertstell|value/i),
      // Not "IBAN Auftraggeberkonto" or another account-number column (M3-47).
      payee: columns.findIndex(c => /partner|empf|auftraggeber|beguenstigter/i.test(c) && !/iban|konto|account|bic/i.test(c)),
      text: ix(/verwendungszweck|beschreibung|reference|zweck/i),
      amount: ix(/betrag|amount/i),
      soll: ix(/^soll$/i),
      haben: ix(/^haben$/i),
      status: ix(/status|info/i),
      currency: ix(/währung|waehrung|currency/i),
      bankId: ix(/referenz|id/i),
    };
  }

  function colVal(cols, index, fallback = "") {
    if (!Number.isInteger(index) || index < 0) return fallback;
    return cols[index] ?? fallback;
  }

  function rowPending(statusText, presetId) {
    const s = String(statusText || "").toLowerCase();
    return /vorgemerkt|pending|vorgem\.|nicht gebucht/.test(s);
  }

  function amountFromRow(cols, mapping, presetId) {
    const hasSollHaben = (Number.isInteger(mapping.soll) && mapping.soll >= 0)
      || (Number.isInteger(mapping.haben) && mapping.haben >= 0);
    if (hasSollHaben) {
      const haben = parseGermanAmount(colVal(cols, mapping.haben));
      const soll = parseGermanAmount(colVal(cols, mapping.soll));
      if (haben !== null && haben !== 0) return haben;
      if (soll !== null && soll !== 0) return -Math.abs(soll);
      return null;
    }
    const amtCol = mapping.amount;
    const raw = colVal(cols, amtCol);
    if (presetId === "amex-de") {
      const n = parseGermanAmount(raw);
      return n === null ? null : -n;
    }
    if (presetId === "n26") return parseDecimalAmount(raw);
    return parseGermanAmount(raw);
  }

  function applyMapping(parsed, mapping, accountId, options = {}) {
    if (parsed?.unified && parsed.fieldMap) {
      const lang = options.lang || "en";
      const ledger = options.ledger;
      const ix = parsed.fieldMap;
      const out = [];
      parsed.unreadable = [];
      for (const cols of parsed.rows || []) {
        const date = String(cols[ix.date] || "").trim();
        const amountMinor = parseDecimalAmount(cols[ix.amount]);
        // A zero amount is a real "nothing moved" line; a bad date or amount is listed, never dropped (M3-14).
        const realDate = !!realIso(date);
        if (amountMinor === 0 && realDate) continue;
        if (!realDate || amountMinor === null) { parsed.unreadable.push({ raw: cols.join(",") }); continue; }
        const currency = String(cols[ix.currency] || "EUR").trim().toUpperCase().slice(0, 3) || "EUR";
        const payee = String(cols[ix.payee] || "").trim();
        const text = String(cols[ix.description] || "").trim();
        const categoryLabel = String(cols[ix.category] || "").trim();
        const categoryId = ledger ? resolveCategoryByLabel(ledger, categoryLabel, lang) : "";
        let sourceId = options.sourceId || "ai";
        if (Number.isInteger(ix.account) && ix.account >= 0) {
          const label = String(cols[ix.account] || "").trim();
          if (label) sourceId = label;
        }
        out.push({ date, bookingDate: date, amountMinor, currency, payee, text, pending: false, accountId, sourceId, categoryId });
      }
      return out;
    }
    const m = { ...parsed.guessedMapping, ...mapping };
    const out = [];
    const delim = parsed.delimiter || ";";
    parsed.unreadable = [];
    for (const cols of parsed.rows || []) {
      const date = parseGermanDate(colVal(cols, m.date));
      const bookingDate = parseGermanDate(colVal(cols, m.bookingDate)) || date;
      const amountMinor = amountFromRow(cols, m, parsed.presetId);
      if (!date || amountMinor === null || amountMinor === 0) {
        parsed.unreadable.push({ raw: cols.join(delim) });
        continue;
      }
      const payee = parsed.presetId === "dkb" && amountMinor > 0
        ? colVal(cols, m.payer) : colVal(cols, m.payee);
      let text = colVal(cols, m.text);
      if (!text && Number.isInteger(m.text2) && m.text2 >= 0) text = colVal(cols, m.text2);
      const status = colVal(cols, m.status);
      const pending = rowPending(status, parsed.presetId) || rowPending(colVal(cols, m.text), parsed.presetId);
      const currency = colVal(cols, m.currency, "EUR") || "EUR";
      const bankId = colVal(cols, m.bankId, "") || "";
      const row = { date, bookingDate, amountMinor, currency, payee, text, pending, accountId, sourceId: options.sourceId || "", bankId: bankId || undefined };
      // ING puts the booking type in "Buchungstext" and the payment purpose in "Verwendungszweck": the purpose goes
      // into the note too. Kept out of `text` so rows imported before still match on re-import (M3-41).
      if (parsed.presetId === "ing") {
        const purpose = String(colVal(cols, m.text2) || "").trim();
        if (purpose && purpose !== text) row.purpose = purpose;
      }
      const partnerIban = String(colVal(cols, m.iban) || "").replace(/\s/g, "");
      if (partnerIban) row.counterpartyIban = partnerIban;
      if (partnerIban || /moneybeam/i.test(status)) row.bankTransfer = true;
      if (parsed.presetId === "n26") {
        const oa = parseDecimalAmount(colVal(cols, m.originalAmount));
        const oc = colVal(cols, m.originalCurrency);
        const fx = Number(colVal(cols, m.fxRate));
        if (oa !== null && /^[A-Z]{3}$/.test(oc)) {
          row.originalAmountMinor = oa;
          row.originalCurrency = oc;
          if (Number.isFinite(fx) && fx > 0) row.fxRate = fx;
        }
      }
      out.push(row);
    }
    return out;
  }

  function normalizeFingerprintText(row) {
    const note = [row.payee, row.text].filter(Boolean).join(" ");
    const K = core()?.merchantKey;
    if (K) return K(note);
    return String(note || "").toLowerCase().replace(/\d+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  }

  function fingerprint(row) {
    const base = [
      row.accountId || "",
      row.date || "",
      String(row.amountMinor),
      normalizeFingerprintText(row),
    ];
    if (row.bankId) base.push(row.bankId);
    return base.join("\u241e");
  }

  function fingerprintCounts(rows, accountId) {
    const counts = new Map();
    const use = rows.map(r => ({ ...r, accountId: accountId || r.accountId }));
    for (const row of use) {
      const fp = fingerprint(row);
      counts.set(fp, (counts.get(fp) || 0) + 1);
    }
    return counts;
  }

  function dayDiff(a, b) {
    if (!ISO_DATE.test(a) || !ISO_DATE.test(b)) return 999;
    const da = Date.parse(a + "T12:00:00Z");
    const db = Date.parse(b + "T12:00:00Z");
    return Math.round(Math.abs(da - db) / 86400000);
  }

  function eurAmountForTx(tx) {
    if (!tx) return null;
    return Number.isInteger(tx.amountMinor) ? tx.amountMinor : null;
  }

  function amountMatchesExact(bankMinor, tx, toleranceForeign = 0.03) {
    const txMinor = eurAmountForTx(tx);
    if (txMinor === null || bankMinor === null) return false;
    if (txMinor === bankMinor) return true;
    if (tx.originalCurrency && /^[A-Z]{3}$/.test(tx.originalCurrency) && tx.originalCurrency !== (tx.currency || "EUR")) {
      const est = txMinor;
      const diff = Math.abs(est - bankMinor);
      return diff <= Math.max(Math.abs(bankMinor) * toleranceForeign, 1);
    }
    return false;
  }

  function textSimilar(a, b) {
    const ka = normalizeFingerprintText({ payee: "", text: a });
    const kb = normalizeFingerprintText({ payee: "", text: b });
    if (!ka || !kb) return false;
    return ka === kb || ka.includes(kb) || kb.includes(ka);
  }

  function collectFingerprints(ledger, accountId) {
    const map = new Map();
    for (const tx of ledger.transactions || []) {
      if (tx.accountId !== accountId) continue;
      // A hand-written entry not yet linked to the bank is matched to its bank row below, never counted as an
      // earlier export of it — otherwise it stays unlinked and comes back as a duplicate later (M3-11).
      if (!tx.bankFingerprint && tx.source !== "import") continue;
      const fp = tx.bankFingerprint || buildTxFingerprint(tx);
      if (!fp) continue;
      const list = map.get(fp) || [];
      list.push(tx);
      map.set(fp, list);
    }
    return map;
  }

  function buildTxFingerprint(tx) {
    return fingerprint({
      accountId: tx.accountId,
      date: tx.date,
      amountMinor: tx.amountMinor,
      payee: "",
      text: tx.note || "",
      bankId: tx.bankId,
    });
  }

  function findManualCandidates(ledger, accountId, row, options) {
    const windowDays = Number.isInteger(options?.dateWindowDays) ? options.dateWindowDays : 3;
    const out = [];
    for (const tx of ledger.transactions || []) {
      if (tx.source === "import") continue;
      if (tx.bankFingerprint || tx.importBatchId) continue;
      if (tx.accountId && tx.accountId !== accountId) continue;
      if (!tx.accountId || tx.accountId === accountId) {
        if (Math.sign(tx.amountMinor) !== Math.sign(row.amountMinor)) continue;
        if (!amountMatchesExact(row.amountMinor, tx, options?.foreignTolerance ?? 0.03)) continue;
        // An automatically posted fixed charge sits on its planned day; the bank may book it a week either
        // side, so the bank row replaces it instead of being counted a second time (M3-45).
        if (dayDiff(tx.date, row.date) > (tx.recurringId ? Math.max(windowDays, 10) : windowDays)) continue;
        out.push(tx);
      }
    }
    return out;
  }

  function findSuggestions(ledger, accountId, row) {
    const sugs = [];
    for (const tx of ledger.transactions || []) {
      if (tx.source === "import") continue;
      if (tx.bankFingerprint || tx.importBatchId) continue;
      if (tx.accountId && tx.accountId !== accountId) continue;
      if (Math.sign(tx.amountMinor) !== Math.sign(row.amountMinor)) continue;
      // 10 dollars on the statement are not the 10 euros written down by hand (M3-10).
      if (moneyCurrency(tx) !== moneyCurrency(row)) continue;
      const days = dayDiff(tx.date, row.date);
      if (days > 10) continue;
      const exactAmt = amountMatchesExact(row.amountMinor, tx);
      const nearAmt = Math.abs(tx.amountMinor - row.amountMinor) <= Math.max(Math.abs(row.amountMinor) * 0.1, 1);
      const similar = textSimilar(tx.note, [row.payee, row.text].filter(Boolean).join(" "));
      if (exactAmt || nearAmt || similar) {
        sugs.push({ tx, near: nearAmt && !exactAmt, similar });
      }
    }
    // A card purchase first jotted down under Cash: same amount, a few days apart, other account. Offered as a
    // merge (off by default), never merged on its own — cash and card can really be two purchases (M3-26).
    if (!sugs.length) {
      for (const tx of ledger.transactions || []) {
        if (tx.source === "import" || tx.bankFingerprint || tx.importBatchId || tx.transfer) continue;
        if (!tx.accountId || tx.accountId === accountId) continue;
        if (tx.amountMinor !== row.amountMinor || dayDiff(tx.date, row.date) > 3) continue;
        if (moneyCurrency(tx) !== moneyCurrency(row)) continue;
        sugs.push({ tx, near: false, similar: textSimilar(tx.note, [row.payee, row.text].filter(Boolean).join(" ")), otherAccount: true });
      }
    }
    return sugs;
  }

  function moneyCurrency(row) {
    return String(row?.currency || "EUR").trim().toUpperCase() || "EUR";
  }

  function txSourceKey(tx) {
    if (typeof tx?.sourceId === "string" && tx.sourceId) return tx.sourceId;
    if (typeof tx?.importBatchId === "string" && tx.importBatchId) return `batch:${tx.importBatchId}`;
    return "";
  }

  // ponytail: O(n^2) pair scan; index by amount if a month of statements gets large
  function detectTransfers(rows, ledger) {
    const WINDOW = 4;
    const info = new Map([...rows, ...(ledger.transactions || [])].map(row => [row, {
      card: cardRepaymentAccount(row, ledger), credit: isCardPaymentCredit(row, ledger),
    }]));
    const linked = new Set((ledger.meta?.importBatches || []).flatMap(b => (b.transferLinks || []).flatMap(link => link.txIds || [])));
    const pairWindow = (a, b) => {
      const x = info.get(a), y = info.get(b);
      if (!x.card && !y.card && !x.credit && !y.credit) return WINDOW;
      return (x.card?.id === b.accountId && y.credit) || (y.card?.id === a.accountId && x.credit) ? 10 : -1;
    };
    const candidates = [];
    for (let i = 0; i < rows.length; i++) {
      const a = rows[i];
      if (a.pending || !a.sourceId) continue;
      for (let j = i + 1; j < rows.length; j++) {
        const b = rows[j];
        if (b.pending || !b.sourceId || a.sourceId === b.sourceId) continue;
        if (moneyCurrency(a) !== moneyCurrency(b)) continue;
        if (Math.abs(a.amountMinor) !== Math.abs(b.amountMinor)) continue;
        if (Math.sign(a.amountMinor) === Math.sign(b.amountMinor)) continue;
        const days = dayDiff(a.date, b.date);
        if (days > pairWindow(a, b)) continue;
        candidates.push({ rowA: i, rowB: j, days, amountMinor: Math.abs(a.amountMinor), dateA: a.date, dateB: b.date });
      }
    }
    candidates.sort((x, y) => x.days - y.days || x.rowA - y.rowA || x.rowB - y.rowB);
    const used = new Set();
    const pairs = [];
    for (const c of candidates) {
      if (used.has(c.rowA) || used.has(c.rowB)) continue;
      used.add(c.rowA);
      used.add(c.rowB);
      pairs.push(c);
    }
    const ledgerCands = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (used.has(i) || row.pending || !row.sourceId) continue;
      for (const tx of ledger.transactions || []) {
        const old = info.get(tx);
        if (old.card && !tx.transfer && !tx.categoryReason) continue;
        if (tx.transfer === true && (linked.has(tx.id)
          || (tx.transferAccountId && tx.transferAccountId !== old.card?.id) || (!old.card && !old.credit))) continue;
        if (tx.source !== "import" && !tx.importBatchId) continue;
        // A category the user picked by hand is never turned into a transfer, so it cannot be offered as one
        // side of a pair either: the new row would count as a transfer and this one as spending (M3-8).
        if (tx.categorySource === "manual") continue;
        const key = txSourceKey(tx);
        if (!key || key === row.sourceId) continue;
        if (moneyCurrency(tx) !== moneyCurrency(row)) continue;
        if (Math.sign(tx.amountMinor) !== -Math.sign(row.amountMinor)) continue;
        if (Math.abs(tx.amountMinor) !== Math.abs(row.amountMinor)) continue;
        const days = dayDiff(tx.date, row.date);
        if (days > pairWindow(row, tx)) continue;
        ledgerCands.push({ rowIndex: i, txId: tx.id, days, amountMinor: Math.abs(row.amountMinor) });
      }
    }
    ledgerCands.sort((x, y) => x.days - y.days || x.rowIndex - y.rowIndex || String(x.txId).localeCompare(String(y.txId)));
    const usedTx = new Set();
    const cross = [];
    for (const c of ledgerCands) {
      if (used.has(c.rowIndex) || usedTx.has(c.txId)) continue;
      used.add(c.rowIndex);
      usedTx.add(c.txId);
      cross.push(c);
    }
    return { withinFile: pairs, withLedger: cross };
  }

  function planImport(ledger, accountId, rows, options = {}) {
    const base = core()?.normalize ? core().normalize(ledger) : clone(ledger);
    for (const account of options.accounts || []) {
      if (!base.accounts.some(a => a.id === account.id)) base.accounts.push(clone(account));
    }
    const skipPending = options.skipPending !== false;

    const countsCache = new Map();
    const countsFor = accId => {
      if (!countsCache.has(accId)) {
        const counts = new Map();
        for (const [fp, list] of collectFingerprints(base, accId).entries()) counts.set(fp, list.length);
        countsCache.set(accId, counts);
      }
      return countsCache.get(accId);
    };

    const bookedAtPreview = {};
    for (const tx of base.transactions || []) if (tx.bankFingerprint) bookedAtPreview[tx.bankFingerprint] = (bookedAtPreview[tx.bankFingerprint] || 0) + 1;
    const result = {
      new: [],
      matched: [],
      suggestions: [],
      possibleDuplicates: [],
      transfers: [],
      skipped: [],
      bookedAtPreview,
    };

    const fallbackAccount = accountId || (base.accounts || []).find(a => !a.archived)?.id || "";
    const annotated = rows.map((row, index) => ({
      ...row,
      accountId: row.accountId || fallbackAccount,
      sourceId: row.sourceId || "",
      _index: index,
    }));
    const sourceSlots = new Map();
    const seenSlots = new Set();
    const duplicates = new Set();
    // Exports of the same account taken on different days word the same booking differently
    // (Sparkasse adds/drops the payee address). Same account+date+amount from another source
    // with mostly the same words = the same booking; each one can absorb one row per source.
    const loose = new Map();
    const looseSeeded = new Set();
    const words = text => new Set(String(text || "").split(" ").filter(w => w.length > 1));
    const looseAdd = (key, fp, text, sourceId) => {
      if (!loose.has(key)) loose.set(key, []);
      loose.get(key).push({ fp, words: words(text), sourceId, claimed: new Set(), bankId: fp.split("\u241e")[4] || "" });
    };
    // Two bookings the bank numbered differently are two purchases, however alike their text (M3-9).
    const otherBooking = (e, row) => !!(e.bankId && row.bankId && String(e.bankId).trim() !== String(row.bankId).trim());
    const seedLoose = accId => {
      if (looseSeeded.has(accId)) return;
      looseSeeded.add(accId);
      for (const [fp, list] of collectFingerprints(base, accId).entries()) {
        const [, date, amount, text] = fp.split("\u241e");
        // only bank-imported rows; manual entries go through the manual-match flow below
        list.filter(tx => tx.bankFingerprint).forEach(() => looseAdd(`${accId}|${date}|${amount}`, fp, text, "\u0000ledger"));
      }
    };
    const similar = (a, b) => {
      const [s, l] = a.size <= b.size ? [a, b] : [b, a];
      if (!s.size) return false;
      let hit = 0;
      for (const w of s) if (l.has(w)) hit++;
      return hit / s.size >= 0.6;
    };
    for (const row of annotated) {
      if (row.pending && skipPending) continue;
      const fp = fingerprint(row);
      const key = JSON.stringify([fp, row.sourceId]);
      const slot = (sourceSlots.get(key) || 0) + 1;
      sourceSlots.set(key, slot);
      const slotKey = JSON.stringify([fp, slot]);
      seedLoose(row.accountId);
      const lk = `${row.accountId}|${row.date}|${row.amountMinor}`;
      const text = normalizeFingerprintText(row);
      const others = (loose.get(lk) || []).filter(e => e.sourceId !== row.sourceId && !e.claimed.has(row.sourceId) && !otherBooking(e, row));
      const exactDup = slot <= (countsFor(row.accountId).get(fp) || 0) || seenSlots.has(slotKey);
      const twin = others.find(e => e.fp === fp) || (exactDup ? null : others.find(e => similar(e.words, words(text))));
      if (exactDup || twin) {
        if (twin) twin.claimed.add(row.sourceId);
        duplicates.add(row._index);
        result.possibleDuplicates.push({ row, index: row._index, fingerprint: fp, slot });
      } else {
        looseAdd(lk, fp, text, row.sourceId);
      }
      seenSlots.add(slotKey);
    }
    const eligible = annotated.filter(r => !duplicates.has(r._index));
    // Pairing uses compact positions; restore the original review indices below.
    const xfer = detectTransfers(eligible, base);
    xfer.withinFile = xfer.withinFile.map(p => ({ ...p, rowA: eligible[p.rowA]._index, rowB: eligible[p.rowB]._index }));
    xfer.withLedger = xfer.withLedger.map(p => ({ ...p, rowIndex: eligible[p.rowIndex]._index }));
    const paired = new Set();
    for (const p of xfer.withinFile) {
      paired.add(p.rowA);
      paired.add(p.rowB);
    }
    for (const p of xfer.withLedger) paired.add(p.rowIndex);
    const ownIdx = new Set();
    for (const row of annotated) {
      if (duplicates.has(row._index) || paired.has(row._index) || row.pending) continue;
      if (payeeMatchesOwner(row, base) || cardRepaymentAccount(row, base) || isCardPaymentCredit(row, base)) ownIdx.add(row._index);
    }
    const claimedManual = new Set();

    for (const row of annotated) {
      if (duplicates.has(row._index) || paired.has(row._index) || ownIdx.has(row._index)) continue;
      if (row.pending && skipPending) {
        result.skipped.push({ row, index: row._index, reason: "pending" });
        continue;
      }
      const fp = fingerprint(row);

      const exact = findManualCandidates(base, row.accountId, row, options).filter(t => !claimedManual.has(t.id));
      if (exact.length === 1) {
        claimedManual.add(exact[0].id);
        result.matched.push({ row, index: row._index, txId: exact[0].id, auto: true, fingerprint: fp });
        continue;
      }
      if (exact.length > 1) {
        result.suggestions.push({ row, index: row._index, fingerprint: fp, kind: "ambiguous", candidates: exact.map(t => t.id) });
        result.new.push({ row, index: row._index, fingerprint: fp });
        continue;
      }

      const sugs = findSuggestions(base, row.accountId, row);
      if (sugs.length) {
        result.suggestions.push({
          row,
          index: row._index,
          fingerprint: fp,
          kind: "near",
          candidates: sugs.map(s => ({ txId: s.tx.id, near: s.near, similar: s.similar, ...(s.otherAccount ? { otherAccount: true } : {}) })),
        });
      }
      result.new.push({ row, index: row._index, fingerprint: fp });
    }

    for (const row of annotated) {
      if (ownIdx.has(row._index)) result.transfers.push({ kind: "possible-own", row, index: row._index });
    }
    result.transfers = result.transfers.concat(xfer.withinFile.map(p => ({
      ...p,
      rowA: annotated[p.rowA],
      rowB: annotated[p.rowB],
      kind: "withinFile",
    })).concat(xfer.withLedger.map(p => ({
      ...p,
      row: annotated[p.rowIndex],
      kind: "ledger",
    }))));

    const importedAccounts = new Set(annotated.filter(row => !row.pending).map(row => row.accountId));
    const pairedTxIds = new Set(xfer.withLedger.map(p => p.txId));
    for (const tx of base.transactions) {
      if (tx.transfer || !tx.categoryReason || pairedTxIds.has(tx.id)) continue;
      const card = cardRepaymentAccount(tx, base);
      if (card && importedAccounts.has(card.id)) result.transfers.push({ kind: "possible-own", row: tx, txId: tx.id });
    }

    return result;
  }

  /** Rules only need categories/settings/meta/accounts; normalize them once per import, not once per row. */
  function ruleLedger(ledger) {
    return core().normalize({ categories: ledger.categories, settings: ledger.settings, meta: ledger.meta, accounts: ledger.accounts, transactions: [] });
  }

  function guessCategory(ledger, row, lite = null) {
    const note = core().cleanNote([row.payee, row.text, row.purpose].filter(Boolean).join(" — ")) || row.note || "Import";
    if (core().isLivingExpenseIncome(row)) return { note, categoryId: fallbackCategoryId(ledger, row.amountMinor), categoryReason: "matched living expenses" };
    if (row.categoryId) return { note, categoryId: row.categoryId, categoryReason: "statement category" };
    const g = core()?.guessCategory?.(lite || ruleLedger(ledger), note, row.amountMinor, { bankImport: true, normalized: true });
    return { note, categoryId: g?.categoryId || "", categoryReason: g?.categoryReason || "fallback: no matching category rule" };
  }

  function ensureImportMeta(ledger) {
    if (!ledger.meta) ledger.meta = {};
    if (!Array.isArray(ledger.meta.importBatches)) ledger.meta.importBatches = [];
    return ledger;
  }

  function commitImport(ledger, plan, selections = {}) {
    const L = core();
    let base = L?.normalize ? L.normalize(ledger) : clone(ledger);
    if (!base.settings.ownerNames.length && typeof selections.ownerName === "string" && selections.ownerName.trim()) {
      base.settings.ownerNames = [selections.ownerName.trim().slice(0, 80)];
    }
    const selectedAccounts = selections.accounts || [];
    for (const account of selectedAccounts) {
      if (!base.accounts.some(a => a.id === account.id)) base.accounts.push(clone(account));
    }
    base = ensureImportMeta(base);
    let ruleCache = null;
    const rules = () => (ruleCache ||= ruleLedger(base));
    const batchId = selections.batchId || createId();
    const batch = {
      id: batchId,
      accountId: selections.accountId,
      createdAt: Date.now(),
      newTxIds: [],
      merges: [],
      transferLinks: [],
      createdAccountIds: selectedAccounts.filter(a => !(ledger.accounts || []).some(old => old.id === a.id)).map(a => a.id),
    };

    const txById = new Map((base.transactions || []).map((t, i) => [t.id, i]));
    const rememberBefore = (tx, fingerprint) => {
      if (!batch.newTxIds.includes(tx.id) && !batch.merges.some(m => m.txId === tx.id)) {
        batch.merges.push({ txId: tx.id, before: clone(tx), ...(fingerprint ? { fingerprint } : {}) });
      }
    };

    if (selections.linkTransfersOnly && (selections.transfers || []).length) {
      for (const link of selections.transfers) {
        const ids = (link.txIds || []).filter(id => typeof id === "string" && id !== "__pending__");
        if (ids.length >= 2) {
          const hadTransfer = Object.fromEntries(ids.map(id => {
            const i = txById.get(id);
            return [id, i !== undefined && base.transactions[i]?.transfer === true];
          }));
          batch.transferLinks.push({ txIds: ids, hadTransfer });
          for (const id of ids) {
            const i = txById.get(id);
            if (i !== undefined) {
              const tx = base.transactions[i];
              rememberBefore(tx);
              const peer = base.transactions[txById.get(ids.find(other => other !== id))];
              base.transactions[i] = { ...tx, transfer: true, transferAccountId: peer?.accountId || "" };
            }
          }
        }
      }
      base.meta.importBatches.push(batch);
      if (L?.normalize) base = L.normalize(base);
      sealImportUndo(base, batchId);
      return { ledger: base, batchId };
    }

    const takeNew = new Set(selections.newIndices || (selections.includeNew ? (plan.new || []).map(n => n.index) : []));
    if (selections.includeNew === true && !selections.newIndices) {
      (plan.new || []).forEach(n => takeNew.add(n.index));
    }
    const merges = selections.merges || {};
    const takeDupes = new Set(selections.duplicateIndices || []);
    const transferConfirm = selections.transfers || [];
    const rowIndexToTxId = new Map();

    const applyBankFx = (prev, next, row) => {
      if (row.originalCurrency && row.originalAmountMinor) {
        next.originalAmountMinor = row.originalAmountMinor;
        next.originalCurrency = row.originalCurrency;
        if (row.fxRate) next.fxRate = row.fxRate;
        next.fxSource = "bank";
        next.fxDate = row.bookingDate || row.date;
      } else if (prev.originalCurrency && prev.originalCurrency !== (prev.currency || "EUR")) {
        next.fxSource = "bank";
        next.fxDate = row.bookingDate || row.date;
      }
    };

    const applyMerge = (item, txId) => {
      const idx = txById.get(txId);
      if (idx === undefined) return;
      const prev = clone(base.transactions[idx]);
      const row = item.row;
      const next = {
        ...prev,
        amountMinor: row.amountMinor,
        bookingDate: row.bookingDate,
        // Merging says "this is that bank booking", so it moves to the bank's account (M3-26).
        accountId: row.accountId || prev.accountId || selections.accountId,
        updatedAt: Date.now(),
      };
      applyBankFx(prev, next, row);
      next.bankFingerprint = item.fingerprint || fingerprint(row);
      if (row.bankTransfer) next.bankTransfer = true;
      if (row.bankId) next.bankId = row.bankId;
      // A category picked in the preview for a row merged into a hand-written entry is kept too (M4-33).
      const override = (selections.categoryOverrides || {})[item.index];
      if (typeof override === "string" && override) {
        next.categoryId = override;
        next.categorySource = "manual";
        delete next.categoryReason;
      }
      rememberBefore(prev, next.bankFingerprint);
      base.transactions[idx] = next;
    };

    const addTx = draft => {
      const now = Date.now();
      const tx = {
        id: createId(),
        accountId: draft.accountId,
        categoryId: draft.categoryId,
        amountMinor: draft.amountMinor,
        currency: draft.currency || base.settings?.defaultCurrency || "EUR",
        date: draft.date,
        note: String(draft.note || "").slice(0, 500),
        source: draft.source === "import" ? "import" : "manual",
        createdAt: now,
        updatedAt: now,
      };
      if (typeof draft.categoryReason === "string" && draft.categoryReason) tx.categoryReason = draft.categoryReason.slice(0, 500);
      if (draft.categorySource === "manual") tx.categorySource = "manual";
      if (draft.recurringId) tx.recurringId = draft.recurringId;
      if (draft.bookingDate) tx.bookingDate = draft.bookingDate;
      if (draft.bankFingerprint) tx.bankFingerprint = draft.bankFingerprint;
      if (draft.bankTransfer) tx.bankTransfer = true; // flag only, never the IBAN: AI tidy skips possible private payees
      if (draft.bankId) tx.bankId = draft.bankId;
      if (draft.importBatchId) tx.importBatchId = draft.importBatchId;
      if (Number.isInteger(draft.originalAmountMinor) && /^[A-Z]{3}$/.test(draft.originalCurrency || "")) {
        tx.originalAmountMinor = draft.originalAmountMinor;
        tx.originalCurrency = draft.originalCurrency;
        tx.fxRate = Number(draft.fxRate) || 0;
        tx.fxSource = ["ecb", "manual", "bank"].includes(draft.fxSource) ? draft.fxSource : "estimate";
        tx.fxDate = draft.fxDate || draft.date;
      }
      if (draft.transfer === true) tx.transfer = true;
      if (typeof draft.sourceId === "string" && draft.sourceId) tx.sourceId = draft.sourceId.slice(0, 180);
      if (typeof draft.transferAccountId === "string" && draft.transferAccountId) tx.transferAccountId = draft.transferAccountId;
      txById.set(tx.id, base.transactions.length);
      base.transactions.push(tx);
      base.meta.lastEntryAt = now;
      return tx;
    };

    const mergeOps = [];
    const mergedTxIds = new Set();
    for (const item of plan.matched || []) {
      const txId = Object.hasOwn(merges, item.index) ? merges[item.index] : (item.auto ? item.txId : null);
      if (txId) mergeOps.push({ item, txId });
    }
    for (const item of plan.new || []) {
      if (merges[item.index]) {
        mergeOps.push({ item, txId: merges[item.index] });
        takeNew.delete(item.index);
      }
    }
    for (const op of mergeOps) {
      // A manual record may absorb at most one bank row; reject an ambiguous commit atomically.
      if (mergedTxIds.has(op.txId)) throw new Error("duplicate-merge-target");
      mergedTxIds.add(op.txId);
    }
    // Bank rows already in the ledger now: a preview left open while the same statement arrived from another device
    // or another import counts again here, and those rows are not booked a second time (M3-27/M3-28).
    const bookedNow = new Map();
    for (const tx of base.transactions || []) if (tx.bankFingerprint) bookedNow.set(tx.bankFingerprint, (bookedNow.get(tx.bankFingerprint) || 0) + 1);
    for (const op of mergeOps) applyMerge(op.item, op.txId);

    // Rows that arrived since the preview are taken off the new ones with the same fingerprint.
    const arrived = new Map();
    if (plan.bookedAtPreview) {
      for (const [fp, count] of bookedNow) arrived.set(fp, Math.max(0, count - (plan.bookedAtPreview[fp] || 0)));
    }
    const importItems = []
      .concat((plan.new || []).filter(n => takeNew.has(n.index)).filter(n => {
        const fp = n.fingerprint || fingerprint(n.row);
        if (!(arrived.get(fp) > 0)) return true;
        arrived.set(fp, arrived.get(fp) - 1);
        return false;
      }))
      .concat((plan.possibleDuplicates || []).filter(d => takeDupes.has(d.index)));

    const categoryOverrides = selections.categoryOverrides || {};
    for (const item of importItems) {
      const row = item.row;
      const { note, categoryId: guessed, categoryReason } = guessCategory(base, row, rules());
      let categoryId = categoryOverrides[item.index] ?? guessed;
      if (!categoryId) categoryId = fallbackCategoryId(base, row.amountMinor);
      const fp = item.fingerprint || fingerprint(row);
      const own = !Object.hasOwn(categoryOverrides, item.index) && !!selections.ownerName && payeeMatchesOwner(row, base);
      const tx = addTx({
        accountId: row.accountId || selections.accountId,
        categoryId: own ? "" : categoryId,
        categorySource: Object.hasOwn(categoryOverrides, item.index) ? "manual" : "",
        categoryReason: own ? "matched account owner: transfer" : Object.hasOwn(categoryOverrides, item.index) ? "" : categoryReason,
        transfer: own,
        amountMinor: row.amountMinor,
        currency: row.currency || base.settings?.defaultCurrency || "EUR",
        date: row.date,
        bookingDate: row.bookingDate,
        note,
        source: "import",
        bankFingerprint: fp,
        bankTransfer: !!row.bankTransfer,
        bankId: row.bankId,
        importBatchId: batchId,
        sourceId: row.sourceId,
        ...(row.originalCurrency ? {
          originalAmountMinor: row.originalAmountMinor,
          originalCurrency: row.originalCurrency,
          fxRate: row.fxRate || 0,
          fxSource: "bank",
          fxDate: row.bookingDate || row.date,
        } : {}),
      });
      rowIndexToTxId.set(item.index, tx.id);
      batch.newTxIds.push(tx.id);
    }

    const rowFromPlan = index => {
      for (const item of plan.transfers || []) {
        if (item.row && (item.index ?? item.rowIndex ?? item.row._index) === index) return item.row;
        if (item.rowA?._index === index) return item.rowA;
        if (item.rowB?._index === index) return item.rowB;
      }
      for (const item of [].concat(plan.new || [], plan.matched || [], plan.possibleDuplicates || [])) {
        if (item.index === index) return item.row;
      }
      return null;
    };
    const ensureImportedTx = (index, opts = {}) => {
      if (rowIndexToTxId.has(index)) return rowIndexToTxId.get(index);
      const row = rowFromPlan(index);
      if (!row) return null;
      const { note, categoryId: guessed, categoryReason } = guessCategory(base, row, rules());
      let categoryId = categoryOverrides[index] || opts.categoryId || guessed;
      if (!categoryId) categoryId = fallbackCategoryId(base, row.amountMinor);
      const asTransfer = opts.asTransfer === true && !Object.hasOwn(categoryOverrides, index);
      const card = asTransfer && cardRepaymentAccount(row, base);
      const transferReason = card ? "issuer: card repayment transfer"
        : isCardPaymentCredit(row, base) ? "card payment received: transfer"
        : payeeMatchesOwner(row, base) ? "matched account owner: transfer" : "";
      const tx = addTx({
        accountId: row.accountId || selections.accountId,
        categoryId: asTransfer && transferReason ? "" : categoryId,
        categorySource: Object.hasOwn(categoryOverrides, index) ? "manual" : "",
        categoryReason: asTransfer && transferReason ? transferReason : Object.hasOwn(categoryOverrides, index) ? "" : categoryReason,
        amountMinor: row.amountMinor,
        currency: row.currency || base.settings?.defaultCurrency || "EUR",
        date: row.date,
        bookingDate: row.bookingDate,
        note,
        source: "import",
        bankFingerprint: fingerprint(row),
        bankTransfer: !!row.bankTransfer,
        bankId: row.bankId,
        importBatchId: batchId,
        sourceId: row.sourceId,
        transfer: asTransfer,
        transferAccountId: opts.transferAccountId || card?.id,
        ...(row.originalCurrency ? {
          originalAmountMinor: row.originalAmountMinor,
          originalCurrency: row.originalCurrency,
          fxRate: row.fxRate || 0,
          fxSource: "bank",
          fxDate: row.bookingDate || row.date,
        } : {}),
      });
      rowIndexToTxId.set(index, tx.id);
      batch.newTxIds.push(tx.id);
      return tx.id;
    };

    const ownOn = new Set(selections.possibleOwnIndices || selections.repaymentIndices || []);
    const pairOn = item => (transferConfirm || []).some(link => {
      if (item.kind === "withinFile") return link.rowAIndex === item.rowA?._index && link.rowBIndex === item.rowB?._index;
      if (item.kind === "ledger") return link.rowIndex === item.rowIndex && link.ledgerTxId === item.txId;
      return false;
    });
    const linkIds = ids => {
      const hadTransfer = Object.fromEntries(ids.map(id => {
        const i = txById.get(id);
        return [id, i !== undefined && base.transactions[i]?.transfer === true];
      }));
      batch.transferLinks.push({ txIds: ids, hadTransfer });
      for (const id of ids) {
        const i = txById.get(id);
        if (i !== undefined) {
          const tx = base.transactions[i];
          if (tx.categorySource === "manual") continue;
          rememberBefore(tx);
          const peer = base.transactions[txById.get(ids.find(other => other !== id))];
          base.transactions[i] = { ...tx, transfer: true, transferAccountId: peer?.accountId || cardRepaymentAccount(tx, base)?.id || "" };
          if (cardRepaymentAccount(tx, base) || isCardPaymentCredit(tx, base)) {
            base.transactions[i].categoryId = "";
            base.transactions[i].categoryReason = tx.amountMinor < 0 ? "issuer: card repayment transfer" : "card payment received: transfer";
          }
        }
      }
    };
    for (const item of plan.transfers || []) {
      if (item.kind === "possible-own") {
        if (item.txId) {
          const tx = base.transactions[txById.get(item.txId)];
          if (ownOn.has(item.txId) && tx && !tx.transfer && tx.categoryReason && cardRepaymentAccount(tx, base)) linkIds([item.txId]);
        } else ensureImportedTx(item.index, { asTransfer: ownOn.has(item.index) });
      } else if (item.kind === "withinFile") {
        const on = pairOn(item);
        const a = ensureImportedTx(item.rowA._index, { asTransfer: on });
        const b = ensureImportedTx(item.rowB._index, { asTransfer: on });
        if (on && a && b) linkIds([a, b]);
      } else if (item.kind === "ledger") {
        const on = pairOn(item);
        const a = ensureImportedTx(item.row?._index ?? item.rowIndex, { asTransfer: on });
        if (on && a && item.txId) linkIds([a, item.txId]);
      }
    }

    const repaired = repairCardRepayments(base);
    if (repaired.changed) {
      const newIds = new Set(batch.newTxIds);
      repaired.ledger.transactions.forEach((tx, i) => {
        if (tx !== base.transactions[i] && !newIds.has(tx.id)) rememberBefore(base.transactions[i]);
      });
      base = repaired.ledger;
    }
    batch.accountId = batch.accountId || selections.accountId;
    base.meta.importBatches.push(batch);
    if (L?.normalize) base = L.normalize(base);
    sealImportUndo(base, batchId);
    return { ledger: base, batchId };
  }

  function undoImport(ledger, batchId) {
    const L = core();
    let base = L?.normalize ? L.normalize(ledger) : clone(ledger);
    if (!Array.isArray(base.meta?.importBatches)) return { ledger: base, undone: false };
    const idx = base.meta.importBatches.findIndex(b => b.id === batchId);
    if (idx < 0) return { ledger: base, undone: false };
    const batch = base.meta.importBatches[idx];
    // Historical batches lack a trustworthy post-import image. Fail closed instead of
    // guessing whether subsequent edits or links belong to this import.
    if (!Array.isArray(batch.undoAfter)) return { ledger: base, undone: false, conflict: true };
    const affectedIds = new Set(batch.undoAfter.map(t => t.id));
    if (batch.undoAfter.some(after => JSON.stringify(base.transactions.find(t => t.id === after.id)) !== JSON.stringify(after))
      || base.meta.importBatches.slice(idx + 1).some(b => (b.merges || []).some(m => affectedIds.has(m.txId)) || (b.transferLinks || []).some(l => l.txIds?.some(id => affectedIds.has(id))))) {
      return { ledger: base, undone: false, conflict: true };
    }
    const removeIds = new Set(batch.newTxIds || []);
    for (const m of batch.merges || []) {
      const txi = base.transactions.findIndex(t => t.id === m.txId);
      if (txi >= 0) base.transactions[txi] = clone(m.before);
    }
    for (const link of batch.transferLinks || []) {
      const had = link.hadTransfer || {};
      for (const id of link.txIds || []) {
        if (batch.merges.some(m => m.txId === id)) continue;
        const txi = base.transactions.findIndex(t => t.id === id);
        if (txi >= 0) {
          const tx = { ...base.transactions[txi] };
          if (had[id]) tx.transfer = true;
          else delete tx.transfer;
          base.transactions[txi] = tx;
        }
      }
    }
    base.transactions = base.transactions.filter(t => !removeIds.has(t.id));
    base.accounts = base.accounts.filter(a => !(batch.createdAccountIds || []).includes(a.id)
      || base.transactions.some(t => t.accountId === a.id || t.transferAccountId === a.id)
      || base.recurring?.some(r => r.accountId === a.id));
    // Rules this import taught go back to what they were, unless changed again since (M4-12).
    for (const rule of batch.learnedRules || []) {
      const hints = base.meta.noteCategoryHints || {};
      if (hints[rule.key] !== rule.after) continue;
      if (rule.before === undefined) delete hints[rule.key]; else hints[rule.key] = rule.before;
    }
    base.meta.importBatches = base.meta.importBatches.filter(b => b.id !== batchId);
    if (L?.normalize) base = L.normalize(base);
    return { ledger: base, undone: true };
  }

  function accountBalance(ledger, accountId, asOfDate) {
    const account = (ledger.accounts || []).find(a => a.id === accountId);
    if (!account) return 0;
    let bal = Number.isInteger(account.openingBalanceMinor) ? account.openingBalanceMinor : 0;
    const open = account.openingDate || "";
    // Only amounts in the account's own currency: -50 EUR and +12 USD are not -38 EUR (M3-17).
    const currency = String(account.currency || ledger.settings?.defaultCurrency || "EUR").toUpperCase();
    for (const tx of ledger.transactions || []) {
      if (tx.accountId !== accountId) continue;
      if (String(tx.currency || currency).toUpperCase() !== currency) continue;
      if (open && ISO_DATE.test(open) && tx.date < open) continue;
      if (asOfDate && ISO_DATE.test(asOfDate) && tx.date > asOfDate) continue;
      bal += tx.amountMinor;
    }
    return bal;
  }

  function checkClosingBalance(ledger, accountId, closingMinor, asOfDate) {
    const actual = accountBalance(ledger, accountId, asOfDate);
    const expected = Number.isInteger(closingMinor) ? closingMinor : null;
    if (expected === null) return { ok: true, actual, expected: null, diff: 0, warning: false };
    const diff = actual - expected;
    const ok = diff === 0;
    return { ok, actual, expected, diff, warning: !ok };
  }

  function rowsFromStatement(text, accountId, mapping) {
    const parsed = parseStatement(text);
    return applyMapping(parsed, mapping || parsed.guessedMapping, accountId);
  }

  function sumBookedRows(rows) {
    return rows.filter(r => !r.pending).reduce((s, r) => s + r.amountMinor, 0);
  }

  const exported = {
    BANK_LABELS,
    suggestAccount,
    parseFile,
    decodeBytes,
    parseStatement,
    applyMapping,
    parseGermanAmount,
    fingerprint,
    fingerprintCounts,
    planImport,
    commitImport,
    undoImport,
    sealImportUndo,
    accountBalance,
    checkClosingBalance,
    rowsFromStatement,
    sumBookedRows,
    guessCategory,
    buildAiImportPrompt,
    extractAiCsvPayload,
    tryUnifiedParse,
    isRepaymentTransferRow,
    repairCardRepayments,
    missingCardStatements,
    refreshImportedRows,
    resolveCategoryByLabel,
  };

  root.LifeLedgerBankImport = exported;
  if (typeof module !== "undefined" && module.exports) module.exports = exported;
})(typeof globalThis !== "undefined" ? globalThis : typeof window !== "undefined" ? window : global);
