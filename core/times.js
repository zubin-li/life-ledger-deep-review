// When each record last changed, kept beside the records in `state.times` (core/store.js writes it, core/sync.js keeps
// it through a merge). An entry is "<minute since 1970>.<fingerprint of the content it belongs to>", "<minute>." for
// something deleted; a check-in needs no fingerprint: +minute ticked, -minute unticked. An entry that does not fit
// the content (an older version wrote or mixed it) says nothing: the time is unknown, never guessed.
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const keysOf = value => (isObject(value) ? Object.keys(value) : []);
// Names may come from an imported file: only own ones are read, and "__proto__" is stored as a name like any other.
const own = (object, key) => (isObject(object) && Object.hasOwn(object, key) ? object[key] : undefined);
const put = (object, key, value) => Object.defineProperty(object, key, { value, enumerable: true, writable: true, configurable: true });
const at = (object, path) => path.reduce(own, object);

// ---- What has a time of its own in `times`.

// JSON with the names in order, as canonicalJson() (core/parts.js) but several times as fast: a ledger has thousands of records.
const sorted = value => (Array.isArray(value) ? `[${value.map(item => sorted(item) ?? "null").join()}]`
  : isObject(value) ? `{${Object.keys(value).sort().filter(key => value[key] !== undefined).map(key => `${JSON.stringify(key)}:${sorted(value[key])}`).join()}}` : JSON.stringify(value));
// A record as text, the same on every device. Nothing there, or empty, is no record.
const text = value => (value === undefined || value === null || value === "" ? undefined : sorted(value));
// The minute some records carry themselves, such as ledger entries; 0 for the others. Pages do not always keep it up to
// date, so what counts is the content, as for any record. It only is the earliest a later change can have, and it stands
// where `times` has nothing later to add.
function ownMinute(content) {
  if (typeof content !== "string" || !content.includes('"updatedAt"')) return 0;
  const at = JSON.parse(content).updatedAt; // a file may hold anything
  const minute = typeof at === "number" || typeof at === "string" ? Math.floor(new Date(at).getTime() / 60_000) : 0;
  return minute > 0 && minute < 2 ** 31 ? minute : 0;
}

const each = (object, item) => Object.fromEntries(keysOf(object).map(key => [key, item(object[key])]));
// A restored file is stored as it is: whatever has the wrong shape holds no record, and must not fail the save.
const listOf = list => (Array.isArray(list) ? list : []);
const byId = (list, item = text) => Object.fromEntries(listOf(list).filter(record => record?.id != null).map(record => [record.id, item(record)]));
const texts = object => each(object, text);

// How the parts of the state that hold several records are split. Any other part, also one added later, is one record.
const SPLIT = {
  habits: byId,
  weeklyGoals: weeks => each(weeks, byId),
  dailyGoals: texts,
  weeklyOutputs: texts,
  weeklyReviews: texts,
  reviews: texts,
  longTermGoals: byId,
  planning: planning => { const { phases, ...plan } = isObject(planning) ? planning : {}; return { "": planning ? text(plan) : undefined, ...byId(phases) }; }, // "": the plan as a whole
  ledger: ledger => ({
    accounts: byId(ledger?.accounts),
    categories: byId(ledger?.categories),
    recurring: byId(ledger?.recurring),
    // By month and category: an old budget may have no id.
    budgets: Object.fromEntries(listOf(ledger?.budgets).filter(isObject).map(({ id, ...budget }) => [`${budget.month}/${budget.categoryId}`, text(budget)])),
    transactions: byId(ledger?.transactions),
    settings: text(ledger?.settings),
  }),
};
// Not records, or with times of their own throughout.
const NOT_TIMED = new Set(["meta", "times", "health", "insights", "profile", "focusSessions"]);
const itemsOf = (part, value) => (Object.hasOwn(SPLIT, part) ? SPLIT[part](value) : text(value));

// A day: each field (note, mood, reason) is a record, and so is each habit's check-in.
const fieldsOf = log => { const { completed, ...fields } = isObject(log) ? log : {}; return texts(fields); };
const ticksOf = log => new Set(Array.isArray(log?.completed) ? log.completed : []);
// Days are filed by month, so that typing today rewrites little of `times`: "2026-12-31" is "2026-12", "-31".
const monthAndDay = day => [day.slice(0, 7), day.slice(7)];

// ---- The saved text in pieces (each part, each day), which is also what the next save is compared with.

// Boxes of `times` are never changed in place (stamp copies what it writes), so the text of each is made once.
const madeText = new WeakMap();
function timesText(times) {
  if (!isObject(times)) return JSON.stringify(times);
  let made = madeText.get(times);
  if (made === undefined) {
    made = "{";
    for (const key of Object.keys(times)) {
      const inner = timesText(times[key]);
      if (inner !== undefined) made += `${made.length > 1 ? "," : ""}${JSON.stringify(key)}:${inner}`;
    }
    madeText.set(times, made += "}");
  }
  return made;
}

