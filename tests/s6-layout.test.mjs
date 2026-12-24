import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
const read = file => readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8');

test('no standalone offsetWidth animation flushes in first-party animation modules', () => {
  for (const file of ['interaction.js', 'insights.js', 'ledger-ui.js', 'hairline.js', 'today-cards.js']) {
    // Widths used in real calculations remain allowed; standalone reads never are.
    assert.doesNotMatch(read(file), /(?:void\s+)?[\w.$]+(?:\?\.)?\.?offsetWidth\s*;/, file);
  }
  for (const file of readdirSync(new URL('../ui/', import.meta.url), { recursive: true }).filter(file => /\.jsx?$/.test(file))) {
    assert.doesNotMatch(readFileSync(new URL(`../ui/${file}`, import.meta.url), 'utf8'), /(?:void\s+)?[\w.$]+(?:\?\.)?\.?offsetWidth\s*;/, file);
  }
  assert.doesNotMatch(readFileSync(new URL('../ui/page-render.js', import.meta.url), 'utf8'), /\.getTotalLength\(/);
  assert.match(readFileSync(new URL('../ui/views/ReviewDashboard.jsx', import.meta.url), 'utf8'), /className="insight-plot-line" pathLength="1"/);
});

function fixture() {
  const frames = [], timers = new Map();
  let timerId = 0;
  const root = { requestAnimationFrame: cb => (frames.push(cb), frames.length),
    setTimeout: (cb, duration) => { timers.set(++timerId, { cb, duration }); return timerId; },
    clearTimeout: id => timers.delete(id) };
  vm.runInNewContext(read('interaction.js'), { window: root });
  return { api: root.LifeLedgerInteraction, frames, timers, tick: () => frames.splice(0).forEach(cb => cb()) };
}

test('restartClass coalesces elements and classes, skips detached nodes and reads no geometry', () => {
  const { api, frames, tick } = fixture();
  const node = () => {
    const classes = new Set(['pulse']);
    return { classes, isConnected: true, classList: {
      remove: c => classes.delete(c), add: (...cs) => cs.forEach(c => classes.add(c)), contains: c => classes.has(c),
    }, get offsetWidth() { throw Error('forced layout'); } };
  };
  const a = node(), b = node(), detached = node();
  api.restartClass(a, 'pulse'); api.restartClass(a, 'other'); api.restartClass(a, 'pulse');
  api.restartClass(b, 'pulse'); api.restartClass(detached, 'pulse'); detached.isConnected = false;
  api.restartClass(null, 'pulse');
  assert.equal(frames.length, 1);
  assert.deepEqual([...a.classes], ['other'], "absent class starts at once; running 'pulse' is removed for a restart");
  tick();
  assert.deepEqual([...a.classes], ['other'], "removal survives one rendering opportunity");
  tick();
  assert.deepEqual([...a.classes].sort(), ['other', 'pulse']);
  assert.equal(b.classes.has('pulse'), true);
  assert.equal(detached.classes.size, 0);
  api.restartClass(a, 'pulse'); assert.equal(frames.length, 1); tick(); tick();
});

test('restartClass on an idle element adds the class now (no frame delay, cleanup timers stay aligned)', () => {
  const { api, frames } = fixture();
  const classes = new Set();
  const el = { isConnected: true, classList: { remove: c => classes.delete(c), add: (...cs) => cs.forEach(c => classes.add(c)), contains: c => classes.has(c) } };
  api.restartClass(el, 'pulse');
  assert.equal(classes.has('pulse'), true);
  assert.equal(frames.length, 0);
});

test('post-render queue measures every consumer before writes; reentrant work waits a frame', () => {
  const { api, frames, tick } = fixture();
  const events = [];
  api.afterRender(() => { events.push('read1'); return () => {
    events.push('write1'); api.afterRender(() => events.push('later'));
  }; });
  api.afterRender(() => { events.push('read2'); return () => events.push('write2'); });
  assert.equal(frames.length, 1); tick();
  assert.deepEqual(events, ['read1', 'read2', 'write1', 'write2']);
  tick(); assert.equal(events.at(-1), 'later');
});

function animationNode(initial = ['pulse']) {
  const classes = new Set(initial);
  return { classes, isConnected: true, classList: {
    remove: name => classes.delete(name), contains: name => classes.has(name),
    add: (...names) => names.forEach(name => classes.add(name)),
  } };
}

test('late animation arrivals wait two frames and cleanup starts at actual addition', () => {
  const { api, tick, timers } = fixture();
  const a = animationNode(), b = animationNode(), detached = animationNode([]);
  detached.isConnected = false;
  api.restartClass(detached, 'pulse', 100);
  assert.equal(detached.classes.size, 0);
  api.restartClass(a, 'pulse', 100);
  tick();
  api.restartClass(b, 'pulse', 200);
  assert.equal(timers.size, 0, 'background pause cannot expire an unstarted animation');
  tick();
  assert.equal(a.classes.has('pulse'), true);
  assert.equal(b.classes.has('pulse'), false);
  assert.deepEqual([...timers.values()].map(t => t.duration), [100]);
  tick();
  assert.equal(b.classes.has('pulse'), true);
  const oldTimers = [...timers.keys()];
  api.restartClass(a, 'pulse', 300);
  assert.equal(timers.has(oldTimers[0]), false);
  tick(); tick();
  for (const { cb } of timers.values()) cb();
  assert.equal(a.classes.has('pulse'), false);
  assert.equal(b.classes.has('pulse'), false);
});

test('post-render failures are isolated and same-key work keeps the latest request', () => {
  const { api, tick } = fixture();
  const events = [], key = {};
  api.afterRender(() => { throw Error('read failed'); });
  api.afterRender(() => { events.push('stale'); }, key);
  api.afterRender(() => { events.push('latest'); return () => { throw Error('write failed'); }; }, key);
  api.afterRender(() => { events.push('read'); return () => events.push('write'); });
  tick();
  assert.deepEqual(events, ['latest', 'read', 'write']);
});
