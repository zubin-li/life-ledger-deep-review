import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = file => readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8');

test('no standalone offsetWidth animation flushes in first-party animation modules', () => {
  for (const file of ['app.js', 'interaction.js', 'insights.js', 'ledger-ui.js', 'hairline.js', 'today-cards.js']) {
    // Widths used in real calculations remain allowed; standalone reads never are.
    assert.doesNotMatch(read(file), /(?:void\s+)?[\w.$]+(?:\?\.)?\.?offsetWidth\s*;/, file);
  }
  assert.doesNotMatch(read('app.js'), /\.getTotalLength\(/);
  assert.match(read('app.js'), /class="insight-plot-line" pathLength="1"/);
});

function fixture() {
  const frames = [];
  const root = { requestAnimationFrame: cb => (frames.push(cb), frames.length) };
  vm.runInNewContext(read('interaction.js'), { window: root });
  return { api: root.LifeLedgerInteraction, frames, tick: () => frames.splice(0).forEach(cb => cb()) };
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
