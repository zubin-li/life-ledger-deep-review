// Shared SVG grammar and read-only Review renderer. All chart text is escaped.
(() => {
  const S = globalThis.LifeLedgerHealthStats;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const lang = () => document.documentElement.lang || 'en';
  const text = (zh, en, de) => lang().startsWith('zh') ? zh : lang().startsWith('de') ? de : en;
  const num = n => Number.isFinite(n) ? Math.round(n).toLocaleString(lang()) : '—';
  const compact = n => new Intl.NumberFormat(lang(), { notation: 'compact', maximumFractionDigits: 1 }).format(n);
  const svg = (body, label, width = 640) => `<svg class="health-chart" viewBox="0 0 ${width} 160" role="img" aria-label="${esc(label)}">${body}</svg>`;
  const line = (y, right = 630) => `<path class="health-reference" d="M36 ${y}H${right}"/>`;
  function bars(rows, baseline, label, small = false, interactive = false) {
    const width = small && rows.length === 7 ? 360 : 640;
    const top = Math.max(1, baseline || 0, ...rows.map(r => r.value || 0)), w = (width - 50) / rows.length;
    return svg((baseline ? line(130 - baseline / top * 105, width - 10) : '') + rows.map((r, i) => {
      const x = 38 + i * w, h = (r.value || 0) / top * 105;
      return `${r.value > 0 ? `<rect ${interactive ? `tabindex="0" role="button" data-health-bar-day="${esc(r.day)}" data-health-bar-value="${r.value}" aria-label="${esc(r.day)}: ${num(r.value)}"` : ''} x="${x}" y="${130-h}" width="${Math.max(1, w * .65)}" height="${h}" rx="2"/>` : ''}${small && r.value > 0 ? `<text x="${x+w*.32}" y="${Math.max(12, 125-h)}" text-anchor="middle">${esc(compact(r.value))}</text>` : ''}${small || rows.length <= 12 || i % Math.ceil(rows.length / 7) === 0 ? `<text x="${x+w*.32}" y="151" text-anchor="middle">${esc(r.label || r.day.slice(5))}</text>` : ''}`;
    }).join(''), label + ': ' + rows.filter(r => r.value > 0).map(r => `${r.day} ${num(r.value)}`).join('; '), width);
  }
  function timing(data, end, n, label) {
    const width = n === 7 ? 360 : 640;
    const rows = S.dates(end, n).map(day => {
      const v = data?.[day], bed = v?.asleep > 0 ? S.clock(v.bed) : null, wake = v?.asleep > 0 ? S.clock(v.wake) : null;
      let a = bed == null ? null : bed < 1080 ? bed + 1440 : bed;
      let b = wake; if (a !== null && b !== null) while (b <= a) b += 1440;
      return { day, a, b };
    });
    const valid = rows.filter(r => r.a !== null && r.b !== null), lo = Math.floor(Math.min(1260, ...valid.map(r => r.a)) / 60) * 60, hi = Math.ceil(Math.max(2040, ...valid.map(r => r.b)) / 60) * 60;
    const y = m => 14 + (m - lo) / (hi - lo) * 115, w = (width - 50) / n;
    let body = [lo, (lo+hi)/2, hi].map(m => `<text x="0" y="${y(m)+4}">${S.time(m)}</text><path class="health-grid" d="M36 ${y(m)}H${width-10}"/>`).join('');
    body += rows.map((r, i) => `${r.a !== null && r.b !== null ? `<rect x="${38+i*w}" y="${y(r.a)}" width="${Math.max(2, w*.6)}" height="${y(r.b)-y(r.a)}" rx="3"/>` : ''}${n <= 7 || i % Math.ceil(n / 7) === 0 ? `<text x="${38+i*w}" y="151">${r.day.slice(5)}</text>` : ''}`).join('');
    return svg(body, label + ': ' + valid.map(r => `${r.day} ${S.time(r.a)}–${S.time(r.b)}`).join('; '), width);
  }
  function trend(data, end, n, label, all = false) {
    const days = S.dates(end, n), base = S.values(data, end, 60, 7), mean = S.mean(base), sd = S.sd(base);
    const vals = S.values(data, end, n), lo = Math.min(...vals, mean ? mean-sd : Infinity), hi = Math.max(...vals, mean ? mean+sd : 0);
    if (!vals.length) return svg('', label + ' —');
    const y = v => 130 - (v-lo) / (hi-lo || 1) * 110, x = i => 38 + i * 590 / Math.max(1, n-1);
    let body = mean && !all ? `<rect class="health-band" x="36" y="${y(mean+sd)}" width="594" height="${Math.max(1,y(mean-sd)-y(mean+sd))}"/>` : '';
    let path = '', prior = false;
    days.forEach((day, i) => {
      if (!(data?.[day] > 0)) { if (!all) prior = false; return; }
      body += `<circle cx="${x(i)}" cy="${y(data[day])}" r="2.5"/>`;
      const v = all ? data[day] : S.windowMean(data, day, 7);
      path += `${prior ? 'L' : 'M'}${x(i)} ${y(v)} `; prior = true;
    });
    body += `<path class="health-trend" d="${path}"/><text x="0" y="22">${num(hi)}</text><text x="0" y="132">${num(lo)}</text><text x="38" y="151">${days[0].slice(5)}</text><text x="570" y="151">${end.slice(5)}</text>`;
    return svg(body, `${label}: ${num(S.mean(vals))}; ${text('每日点 · 7天均线 · 常态范围','daily dots · 7-day mean · typical range','Tagespunkte · 7-Tage-Mittel · üblicher Bereich')}`);
  }
  const sleepNote = s => `${text('平均入睡','Average bedtime','Ø Schlafenszeit')} ${S.time(s.beds.mean)} · ${text('平均起床','Average wake time','Ø Aufwachzeit')} ${S.time(s.wakes.mean)} · ${text('入睡相差','Bedtime spread','Schlafenszeit-Spanne')} ${s.beds.count > 1 ? S.duration(s.beds.spread) : '—'} · ${text('起床相差','Wake spread','Aufwachzeit-Spanne')} ${s.wakes.count > 1 ? S.duration(s.wakes.spread) : '—'}`;
  const partial = (health, day) => {
    const at = new Date(health?.importedAt);
    return day === S.iso(new Date()) && Number.isFinite(+at) && S.iso(at) === day ? text(`截至 ${S.time(at.getHours()*60+at.getMinutes())} 导入（当日未结束）`, `Imported at ${S.time(at.getHours()*60+at.getMinutes())} · partial day`, `Import ${S.time(at.getHours()*60+at.getMinutes())} · Tag unvollständig`) : '';
  };
  function render(health, end, n) {
    const host = document.getElementById('reviewHealth'); if (!host) return;
    const has = health && [health.steps, health.sleep, ...Object.values(health.vitals || {})].some(d => Object.keys(d || {}).length);
    host.hidden = !has; if (!has) return;
    host.setAttribute('aria-label', text('健康', 'Health', 'Gesundheit'));
    document.querySelectorAll('[data-analytics-window]').forEach(button => { const active = +button.dataset.analyticsWindow === n; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)); });
    const tableOpen = host.querySelector('.health-daily')?.open || false;
    const days = S.dates(end, n), steps = health.steps || {}, sleep = health.sleep || {}, v = health.vitals || {}, xs = S.values(steps, end, n), avg = S.mean(xs), baseline = S.windowMean(steps, end, 30, n), ss = S.sleepStats(sleep, end, n);
    const comparison = (data, other) => { const c = S.compare(data, end, n, other); return c ? `${c.percent >= 0 ? '+' : ''}${c.percent.toFixed(1)}%` : text('记录不足7天','Need 7 recorded days per period','Je Zeitraum 7 erfasste Tage nötig'); };
    const stat = (name, value) => `<div><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`;
    const section = (id, title, body) => `<article id="reviewHealth-${id}" class="health-metric" tabindex="-1"><h3>${title}</h3>${body}</article>`;
    const best = days.filter(d => steps[d] > 0).sort((a,b) => steps[b]-steps[a])[0];
    const months = Array.from({length:12}, (_, i) => { const d = new Date(`${end}T12:00:00`); d.setDate(1); d.setMonth(d.getMonth()-11+i); const last = S.iso(new Date(d.getFullYear(), d.getMonth()+1, 0,12)); const cutoff = last > end ? end : last; return { day:S.iso(d), label:new Intl.DateTimeFormat(lang(),{month:'short'}).format(d), value:Math.round(S.windowMean(steps, cutoff, new Date(`${cutoff}T12:00:00`).getDate())) }; });
    host.innerHTML = `<header class="panel-heading"><div><span class="kicker">${text('健康历史','HEALTH HISTORY','GESUNDHEITSVERLAUF')}</span><h2>${text('健康','Health','Gesundheit')}</h2><p>${days[0]} — ${end} · ${n} ${text('天','days','Tage')}</p></div><div class="health-periods">${[7,30,90].map(k=>`<button type="button" data-health-window="${k}" aria-pressed="${k===n}">${k} ${text('天','days','Tage')}</button>`).join('')}</div></header>`;
    host.innerHTML += section('steps', text('步数','Steps','Schritte'), `<p class="health-headline">${xs.length ? num(avg) : '—'} <small>${text('日均','daily average','Tagesmittel')}</small></p><p>${xs.length}/${n} ${text('天有记录','days recorded','Tage erfasst')} · ${partial(health,end)}</p>${bars(days.map(day=>({day,value:steps[day]})),avg,text('每日步数；虚线为本期日均','Daily steps; dashed period mean','Tagesschritte; gestrichelt: Periodenmittel'),false,true)}<dl class="health-stats">${stat(text('总步数','Total','Gesamt'),num(xs.reduce((a,b)=>a+b,0)))}${stat(text('最佳一天','Best day','Bester Tag'),best ? `${best} · ${num(steps[best])}`:'—')}${stat(text('高于此前30天日均的天数','Days above prior 30-day mean','Tage über Mittel der 30 Tage davor'),baseline ? `${xs.filter(x=>x>baseline).length} · ${text('日均','mean','Mittel')} ${num(baseline)}`:'—')}${stat(text('较前期','Previous period','Vorperiode'),comparison(steps,S.shift(end,-n)))}${stat(text('较去年同期','Same period last year','Vorjahreszeitraum'),comparison(steps,S.lastYear(end)))}</dl><h4>${text('近12个月日均','12-month daily averages','Tagesmittel der letzten 12 Monate')}</h4>${bars(months,0,text('月度日均步数','Monthly daily steps','Monatliches Tagesmittel'),true)}`);
    host.innerHTML += section('sleep',text('睡眠','Sleep','Schlaf'), `<p class="health-headline">${ss.count ? S.duration(ss.duration):'—'}</p><p>${ss.count}/${n} ${text('晚有记录','nights recorded','Nächte erfasst')}</p>${timing(sleep,end,n,text('入睡至起床','Bedtime to wake','Schlafens- bis Aufwachzeit'))}<p>${sleepNote(ss)}</p><dl class="health-stats">${stat(text('入睡标准差','Bedtime SD','Schlafenszeit-SD'),ss.beds.count>1?S.duration(ss.beds.sd):'—')}${stat(text('起床标准差','Wake time SD','Aufwachzeit-SD'),ss.wakes.count>1?S.duration(ss.wakes.sd):'—')}${stat(text('平均深睡','Average deep','Ø Tiefschlaf'),ss.deep?S.duration(ss.deep):'—')}${stat(text('平均REM','Average REM','Ø REM'),ss.rem?S.duration(ss.rem):'—')}${stat(text('周末−工作日入睡差','Weekend − weekday bedtime','Wochenende − Werktag Schlafenszeit'),ss.jetlag===null?'—':`${ss.jetlag<0?'−':'+'}${S.duration(Math.abs(ss.jetlag))}`)}</dl>`);
    host.innerHTML += section('vitals',text('生命体征','Vitals','Körperwerte'), ['rhr','hrv'].map(k=>{ const data=v[k]||{}, label=k==='rhr'?text('静息心率','Resting HR','Ruhepuls'):'HRV', unit=k==='rhr'?'bpm':'ms'; return `<h4>${label}</h4><p>${S.values(data,end,n).length}/${n} · ${S.values(data,end,n).length ? num(S.windowMean(data,end,n)) : '—'} ${unit} · ${text('较前期','Previous period','Vorperiode')} ${comparison(data,S.shift(end,-n))}</p>${trend(data,end,n,label)}<p>${text('每日点 · 7天均线 · 截至7天前的60天常态范围（均值±1标准差）','Daily dots · 7-day mean · 60-day typical range ending 7 days earlier (mean ± 1 SD)','Tagespunkte · 7-Tage-Mittel · 60-Tage-Bereich bis vor 7 Tagen (Mittel ± 1 SD)')}</p>`; }).join('') + (()=>{const data=v.vo2||{}, ds=Object.keys(data).filter(d=>d<=end&&d>=S.shift(end,-399)&&data[d]>0).sort(), a=ds[0], b=ds.at(-1); return `<h4>VO2 max</h4><p>${a?`${a}: ${data[a]} → ${b}: ${data[b]} · Δ ${(data[b]-data[a]).toFixed(1)} ml/kg/min`:'—'}</p>${trend(data,end,400,'VO2 max',true)}`;})());
    host.innerHTML += `<details class="health-daily" ${tableOpen ? 'open' : ''}><summary>${text('全部每日数据','All daily data','Alle Tagesdaten')}</summary><div class="health-table-scroll"><table><caption>${days[0]} — ${end}</caption><thead><tr>${[text('日期','Date','Datum'),text('步数','Steps','Schritte'),text('睡眠','Sleep','Schlaf'),text('入睡','Bed','Schlafenszeit'),text('起床','Wake','Aufwachzeit'),'RHR (bpm)','HRV (ms)'].map(s=>`<th scope="col">${s}</th>`).join('')}</tr></thead><tbody>${[...days].reverse().map(day=>`<tr data-health-date="${day}"><th scope="row">${day}</th><td>${steps[day]>0?num(steps[day]):'—'}</td><td>${sleep[day]?.asleep>0?S.duration(sleep[day].asleep):'—'}</td><td>${esc(sleep[day]?.bed||'—')}</td><td>${esc(sleep[day]?.wake||'—')}</td><td>${v.rhr?.[day]>0?num(v.rhr[day]):'—'}</td><td>${v.hrv?.[day]>0?num(v.hrv[day]):'—'}</td></tr>`).join('')}</tbody></table></div></details>`;
    const stepChart = host.querySelector('#reviewHealth-steps .health-chart');
    stepChart?.setAttribute('role', 'group');
    const scrub = event => {
      const bar = event.target.closest('[data-health-bar-day]'); if (!bar) return;
      if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
      if (event.type === 'keydown') event.preventDefault();
      const headline = host.querySelector('#reviewHealth-steps .health-headline');
      headline.textContent = `${bar.dataset.healthBarDay} · ${num(+bar.dataset.healthBarValue)} ${text('步', 'steps', 'Schritte')}`;
    };
    for (const event of ['pointerover', 'click', 'focusin', 'keydown']) stepChart?.addEventListener(event, scrub);
    host.querySelectorAll('[data-health-window]').forEach(button=>button.addEventListener('click',()=> { LifeLedgerPage.page.analyticsWindow=+button.dataset.healthWindow; LifeLedgerPage.renderReview(); }));
  }
  globalThis.LifeLedgerHealthReview = { render, bars, timing, trend, sleepNote, partial, text };
})();