export function snapshot(state) {
  const parts = new Map(), days = new Map();
  for (const key of Object.keys(state)) {
    const value = state[key];
    if (key === "logs" && isObject(value)) {
      for (const day of Object.keys(value)) days.set(day, JSON.stringify(value[day]));
      parts.set(key, days);
    } else parts.set(key, key === "times" ? timesText(value) : JSON.stringify(value));
  }
  return { parts, days };
}

// Exactly JSON.stringify(state). Adding up is several times faster here than join().
export function joined({ parts }) {
  let out = "{";
  for (const [key, piece] of parts) {
    if (piece === undefined) continue;
    out += `${out.length > 1 ? "," : ""}${JSON.stringify(key)}:`;
    if (typeof piece === "string") { out += piece; continue; }
    let logs = "{"; // the days
    for (const [day, log] of piece) if (log !== undefined) logs += `${logs.length > 1 ? "," : ""}${JSON.stringify(day)}:${log}`;
    out += `${logs}}`;
  }
  return `${out}}`;
}

// Takes the records out of both lists that are plainly the same: of thousands of entries a save changes one or two.
function leaveOutSame(was, is, name) {
  if (!Array.isArray(was?.[name]) || !Array.isArray(is?.[name])) return;
  const [a, b] = [was, is].map(box => box[name].map(record => JSON.stringify(record))), [inA, inB] = [new Set(a), new Set(b)];
  was[name] = was[name].filter((_, i) => !inB.has(a[i]));
  is[name] = is[name].filter((_, i) => !inA.has(b[i]));
}

// What differs between two snapshots, record by record: [path in `times`, content before, content after].
function changes(before, after) {
  const found = [];
  const compare = (was, is, path) => {
    if (isObject(was) || isObject(is)) {
      for (const key of new Set([...keysOf(was), ...keysOf(is)])) compare(own(was, key), own(is, key), [...path, key]);
    } else if (was !== is) found.push([path, was, is]);
  };
  const parse = piece => (piece === undefined ? undefined : JSON.parse(piece));
  for (const day of new Set([...before.days.keys(), ...after.days.keys()])) {
    if (before.days.get(day) === after.days.get(day)) continue;
    const was = parse(before.days.get(day)), is = parse(after.days.get(day));
    compare(fieldsOf(was), fieldsOf(is), ["logs", ...monthAndDay(day)]);
    const had = ticksOf(was), has = ticksOf(is);
    for (const habit of new Set([...had, ...has])) {
      if (had.has(habit) !== has.has(habit)) found.push([["done", habit, ...monthAndDay(day)], had.has(habit), has.has(habit)]);
    }
  }
  for (const part of new Set([...before.parts.keys(), ...after.parts.keys()])) {
    if (part === "logs" || NOT_TIMED.has(part) || before.parts.get(part) === after.parts.get(part)) continue;
    const was = parse(before.parts.get(part)), is = parse(after.parts.get(part));
    if (part === "ledger") leaveOutSame(was, is, "transactions");
    compare(itemsOf(part, was), itemsOf(part, is), [part]);
  }
  return found;
}

// ---- Entries.

const isTick = path => path[0] === "done";
// 24 bits of FNV-1a.
function fingerprint(content) {
  if (content === undefined) return "";
  let hash = 0x811c9dc5;
  for (let i = 0; i < content.length; i++) hash = Math.imul(hash ^ content.charCodeAt(i), 0x01000193);
  return (((hash ^ (hash >>> 15)) >>> 0) & 0xffffff).toString(36);
}
const entryFor = (minute, content, tick) => (tick ? (content ? minute : -minute) : `${minute}.${fingerprint(content)}`);
// 0 for what is no entry: a file may hold anything.
function minuteOf(entry) {
  const minute = typeof entry === "number" ? Math.abs(entry)
    : typeof entry === "string" && /^[1-9]\d*\.[0-9a-z]*$/.test(entry) ? parseInt(entry, 10) : 0;
  return Number.isSafeInteger(minute) && minute < 2 ** 31 ? minute : 0;
}
function fits(entry, content, tick) {
  if (!minuteOf(entry)) return false;
  if (tick) return typeof entry === "number" && entry > 0 === Boolean(content);
  return typeof entry === "string" && entry.slice(entry.indexOf(".") + 1) === fingerprint(content);
}

// Whether `is` is the record `was` with nothing but fields added to it. An empty list says as much as none: the undo of a
// deletion leaves a fixed item with an empty list of skipped months, which tidying then drops.
function onlyFilledIn(was, is) {
  const within = (a, b) => a === b || (a !== null && b !== null && typeof a === "object" && typeof b === "object"
    && Array.isArray(a) === Array.isArray(b) && (!Array.isArray(a) || a.length === b.length)
    && Object.keys(a).every(key => (Object.hasOwn(b, key) ? within(a[key], b[key]) : Array.isArray(a[key]) && !a[key].length)));
  try { return within(JSON.parse(was), JSON.parse(is)); } catch { return false; } // gone, new, or a plain text
}

