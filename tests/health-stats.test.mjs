import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../core/health-stats.js';
import { barsModel, timingModel } from '../ui/health-charts.js';
test('health windows skip missing, zero, invalid and nap-only observations', () => {
  assert.equal(S.windowMean({'2026-12-17':10,'2026-12-15':20,'2026-12-16':0},'2026-12-17',7),15);
  assert.equal(S.windowMean({'2026-12-17':{asleep:0,nap:60}},'2026-12-17',7,0,x=>x.asleep),0);
  assert.equal(S.windowMean({},'2026-12-17',7,0,x=>x.asleep),0);
});
test('clock mean and SD unwrap midnight; spread is one hour', () => {
  const s=S.clockStats(['23:30','00:30','']);
  assert.equal(s.spread,60); assert.equal(s.sd,30); assert.equal(S.time(s.mean),'00:00');
  assert.equal(S.time(S.clockStats([]).mean),'—');
});
test('equal-window and last-year comparisons require seven records on both sides', () => {
  const end='2026-12-17', data={};
  for(const d of S.dates(end,7)) data[d]=200;
  for(const d of S.dates(S.shift(end,-7),6)) data[d]=100;
  assert.equal(S.compare(data,end,7,S.shift(end,-7)),null);
  data[S.shift(end,-13)]=100;
  assert.equal(S.compare(data,end,7,S.shift(end,-7)).percent,100);
  assert.equal(S.compare(data,end,7,S.lastYear(end)),null);
  for(const d of S.dates(S.lastYear(end),7)) data[d]=100;
  assert.equal(S.compare(data,end,7,S.lastYear(end)).delta,100);
  assert.equal(S.lastYear('2024-02-29'),'2023-02-28');
});
test('weekday/weekend bedtime difference needs two valid nights per group', () => {
  const data={}; for(const d of S.dates('2026-12-13',7)) data[d]={asleep:420,bed:[0,6].includes(new Date(d+'T12:00:00').getDay())?'00:30':'23:30',wake:'07:30',deep:60,rem:90};
  assert.ok(Math.abs(S.sleepStats(data,'2026-12-13',7).jetlag-60)<1e-8);
  delete data['2026-12-12'];
  assert.equal(S.sleepStats(data,'2026-12-13',7).jetlag,null);
});

test('chart models keep gaps and label every recorded value', () => {
  globalThis.document = {documentElement:{lang:'en'}};
  const chart=barsModel([{day:'2026-12-16',value:100},{day:'2026-12-17'}],50,'Steps <test>');
  assert.equal(chart.rows.filter(r=>r.bar).length,1);
  assert.ok(chart.reference); assert.match(chart.label,/^Steps <test>: 2026-12-16 100$/);
  const sleep=timingModel({'2026-12-17':{asleep:420,bed:'23:30',wake:'07:00'}},'2026-12-17',7,'Sleep');
  assert.equal(sleep.rows.filter(r=>r.bar).length,1);
  assert.doesNotMatch(JSON.stringify(sleep),/NaN|null,"height"|undefined/);
  assert.match(sleep.label,/23:30–07:00/);
});
