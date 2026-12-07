import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../public/android-face.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../public/android-face.css', import.meta.url), 'utf8');
const copy = vm.runInNewContext(`${source.slice(source.indexOf('  const COPY ='), source.indexOf('  function core()'))}\nCOPY`);
const labels = language => vm.runInNewContext(`${source.slice(source.indexOf('  const labelSegmenter ='), source.indexOf('  function habitIconTone'))}\n({ truncateLabel, shortHabitLabel })`, { Intl, lang: () => language });

test('B1 labels truncate whole graphemes with an ellipsis', () => {
  const zh = labels('zh');
  assert.equal(zh.shortHabitLabel('冥想🧘🏻‍♀️'), '冥想🧘🏻‍♀️');
  assert.equal(zh.shortHabitLabel('刻意练习表达'), '刻意练习表…');
  assert.equal(zh.truncateLabel('abcd🧘🏻‍♀️ef', 5), 'abcd🧘🏻‍♀️…');
  assert.equal(zh.truncateLabel('áb🇩🇪c', 3), 'áb🇩🇪…');
  assert.equal(labels('de').shortHabitLabel('Eine so kleine Aufgabe'), 'Eine so kl…');
  assert.equal(labels('en').shortHabitLabel('A rather long task'), 'A rather l…');
  assert.equal(zh.truncateLabel('abcdefghijklmnopqr🧘🏻‍♀️', 18), 'abcdefghijklmnopqr…');
  assert.match(source, /const shortSource = truncateLabel\(cleanSource, 18\)/);
});

test('B4/B24 Android typography uses scalable rem with a readable floor', () => {
  assert.doesNotMatch(css, /font-size:\s*[\d.]+px/);
  assert.match(css, /data-android-font-scale="large"\]\s*\{\s*font-size: 120%/);
  for (const [, value] of css.matchAll(/font-size:\s*([\d.]+)rem/g)) assert.ok(Number(value) >= 0.72, value);
});

test('B11 zero progress stays empty and only positive spending highlights today', () => {
  const widths = [...source.matchAll(/width:\$\{(Math\.min\(100, Math\.max\(0, (?:budgetPct|row\.pct|pct)\)\))\}%/g)];
  assert.equal(widths.length, 3);
  for (const [, expression] of widths) {
    for (const [value, expected] of [[0, 0], [25, 25], [-3, 0], [120, 100]]) {
      assert.equal(vm.runInNewContext(expression, { budgetPct: value, row: { pct: value }, pct: value }), expected);
    }
  }
  const expression = source.match(/\.map\(b => (`<span class="a-sp-b[^\n]+?`)\)/)[1];
  const bar = b => vm.runInNewContext(expression, { b });
  assert.doesNotMatch(bar({ isSelected: true, minor: 0, heightPct: 14 }), /is-today/);
  assert.match(bar({ isSelected: true, minor: 100, heightPct: 50 }), /is-today/);
  assert.doesNotMatch(bar({ isSelected: false, minor: 100, heightPct: 50 }), /is-today/);
});

test('B18/B19/B22/B27 local planning, active counts, writing actions and German copy', () => {
  for (const [language, active] of [['zh', '进行中 7'], ['en', 'Active 7'], ['de', 'Aktiv 7']]) {
    const c = copy[language];
    const horizon = `${c.history.horizonNoPhase} ${c.history.horizonEmpty}`;
    assert.doesNotMatch(horizon, /Mac|同步|sync|synchronisiert/i);
    assert.match(horizon, /手机|this phone|diesem Handy/);
    assert.equal(c.habits.filterAll(7), active);
    assert.notEqual(c.history.weekReviewAction(false), c.history.weekReviewAction(true));
  }
  assert.equal(copy.zh.history.weekReviewAction(false), '去撰写');
  assert.equal(copy.en.history.weekReviewAction(true), 'Edit');
  assert.match(copy.de.money.emptyDesc, /CSV \/ PDF/);
  const format = vm.runInNewContext(`${source.slice(source.indexOf('  function formatShortMonth('), source.indexOf('  function formatWeekRangeLabel('))}\nformatShortMonth`, { Intl, lang: () => 'de', localeTag: () => 'de-DE' });
  assert.equal(format(new Date(2026, 11, 1, 12)), 'Dez.');
  assert.equal(format(new Date(2026, 4, 1, 12)), 'Mai');
});

test('B12 daily timeline renders only matching local photos and preserves focal point', () => {
  const root = { hidden: true, innerHTML: '', querySelectorAll: () => [] };
  const data = { ym: '2026-12', firstDow: 1, counts: { good: 0, calm: 0, low: 0 }, calendarDays: [], recordedDays: 2,
    entries: ['2026-12-05', '2026-12-04'].map(date => ({ date, text: 'Entry', doneCount: 0, totalHabits: 0 })) };
  const photos = [{ id: 'photo', date: '2026-12-05', url: 'blob:local-photo', x: 23, y: 71 }];
  const render = vm.runInNewContext(`${source.slice(source.indexOf('  function renderTimelineDaily()'), source.indexOf('  function fitReviewTextarea('))}\nrenderTimelineDaily`, {
    Intl, Date, timelineYm: '2026-12', els: { timelineRoot: root }, lang: () => 'en', localeTag: () => 'en-GB',
    getActiveView: () => 'timeline', core: () => ({ getMonthTimelineData: () => data, getTodayIso: () => '2026-12-06' }),
    panelChanged: () => true, ensureUserWallLoaded: () => {}, activeWallList: () => photos,
    t: () => copy.en, ICONS: {}, escapeHtml: String, formatTopDate: String, formatYmLabel: String, formatShortMonth: () => "Dec",
    toIsoDate: date => date.toISOString().slice(0, 10),
  });
  render();
  assert.equal((root.innerHTML.match(/class="a-tl-thumb"/g) || []).length, 1);
  assert.match(root.innerHTML, /src="blob:local-photo" style="object-position:23% 71%"/);
  // Old rows without explicit dates use their existing local creation timestamp.
  delete photos[0].date;
  photos[0].created = new Date('2026-12-05T12:00:00Z').getTime();
  render();
  assert.match(root.innerHTML, /blob:local-photo/);
});

test('B18 no phase and no goals produces one illustrated empty card', () => {
  const root = { hidden: true, innerHTML: '' };
  const render = vm.runInNewContext(`${source.slice(source.indexOf('  function renderTimelineHorizon()'), source.indexOf('  function renderHabits()'))}\nrenderTimelineHorizon`, {
    els: { horizonRoot: root }, getActiveView: () => 'longrange', panelChanged: () => true,
    core: () => ({ getHorizonData: () => ({ currentPhase: null, goals: [] }) }),
    t: () => copy.en, ICONS: { firstRunArt: '<svg></svg>' }, escapeHtml: String,
  });
  render();
  assert.equal((root.innerHTML.match(/<section/g) || []).length, 1);
  assert.match(root.innerHTML, /<svg><\/svg>/);
  assert.match(root.innerHTML, /this phone/);
});