// The times after the records changed from `before` to `after`. minute: when the user changed them. null: they did not.
// The one rule: an entry belongs to content that a save wrote. It has the minute of that save, but never an earlier one
// than the content it replaced: on a device whose clock is behind, a change would otherwise look older than what it
// changed, and lose to it once times decide. Only a save makes an entry. Nothing else may hand a time on to other
// content, such as to the removal of a record. Two things are no edit and leave the time as it is: filling in fields, and
// the app sorting a record with a time of its own, which would else fall back to that one.
function newTimes(before, after, times, minute) {
  const copies = new WeakSet(); // each box on the way is copied once, however many of its records changed
  const copy = box => {
    if (copies.has(box)) return box;
    const made = isObject(box) ? { ...box } : {};
    copies.add(made);
    return made;
  };
  let out = times;
  for (const [path, was, is] of changes(before, after)) {
    const tick = isTick(path), old = at(times, path);
    // A time that does not fit what was there has no say, so one made up in a file does not come back.
    const known = Math.max(fits(old, was, tick) ? minuteOf(old) : 0, ownMinute(was));
    let entry; // stays undefined when nothing is known or the record itself says it
    const time = Math.max(minute ?? 0, known), edit = minute !== null;
    if ((edit || (known && !tick && is !== undefined && (ownMinute(is) || onlyFilledIn(was, is)))) && time > ownMinute(is)) entry = entryFor(time, is, tick);
    if (entry === old) continue;
    let box = out = copy(out);
    for (const key of path.slice(0, -1)) {
      const inner = copy(own(box, key));
      put(box, key, inner);
      box = inner;
    }
    if (entry === undefined) delete box[path.at(-1)];
    else put(box, path.at(-1), entry);
  }
  return out;
}

// Notes in state.times what changed since `before` (minute as in newTimes) and returns the snapshot of the state as it
// is then. With `part` (not "logs"), only that part is looked at: the rest stays as in `before`.
export function stamp(state, before, minute, part) {
  const after = part === undefined ? snapshot(state)
    : { parts: new Map(before.parts).set(part, JSON.stringify(state[part])), days: before.days };
  const times = newTimes(before, after, state.times, minute);
  if (times !== state.times) {
    state.times = times;
    after.parts.set("times", timesText(times));
  }
  return after;
}

// The content an entry at `path` belongs to.
function contentOf(state) {
  const split = new Map();
  let entries;
  return ([part, ...path]) => {
    if (part === "done") {
      const [habit, month, day] = path, completed = own(state.logs, month + day)?.completed;
      return Array.isArray(completed) && completed.includes(habit);
    }
    if (part === "logs") {
      const [month, day, field] = path;
      return text(own(own(state.logs, month + day), field));
    }
    if (part === "ledger" && path[0] === "transactions") { // thousands, and few are asked for: one by one
      entries ??= new Map(listOf(own(state, part)?.transactions).filter(record => record?.id != null).map(record => [String(record.id), record]));
      return text(entries.get(path[1]));
    }
    if (!split.has(part)) split.set(part, itemsOf(part, part === "ledger" ? { ...own(state, part), transactions: [] } : own(state, part)));
    return at(split.get(part), path);
  };
}

// The minute the record at `path` (as in state.times) last changed, or undefined when that is unknown.
export function timeOf(state, path) {
  const entry = at(state.times, path);
  const content = contentOf(state)(path);
  return fits(entry, content, isTick(path)) ? minuteOf(entry) : ownMinute(content) || undefined;
}

// The records were replaced or put together from `sources`: of the times those bring, each record takes the latest
// that fits what is there now, and only from a source that holds the same: content a merge happens upon may be what an
// older time was left behind by. Names are sorted, so the same records get the same text on every device.
export function follow(result, sources) {
  const content = contentOf(result), theirs = sources.map(source => (source === result ? content : contentOf(source ?? {})));
  const pick = (found, path) => {
    const boxes = found.filter(isObject);
    if (boxes.length) {
      const out = {};
      for (const key of [...new Set(boxes.flatMap(Object.keys))].sort()) {
        const value = pick(found.map(box => own(box, key)), [...path, key]);
        if (value !== undefined) put(out, key, value);
      }
      return Object.keys(out).length ? out : undefined;
    }
    const tick = isTick(path), now = content(path), held = found.filter((_, i) => theirs[i](path) === now);
    let latest;
    for (const entry of held) if (fits(entry, now, tick) && minuteOf(entry) > minuteOf(latest)) latest = entry;
    return latest;
  };
  return pick(sources.map(source => source?.times), []);
}

// The records with only those times that fit them. Everything that comes in as a whole passes here once (core/store.js,
// a cloud copy before it is tidied), so no left-over time waits for its old content to turn up again. Times that
// cannot be checked are left out: they never keep the records from being used.
export function withOwnTimes(records) {
  if (records?.times === undefined) return records;
  const { times: _, ...rest } = records;
  try {
    const times = follow(records, [records]);
    return times === undefined ? rest : { ...records, times };
  } catch (error) {
    console.warn("Life Ledger: change times were not checked", error);
    return rest;
  }
}
