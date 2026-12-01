/* Symulator przepływu energii: animowana scena (słońce → panele → falownik ↔ magazyn → dom ← sieć) + oś doby.
   Dane: godzinowe wiersze z silnika (solve → rows) dla jednego dnia. Interpolacja między godzinami daje płynny ruch. */
'use strict';
const Sim = (() => {
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const kw = v => (Math.abs(v) < 0.005 ? '0' : v < 10 ? v.toFixed(1) : Math.round(v).toString()).replace('.', ',');
  const mixHex = (a, b, t) => { const pa = a.match(/\w\w/g).map(x => parseInt(x, 16)), pb = b.match(/\w\w/g).map(x => parseInt(x, 16)); return '#' + pa.map((x, i) => Math.round(lerp(x, pb[i], t)).toString(16).padStart(2, '0')).join(''); };
  const COL = { pv: '#26d7e5', bat: '#7ad07a', grid: '#f0a63b', house: '#d9fbff', warn: '#e0584a' };
  const DAYNAMES = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
  const MONTHS_G = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];

  let visible = true, rows = [], P = 6, playing = false, speed = 1, lastT = 0, raf = 0, ctx = null, refs = {}, built = false, paths = {}, dayInfo = null, dragging = false, seek = null;
  const state = { v: null };

  /* ---------- Dane ---------- */
  function setContext(c) { ctx = c; lastKey = ''; build(); }
  function setRows(day, dayRows, info) {
    rows = dayRows || []; dayInfo = info || {}; lastKey = '';
    if (!rows.length) return;
    P = clamp(P, 0, rows.length - 0.001);
    buildTimeline(); drawFrame(); updateStats();
  }
  function setPosition(p) { P = clamp(p, 0, Math.max(0, rows.length - 0.001)); const s = $('scrub'); if (s) s.value = (P / Math.max(1, rows.length)) * 24; drawFrame(); }
  function startHour() { return rows.length ? P : 0; }

  /* wartości w czasie p: przepływy interpolowane między środkami godzin, SoC między końcami */
  function valuesAt(p) {
    const n = rows.length, q = p - 0.5, i0 = clamp(Math.floor(q), 0, n - 1), i1 = clamp(i0 + 1, 0, n - 1), f = clamp(q - Math.floor(q), 0, 1), a = rows[i0], b = rows[i1];
    const L = k => (q < 0 ? a[k] : lerp(a[k], b[k], i0 === i1 ? 0 : f));
    const idx = clamp(Math.floor(p), 0, n - 1), fr = p - idx, cur = rows[idx];
    const socEnd = cur.socPct, socStart = idx > 0 ? rows[idx - 1].socPct : (ctx && ctx.socStartPct != null ? ctx.socStartPct : cur.socPct);
    const demand = L('demand'), unmet = L('unmet'), house = L('house');
    const v = {
      pv: L('pv'), potential: L('potential'), direct: L('direct'), chargePV: L('chargePV'), chargeGrid: L('chargeGrid'), discharge: L('discharge'), grid: L('grid'), unmet, spill: L('spill'), house, demand,
      toHouse: demand > 0 ? house * (demand - unmet) / demand : house,
      soc: lerp(socStart, socEnd, fr), idx, fr, row: cur, zone: cur.z, hour: cur.h + fr
    };
    const hsx = typeof HeatUI !== 'undefined' && HeatUI.sceneState ? HeatUI.sceneState(p, rows) : null;
    v.heatFlow = hsx ? hsx.flow : 0;
    v.heatOn = !!hsx; v.heatPct = hsx ? hsx.pct : 0;
    v.wasted = Math.max(0, v.potential - v.direct - v.chargePV - v.heatFlow);
    return v;
  }

  /* ---------- Scena (canvas + znaczniki HTML) ---------- */
  let lastKey = '', cvObs = null;
  const setTxt = (el, t) => { if (el && el.dataset.t !== t) { el.textContent = t; el.dataset.t = t; } };
  const setHtml = (el, t) => { if (el && el.dataset.t !== t) { el.innerHTML = t; el.dataset.t = t; } };
  function build() {
    const root = $('scene'); if (!root || !ctx) return;
    refs = { cv: $('sceneCv'), clock: $('clock'), dateTxt: $('dateTxt'), zoneDot: $('zoneDot'), zoneTxt: $('zoneTxt'), cloudTxt: $('cloudTxt'), sunTxt: $('sunTxt'), tag: {} };
    root.querySelectorAll('[data-tag]').forEach(el => { refs.tag[el.dataset.tag] = { el, n: el.querySelector('.tn'), v: el.querySelector('.tv'), s: el.querySelector('.ts') }; });
    Scene.mount(refs.cv); Scene.resize();
    if (!cvObs && 'ResizeObserver' in window) { cvObs = new ResizeObserver(() => { if (Scene.resize()) { lastKey = ''; drawFrame(); } }); cvObs.observe(refs.cv); }
    built = true; lastKey = '';
    if (rows.length) drawFrame();
  }
  function tag(k, name, val, sub, cls) {
    const t = refs.tag[k]; if (!t) return;
    setTxt(t.n, name); setTxt(t.v, val); setTxt(t.s, sub || '');
    const c = 'sc-tag ' + (cls || ''); if (t.el.className !== c) t.el.className = c;
  }
  const fmtW = w => w >= 1000 ? kw(w / 1000) + ' kW' : Math.round(w) + ' W';

  /* ---------- Rysowanie klatki ---------- */
  function drawFrame() {
    if (!built || !rows.length) return;
    const key = P.toFixed(3);
    if (key === lastKey) { moveHead(); return; }
    lastKey = key;
    const v = valuesAt(P); state.v = v;
    const c = ctx, off = c.mode === 'off', kwp = c.kwp || 1;
    const sr = dayInfo.sunrise ?? 6, ss = dayInfo.sunset ?? 18, h = v.hour, cloudAmt = dayInfo.cloud ?? .2;
    const day = h >= sr && h <= ss;
    /* HUD */
    const mins = Math.floor(v.fr * 60), clk = String(v.row.h).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
    setTxt(refs.clock, clk);
    const dt = new Date(v.row.d + 'T12:00:00Z'); setTxt(refs.dateTxt, `${DAYNAMES[dt.getUTCDay()]}, ${dt.getUTCDate()} ${MONTHS_G[dt.getUTCMonth()]}`);
    const price = c.prices[v.zone] ?? c.prices.flat;
    const zn = { cheap: 'tania strefa', peak: 'szczyt', mid: 'strefa pośrednia', flat: 'taryfa całodobowa' }[v.zone] || '';
    setTxt(refs.zoneTxt, `${zn} · ${price.toFixed(2).replace('.', ',')} zł/kWh`);
    refs.zoneDot.style.background = v.zone === 'cheap' ? '#26d7e5' : v.zone === 'peak' ? '#f0a63b' : '#9fb3b6';
    const wx = !day ? ['moon', 'noc'] : cloudAmt > .6 ? ['cloudy', 'pochmurno'] : cloudAmt > .3 ? ['cloudy', 'częściowe zachmurzenie'] : ['sun', 'słonecznie'];
    setHtml(refs.cloudTxt, `${ICON[wx[0]] || ''}<span>${wx[1]}</span>`);
    setTxt(refs.sunTxt, `${fmtH(sr)}–${fmtH(ss)}`);
    /* znaczniki */
    const flowsChg = v.chargePV + v.chargeGrid, net = flowsChg - v.discharge;
    const hasBat = c.capacity > 0, pct = hasBat ? clamp(v.soc, 0, 100) : 0;
    const acOut = v.direct + v.discharge, lim = c.inverter || 1;
    const ref = Math.max(1.4, (c.peakLoad || 2) * .85), lit = clamp(v.house / ref, .15, 1), dark = v.unmet > .02 && v.toHouse < v.house * .5;
    tag('pv', 'Panele', kw(v.pv) + ' kW', `z ${kw(kwp)} kWp`, v.wasted > .05 ? 'warn' : '');
    tag('inv', 'Falownik', `${kw(acOut)} / ${kw(lim)} kW`, acOut / lim > 1.001 ? 'przeciążony' : '', acOut / lim > 1.001 ? 'bad' : '');
    tag('bat', 'Magazyn', hasBat ? Math.round(pct) + '%' : '—', !hasBat ? 'brak magazynu' : flowsChg > .05 ? `ładuje się +${kw(flowsChg)} kW` : v.discharge > .05 ? `oddaje −${kw(v.discharge)} kW` : 'czuwa', !hasBat ? 'dim' : pct < 15 ? 'bad' : '');
    const heatSt0 = typeof HeatUI !== 'undefined' && HeatUI.sceneState ? HeatUI.sceneState(P, rows) : null;
    const l = { h: v.row.h, d: v.row.d };
    const act = (c.devices || []).map(d => ({ n: d.name.replace(/\s*\(.*?\)/, ''), w: deviceLoad(d, l, c.tMin) * (c.loadScale || 1) * 1000 })).filter(x => x.w > 20).sort((a, b) => b.w - a.w)[0];
    tag('house', 'Dom', kw(v.house) + ' kW', dark ? 'brak prądu' : act ? `${act.n.length > 20 ? act.n.slice(0, 19) + '…' : act.n} · ${fmtW(act.w)}` : '', dark ? 'bad' : '');
    tag('heat', heatSt0 ? (heatSt0.mats ? 'Dom (maty)' : 'Bufor ciepła') : '', heatSt0 ? Math.round(heatSt0.pct) + '%' : '', heatSt0 ? (heatSt0.flow > .05 ? `+${kw(heatSt0.flow)} kW z nadwyżki` : heatSt0.pct >= 98 ? 'pełny, nic nie pobiera' : `${kw(heatSt0.lvl)} / ${kw(heatSt0.cap)} kWh`) : '', heatSt0 ? (heatSt0.mats ? 'mo' : '') : 'hide');
    tag('grid', off ? 'Sieć · odłączona' : 'Sieć', off ? '—' : kw(v.grid) + ' kW', !off && v.grid > .05 ? `płacisz ${(v.grid * price).toFixed(2).replace('.', ',')} zł/h` : '', off ? 'dim' : '');
    /* scena */
    if (visible || !refs.painted) {
      const heatSt = typeof HeatUI !== 'undefined' && HeatUI.sceneState ? HeatUI.sceneState(P, rows) : null;
      Scene.paint({ heat: heatSt, hour: h, sr, ss, cloud: cloudAmt, pv: v.pv, kwp, house: v.house, lit: dark ? 0 : lit, toHouse: v.toHouse, grid: off ? 0 : v.grid, net, soc: pct, off, hasBat });
      refs.painted = true;
    }
    narrate(v);
    moveHead(v);
  }
  function fmtH(x) { const hh = Math.floor(x), mm = Math.round((x - hh) * 60); return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); }

  function narrate(v) {
    const el = $('narr'); if (!el || !ctx) return;
    const h = String(v.row.h).padStart(2, '0') + ':00', off = ctx.mode === 'off', fmt = x => `<b>${kw(x)} kW</b>`;
    let t = '';
    if (v.unmet > .02) t = `⚠ <b>${h}</b> — brakuje prądu: dom potrzebuje ${fmt(v.demand)}, a instalacja daje tylko ${fmt(v.demand - v.unmet)}. ${ctx.capacity > 0 ? 'Magazyn jest pusty.' : 'Bez magazynu dom działa tylko, gdy świeci słońce.'}`;
    else if (v.pv > .05) {
      t = `☀ <b>${h}</b> — panele produkują ${fmt(v.pv)}, dom zużywa ${fmt(v.house)}.`;
      if (v.chargePV > .05) t += ` Nadwyżka ${fmt(v.chargePV)} ładuje magazyn (${Math.round(v.soc)}%).`;
      if (v.heatFlow > .05) t += ` Nadwyżka ${fmt(v.heatFlow)} grzeje wodę i bufor ciepła.`;
      if (v.heatOn && v.heatFlow <= .05 && v.wasted > .05) t += v.heatPct >= 98 ? ' Bufor ciepła jest pełny (100%) i nic nie pobiera, bo nie ma dokąd odebrać ciepła: pojemność bufora jest mała w porównaniu z nadwyżką, a ciepło z niego schodzi tylko na CWU i ogrzewanie.' : ' Bufor ciepła nic nie pobiera: brak miejsca w zasobnikach albo ograniczenie mocy grzania (zwiększ moc grzania w kroku 1).';
      if (v.wasted > .05) t += ` ${off ? 'Magazyn pełny —' : 'Nie można oddać do sieci —'} <b style="color:#c8402f">${kw(v.wasted)} kW się marnuje</b>.`;
      if (v.discharge > .05) t += ` Magazyn dokłada ${fmt(v.discharge)}.`;
      if (v.grid - v.chargeGrid > .05) t += ` Resztę (${fmt(v.grid - v.chargeGrid)}) dobiera sieć.`;
    } else {
      t = `☾ <b>${h}</b> — panele nie produkują. Dom zużywa ${fmt(v.house)}`;
      if (v.discharge > .05) t += `, z czego ${fmt(v.discharge)} pokrywa magazyn (${Math.round(v.soc)}%)`;
      if (v.grid - v.chargeGrid > .05) t += `${v.discharge > .05 ? ' a' : ','} ${fmt(v.grid - v.chargeGrid)} pobierasz z sieci`;
      if (v.chargeGrid > .05) t += `. Magazyn ładuje się z sieci w taniej strefie (${fmt(v.chargeGrid)})`;
      t += '.';
    }
    if (el.dataset.t !== t) { el.innerHTML = '<span>' + t + '</span>'; el.dataset.t = t; }
  }

  /* ---------- Oś doby ---------- */
  let tl = { H: 250, W: 520, x0: 40, x1: 478, y0: 18, y1: 196, n: 0 };
  function buildTimeline() {
    const svg = $('timeline'); if (!svg || !rows.length) return;
    const n = rows.length; tl.n = n;
    const cw = svg.clientWidth, ch = svg.clientHeight;
    tl.H = cw > 50 && ch > 50 ? clamp(Math.round(tl.W * ch / cw), 170, 420) : 250; tl.y1 = tl.H - 36;
    svg.setAttribute('viewBox', `0 0 ${tl.W} ${tl.H}`);
    const hasBat = ctx && ctx.capacity > 0;
    const max = Math.max(.5, ...rows.map(r => Math.max(r.pv, r.house, r.grid))) * 1.15, X = i => tl.x0 + (tl.x1 - tl.x0) * i / n, Y = v => tl.y1 - (tl.y1 - tl.y0) * v / max, cx = i => X(i) + (X(1) - X(0)) / 2;
    const nf = v => v < 10 ? v.toFixed(1).replace('.', ',') : String(Math.round(v));
    let out = `<text x="${tl.x0}" y="11" font-size="11.5" font-weight="700" fill="#5a747d">moc [kW]</text>` + (hasBat ? `<text x="${tl.W - 2}" y="11" text-anchor="end" font-size="11.5" font-weight="700" fill="#2f9a52">magazyn</text>` : '');
    rows.forEach((r, i) => { if (r.z === 'cheap') out += `<rect x="${X(i)}" y="${tl.y0}" width="${X(i + 1) - X(i)}" height="${tl.y1 - tl.y0}" fill="rgba(38,215,229,.13)"/>`; });
    for (let i = 0; i <= 4; i++) { const v = max * i / 4, y = Y(v); out += `<line x1="${tl.x0}" x2="${tl.x1}" y1="${y}" y2="${y}" stroke="rgba(21,21,21,.09)"/><text x="${tl.x0 - 6}" y="${y + 4}" text-anchor="end" font-size="12" fill="#5a747d">${nf(v)}</text>`; }
    if (hasBat) for (const pct of [0, 50, 100]) { const y = tl.y1 - (tl.y1 - tl.y0) * pct / 100; out += `<text x="${tl.x1 + 6}" y="${y + 4}" font-size="12" fill="#2f9a52">${pct}%</text>`; }
    for (let i = 0; i <= n; i += 3) out += `<line x1="${X(i)}" x2="${X(i)}" y1="${tl.y0}" y2="${tl.y1 + 4}" stroke="rgba(21,21,21,.06)"/>`;
    const pts = k => rows.map((r, i) => `${cx(i).toFixed(1)},${Y(r[k]).toFixed(1)}`);
    out += `<polygon points="${cx(0)},${tl.y1} ${pts('pv').join(' ')} ${cx(n - 1)},${tl.y1}" fill="rgba(38,215,229,.3)"/><polyline points="${pts('pv').join(' ')}" fill="none" stroke="#26d7e5" stroke-width="2.6" stroke-linejoin="round"/>`;
    out += `<polyline points="${pts('grid').join(' ')}" fill="none" stroke="#f0a63b" stroke-width="2.2" stroke-linejoin="round"/>`;
    out += `<polyline points="${pts('house').join(' ')}" fill="none" stroke="#2a5d6b" stroke-width="2.4" stroke-linejoin="round"/>`;
    if (hasBat) out += `<polyline points="${rows.map((r, i) => `${cx(i).toFixed(1)},${(tl.y1 - (tl.y1 - tl.y0) * clamp(r.socPct, 0, 100) / 100).toFixed(1)}`).join(' ')}" fill="none" stroke="#7ad07a" stroke-width="2.2" stroke-dasharray="6 4"/>`;
    rows.forEach((r, i) => { if (r.unmet > .02) out += `<rect x="${X(i)}" y="${tl.y0}" width="${X(i + 1) - X(i)}" height="${tl.y1 - tl.y0}" fill="rgba(224,88,74,.22)"/>`; });
    for (let i = 0; i < n; i += 3) out += `<text x="${X(i)}" y="${tl.y1 + 20}" text-anchor="middle" font-size="12" fill="#5a747d">${String(rows[i].h).padStart(2, '0')}:00</text>`;
    out += `<g id="head"><line id="headL" x1="0" x2="0" y1="${tl.y0 - 4}" y2="${tl.y1 + 4}" stroke="#2a5d6b" stroke-width="2"/><circle id="headC" cx="0" cy="${tl.y0 - 4}" r="6" fill="#26d7e5" stroke="#fff" stroke-width="2"/></g>`;
    svg.innerHTML = out; refs.headL = svg.querySelector('#headL'); refs.headC = svg.querySelector('#headC');
  }
  function moveHead(v) {
    if (!refs.headL) return; const x = tl.x0 + (tl.x1 - tl.x0) * P / tl.n; refs.headL.setAttribute('x1', x); refs.headL.setAttribute('x2', x); refs.headC.setAttribute('cx', x);
    const s = $('scrub'); if (s && !dragging) s.value = (P / tl.n * 24).toFixed(2);
    const r = rows[Math.min(rows.length - 1, Math.floor(P))], el = $('tlRead');
    if (r && el) { const k = x2 => (Math.round(x2 * 10) / 10).toLocaleString('pl-PL'); const t = `<b>${String(r.h).padStart(2, '0')}:00</b><span style="color:#0e9fae">panele ${k(r.pv)} kW</span><span>dom ${k(r.house)} kW</span><span style="color:#c47a0a">sieć ${k(r.grid)} kW</span>${ctx && ctx.capacity > 0 ? `<span style="color:#2f9a52">magazyn ${Math.round(r.socPct)}%</span>` : ''}`; if (el.dataset.t !== t) { el.innerHTML = t; el.dataset.t = t; } }
  }

  function updateStats() {
    const el = $('dayStats'); if (!el || !rows.length) return;
    const sum = k => rows.reduce((a, r) => a + r[k], 0), f = x => (Math.round(x * 10) / 10).toLocaleString('pl-PL');
    const pvT = sum('pv'), hT = sum('house'), gT = sum('grid'), unmet = sum('unmet'), spill0 = sum('spill'), heatUsed = typeof HeatUI !== 'undefined' && HeatUI.dayHeat ? HeatUI.dayHeat(rows) : 0, spill = Math.max(0, spill0 - heatUsed);
    const socMin = Math.min(...rows.map(r => r.socPct)), socMax = Math.max(...rows.map(r => r.socPct));
    const selfPct = hT > 0 ? clamp(1 - (gT - sum('chargeGrid') + unmet) / (hT + 0.0001), 0, 1) : 0;
    const items = [['Produkcja dnia', f(pvT) + ' kWh'], ['Zużycie domu', f(hT) + ' kWh'], ['Z sieci', ctx && ctx.mode === 'off' ? '— (off-grid)' : f(gT) + ' kWh'], ['Własna energia', Math.round(selfPct * 100) + '%']];
    if (ctx && ctx.capacity > 0) items.push(['Magazyn (zakres)', Math.round(socMin) + '–' + Math.round(socMax) + '%']);
    if (heatUsed > .05) items.push(['Na ciepło (CWU/bufor)', f(heatUsed) + ' kWh']);
    if (spill > .05) items.push(['Zmarnowane', f(spill) + ' kWh']);
    if (unmet > .02) items.push(['Brak prądu', f(unmet) + ' kWh']);
    const dir = sum('direct'), dis = sum('discharge'), gH = Math.max(0, gT - sum('chargeGrid')), srcT = dir + dis + gH + unmet;
    const chg = sum('chargePV'), pvTot = dir + chg + heatUsed + spill;
    const leg = (items2, tot) => tot > 0.01 ? `<span class="dleg">${items2.filter(x => x[1] > 0.005).map(x => `<span><i style="background:${x[2]}"></i>${x[0]}</span>`).join('')}</span>` : '';
    const seg = (items2, tot) => tot > 0.01 ? items2.map(([n, v, col]) => v > 0.005 ? `<span style="flex:${v};background:${col}" title="${n}: ${f(v)} kWh"><i>${v / tot > .24 ? n + ' ' + Math.round(v / tot * 100) + '%' : v / tot > .07 ? Math.round(v / tot * 100) + '%' : ''}</i></span>` : '').join('') : '';
    const bars = `<div><div><small class="dh">Skąd energia dla domu${leg([['Panele', dir, '#26d7e5'], ['Magazyn', dis, '#7ad07a'], ['Sieć', gH, '#f0a63b'], ['Brak', unmet, '#e0584a']], srcT)}</small><div class="dbar">${seg([['Panele', dir, '#26d7e5'], ['Magazyn', dis, '#7ad07a'], ['Sieć', gH, '#f0a63b'], ['Brak', unmet, '#e0584a']], srcT)}</div></div>
      <div><small class="dh">Dokąd trafia produkcja paneli${leg([['Dom', dir, '#26d7e5'], ['Magazyn', chg, '#7ad07a'], ['Ciepło (CWU/bufor)', heatUsed, '#f0a63b'], ['Zmarnowane', spill, '#e0584a']], pvTot)}</small><div class="dbar">${seg([['Dom', dir, '#26d7e5'], ['Magazyn', chg, '#7ad07a'], ['Ciepło (CWU/bufor)', heatUsed, '#f0a63b'], ['Zmarnowane', spill, '#e0584a']], pvTot) || '<span style="flex:1;background:rgba(21,21,21,.09)"><i>brak produkcji</i></span>'}</div></div></div>`;
    const bal = $('dayBal'); if (bal) bal.innerHTML = bars.replace(/^<div>/, '').replace(/<\/div>$/, '');
    el.innerHTML = items.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('');
  }

  /* ---------- Pętla animacji ---------- */
  function frame(now) {
    const dt = Math.min(.1, (now - lastT) / 1000); lastT = now;
    if (seek) { const k = clamp((now - seek.t0) / 430, 0, 1), e = 1 - Math.pow(1 - k, 3); P = lerp(seek.from, seek.to, e); if (k >= 1) seek = null; }
    else if (playing && rows.length) { P += dt * speed / 0.85; if (P >= rows.length) P = 0; }
    if (rows.length && visible) { drawFrame(); Scene.composite(now, !REDUCED); }
    raf = requestAnimationFrame(frame);
  }
  const PLAY_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true" style="display:block;margin-left:2px"><path d="M7.2 4.6a1 1 0 0 1 1.5-.86l11 6.9a1 1 0 0 1 0 1.72l-11 6.9a1 1 0 0 1-1.5-.86z"/></svg>', PAUSE_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true" style="display:block"><rect x="6" y="4.5" width="4.2" height="15" rx="1.3"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.3"/></svg>';
  function play(on) {
    playing = on === undefined ? !playing : on;
    const b = $('play'); if (b) { b.classList.toggle('playing', playing); $('playIco').innerHTML = playing ? PAUSE_SVG : PLAY_SVG; }
  }
  function init() {
    $('play').addEventListener('click', () => play());
    document.querySelectorAll('[data-speed]').forEach(b => b.addEventListener('click', () => { speed = +b.dataset.speed; document.querySelectorAll('[data-speed]').forEach(x => x.classList.toggle('on', x === b)); }));
    const scrub = $('scrub');
    scrub.addEventListener('input', () => { seek = null; dragging = true; P = clamp(+scrub.value / 24 * rows.length, 0, rows.length - 0.001); drawFrame(); });
    scrub.addEventListener('change', () => { dragging = false; });
    const tlsvg = $('timeline');
    const toP = e => { const r = tlsvg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * tl.W; return clamp((x - tl.x0) / (tl.x1 - tl.x0) * rows.length, 0, rows.length - 0.001); };
    const fromEvt = e => { seek = null; P = toP(e); drawFrame(); };
    tlsvg.addEventListener('pointerdown', e => { dragging = true; tlsvg.setPointerCapture(e.pointerId); if (REDUCED) fromEvt(e); else seek = { from: P, to: toP(e), t0: performance.now() }; });
    tlsvg.addEventListener('pointermove', e => { if (dragging) fromEvt(e); });
    tlsvg.addEventListener('pointerup', () => { dragging = false; });
    if ('ResizeObserver' in window) { let ts = 0, tw = 0, th = 0; new ResizeObserver(() => { const w = tlsvg.clientWidth, h = tlsvg.clientHeight; if (w === tw && h === th) return; tw = w; th = h; cancelAnimationFrame(ts); ts = requestAnimationFrame(refit); }).observe(tlsvg); }
    if (REDUCED) playing = false;
    lastT = performance.now(); raf = requestAnimationFrame(frame);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; lastKey = ''; }).observe($('scene'));
  }
  function refit() { if (rows.length) { buildTimeline(); moveHead(); } }
  return { init, refit, setContext, setRows, play, setPosition, get playing() { return playing; }, get pos() { return P; }, get rows() { return rows; } };
})();
