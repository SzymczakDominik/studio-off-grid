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
  function setContext(c) { ctx = c; build(); }
  function setRows(day, dayRows, info) {
    rows = dayRows || []; dayInfo = info || {};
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
    v.wasted = Math.max(0, v.potential - v.direct - v.chargePV);
    return v;
  }

  /* ---------- Budowa sceny ---------- */
  function build() {
    const svg = $('scene'); if (!svg || !ctx) return;
    const stars = Array.from({ length: 46 }, (_, i) => { const x = (i * 211 + 37) % 1000, y = (i * 97 + 13) % 250, r = .8 + ((i * 7) % 5) / 4; return `<circle class="star" cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`; }).join('');
    const ic = (name, x, y, sz, col) => { const m = (ICON[name] || '').match(/<svg[^>]*>([\s\S]*)<\/svg>/); return m ? `<svg x="${x}" y="${y}" width="${sz}" height="${sz}" viewBox="0 0 256 256" fill="${col}" class="nico">${m[1]}</svg>` : ''; };
    const plate = (x, y, w, h, col) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="rgba(5,22,28,.74)" stroke="${col}" stroke-opacity=".45" stroke-width="1.5"/>`;
    const tiles = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) tiles.push(`<rect class="tile" x="${c * 39}" y="${r * 33}" width="36" height="29" rx="2.5"/>`);
    const windows = [[772, 322], [822, 322], [872, 322]].map(([x, y], i) => `<rect class="win" data-i="${i}" x="${x}" y="${y}" width="32" height="34" rx="3"/>`).join('');
    const off = ctx.mode === 'off';
    svg.innerHTML = `
<defs>
  <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop id="sk0" offset="0" stop-color="#1e88b8"/><stop id="sk1" offset=".55" stop-color="#5cc8e8"/><stop id="sk2" offset="1" stop-color="#bdf2f6"/></linearGradient>
  <linearGradient id="gndG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f3a43"/><stop offset="1" stop-color="#071b20"/></linearGradient>
  <linearGradient id="tileG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16425a"/><stop offset="1" stop-color="#0b2231"/></linearGradient>
  <linearGradient id="batG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#34b67a"/><stop offset="1" stop-color="#7ad07a"/></linearGradient>
  <linearGradient id="hillB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b5a66"/><stop offset="1" stop-color="#0a2a31"/></linearGradient>
  <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient>
  <linearGradient id="hubG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14414a"/><stop offset="1" stop-color="#0a2229"/></linearGradient>
  <radialGradient id="sunGrad"><stop offset="0" stop-color="#fff7c2"/><stop offset=".35" stop-color="#ffd76a"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <clipPath id="batClip"><rect x="452" y="414" width="96" height="48" rx="6"/></clipPath>
</defs>
<rect width="1000" height="580" fill="url(#skyG)"/>
<g id="stars">${stars}</g>
<g id="sunG" opacity="1"><circle id="sunHalo" r="110" fill="url(#sunGrad)"/><g id="rays" stroke="#ffe9a0" stroke-width="3" stroke-linecap="round" opacity=".7">${Array.from({ length: 12 }, (_, i) => `<line x1="0" y1="-40" x2="0" y2="-62" transform="rotate(${i * 30})"/>`).join('')}</g><circle id="sunCore" r="30" fill="#fff3b0"/></g>
<g id="moon" opacity="0"><circle r="26" fill="#e9f3f8"/><circle cx="12" cy="-6" r="22" id="moonCut" fill="#0a2433"/></g>
<g id="clouds"><g class="cloud" id="cl0"><ellipse cx="0" cy="0" rx="70" ry="22"/><ellipse cx="-34" cy="-14" rx="38" ry="22"/><ellipse cx="22" cy="-22" rx="42" ry="26"/></g><g class="cloud" id="cl1"><ellipse cx="0" cy="0" rx="90" ry="26"/><ellipse cx="-40" cy="-16" rx="46" ry="26"/><ellipse cx="30" cy="-26" rx="50" ry="30"/></g><g class="cloud" id="cl2"><ellipse cx="0" cy="0" rx="56" ry="18"/><ellipse cx="-24" cy="-12" rx="30" ry="18"/><ellipse cx="16" cy="-18" rx="34" ry="20"/></g></g>
<path d="M0 360 C 140 300 260 350 400 318 S 640 290 780 330 S 940 320 1000 340 V580 H0Z" fill="url(#hillB)" opacity=".9"/>
<path d="M0 400 C 120 360 220 392 340 372 S 560 340 680 372 S 900 350 1000 380 V580 H0Z" fill="url(#gndG)"/>
<g fill="#0a2a31" opacity=".9">${Array.from({ length: 22 }, (_, i) => { const x = 20 + i * 46 + (i % 3) * 9, y = 392 - ((i * 13) % 26) - (i % 2) * 14, h = 26 + (i * 7) % 18; return `<path d="M${x} ${y} l-9 ${h} h18z M${x} ${y - 12} l-7 ${h * .7} h14z"/>`; }).join('')}</g>
<path d="M0 440 C 160 420 300 450 460 430 S 780 410 1000 440 V580 H0Z" fill="#06171b" opacity=".92"/>
<g stroke="rgba(38,215,229,.09)" stroke-width="1" fill="none">${Array.from({ length: 9 }, (_, i) => `<path d="M0 ${452 + i * 15} H1000"/>`).join('')}${Array.from({ length: 21 }, (_, i) => `<path d="M${i * 50} 446 L${500 + (i - 10) * 150} 585"/>`).join('')}</g>

<!-- ścieżki przepływu -->
<g id="flows" fill="none">
  <path id="p-pv" class="flow-track" d="M300 228 C 360 228 380 285 435 285"/>
  <path id="p-house" class="flow-track" d="M565 300 C 640 300 665 345 745 345"/>
  <path id="p-chg" class="flow-track" d="M485 368 L485 412"/>
  <path id="p-dis" class="flow-track" d="M515 412 L515 368"/>
  <path id="p-grid" class="flow-track" d="M215 452 C 330 452 345 335 435 335"/>
  <path id="p-waste" class="flow-track" d="M215 160 C 215 128 250 100 300 78" stroke-dasharray="4 8"/>
  <path id="d-pv" class="flow-dots" d="M300 228 C 360 228 380 285 435 285" stroke="${COL.pv}"/>
  <path id="d-house" class="flow-dots" d="M565 300 C 640 300 665 345 745 345" stroke="${COL.house}"/>
  <path id="d-chg" class="flow-dots" d="M485 368 L485 412" stroke="${COL.pv}"/>
  <path id="d-dis" class="flow-dots" d="M515 412 L515 368" stroke="${COL.bat}"/>
  <path id="d-grid" class="flow-dots" d="M215 452 C 330 452 345 335 435 335" stroke="${COL.grid}"/>
  <path id="d-waste" class="flow-dots" d="M215 160 C 215 128 250 100 300 78" stroke="${COL.warn}"/>
</g>
<g id="flabels"></g>

<!-- panele -->
<g id="pvNode" class="s-node">
  <path d="M96 276 l-6 22 M180 276 l0 22 M262 276 l6 22" stroke="#5d7f86" stroke-width="5" stroke-linecap="round"/>
  <g transform="translate(70 168) skewX(-14)"><rect x="-6" y="-6" width="246" height="112" rx="6" fill="#0a1f27" stroke="#8fb4bb" stroke-width="2"/><g id="pvTiles">${tiles.join('')}</g><rect x="-6" y="-6" width="246" height="112" rx="6" fill="url(#glass)" pointer-events="none"/></g>
  ${plate(70, 304, 232, 100, '#26d7e5')}
  ${ic('panel', 82, 311, 26, '#26d7e5')}
  <text x="116" y="330" font-size="19" font-weight="800" fill="#d9eef0" letter-spacing="2">PANELE</text>
  <text id="pvVal" x="186" y="372" text-anchor="middle" font-size="38" font-weight="850" fill="#fff">0</text>
  <text id="pvSub" x="186" y="394" text-anchor="middle" font-size="15" fill="#d9eef0"></text>
</g>

<!-- falownik -->
<g id="hubNode" class="s-node">
  <rect id="hubBox" x="435" y="244" width="130" height="124" rx="18" fill="url(#hubG)" stroke="#26d7e5" stroke-width="2.5"/>
  <path d="M452 330 h96 M452 336 h96 M452 342 h96" stroke="rgba(38,215,229,.18)" stroke-width="1.5"/>
  <circle id="hubRing" cx="500" cy="300" r="34" fill="none" stroke="#26d7e5" stroke-width="3" opacity=".5"/>
  <path d="M478 300c7-16 15-16 22 0s15 16 22 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
  <text x="500" y="262" text-anchor="middle" font-size="16" font-weight="800" fill="#d9eef0" letter-spacing="2">FALOWNIK</text>
  <text id="hubVal" x="500" y="352" text-anchor="middle" font-size="17" font-weight="700" fill="#d3ecef"></text>
</g>

<!-- magazyn -->
<g id="batNode" class="s-node">
  ${plate(424, 398, 152, 130, '#7ad07a')}
  <rect x="448" y="410" width="104" height="56" rx="8" fill="#0d2a31" stroke="#7ad07a" stroke-width="2.5"/>
  <rect x="552" y="428" width="9" height="20" rx="2" fill="#7ad07a"/>
  <g clip-path="url(#batClip)"><rect id="batFill" x="452" y="414" width="0" height="48" fill="url(#batG)"/></g>
  <path d="M476 414 v48 M500 414 v48 M524 414 v48" stroke="rgba(5,25,29,.55)" stroke-width="2"/>
  <text id="batPct" x="500" y="447" text-anchor="middle" font-size="26" font-weight="850" fill="#fff" stroke="#05191d" stroke-width=".6">0%</text>
  <text x="500" y="494" text-anchor="middle" font-size="18" font-weight="800" fill="#d9eef0" letter-spacing="2">MAGAZYN</text>
  <text id="batSub" x="500" y="518" text-anchor="middle" font-size="16" fill="#e3f3f5"></text>
</g>

<!-- dom -->
<g id="houseNode" class="s-node">
  ${plate(736, 412, 188, 78, '#26d7e5')}
  <path d="M730 296 L830 222 L930 296Z" fill="#183c46" stroke="#26d7e5" stroke-width="2" stroke-linejoin="round"/>
  <rect x="745" y="294" width="170" height="112" fill="#10292e" stroke="#26d7e5" stroke-width="2"/>
  <rect x="876" y="236" width="18" height="40" fill="#183c46"/>
  <g id="smoke" opacity="0"><circle cx="885" cy="224" r="6" fill="#bfe0e4"/><circle cx="892" cy="206" r="8" fill="#bfe0e4" opacity=".7"/></g>
  ${windows}
  <rect id="door" x="778" y="366" width="26" height="40" rx="3" fill="#183c46"/>
  <text x="830" y="434" text-anchor="middle" font-size="18" font-weight="800" fill="#d9eef0" letter-spacing="2">DOM</text>
  <text id="houseVal" x="830" y="474" text-anchor="middle" font-size="38" font-weight="850" fill="#fff">0</text>
  <g id="devChips"></g>
  <g id="blackout" opacity="0"><rect x="738" y="220" width="190" height="190" fill="#05131a" opacity=".55"/><text x="830" y="322" text-anchor="middle" font-size="22" font-weight="900" fill="#ff7b6b">BRAK PRĄDU</text></g>
</g>

<!-- sieć -->
<g id="gridNode" class="s-node">
  ${plate(66, 506, 168, 66, '#f0a63b')}
  <g transform="translate(150 500) scale(1 .76) translate(-150 -500)" stroke="#9fb3b6" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M150 392 L130 500 M150 392 L170 500 M138 450 H162 M142 425 H158 M110 410 H190 M120 430 H180"/></g>
  <path d="M0 418 Q60 428 110 410 M190 410 Q240 395 300 402" fill="none" stroke="#9fb3b6" stroke-width="1.6" opacity=".7"/>
  <text x="150" y="528" text-anchor="middle" font-size="19" font-weight="800" fill="#d9eef0" letter-spacing="2" id="gridLbl">SIEĆ</text>
  <text id="gridVal" x="150" y="562" text-anchor="middle" font-size="26" font-weight="850" fill="#fff">0</text>
  <text id="gridZone" x="262" y="497" text-anchor="start" font-size="15" fill="#f4cd8a"></text>
  <g id="gridOff" opacity="0"><line x1="104" y1="388" x2="196" y2="508" stroke="#e0584a" stroke-width="5" stroke-linecap="round"/></g>
</g>

<!-- HUD -->
<g id="hud">
  <text id="clock" x="28" y="64" font-size="56" font-weight="850" fill="#fff" style="paint-order:stroke" stroke="rgba(5,20,28,.45)" stroke-width="5">00:00</text>
  <text id="dateTxt" x="30" y="92" font-size="19" fill="#eaf8fa" style="paint-order:stroke" stroke="rgba(5,20,28,.45)" stroke-width="4"></text>
  <g id="zoneChip" transform="translate(30 106)"><rect id="zoneBg" width="160" height="28" rx="14" fill="rgba(5,20,28,.55)"/><circle id="zoneDot" cx="16" cy="14" r="6" fill="#26d7e5"/><text id="zoneTxt" x="30" y="19" font-size="14" font-weight="700" fill="#fff"></text></g>
  <text id="cloudTxt" x="972" y="52" text-anchor="end" font-size="18" fill="#eaf8fa" style="paint-order:stroke" stroke="rgba(5,20,28,.45)" stroke-width="4"></text>
  <text id="sunTxt" x="972" y="78" text-anchor="end" font-size="15" fill="#d3ecef" style="paint-order:stroke" stroke="rgba(5,20,28,.45)" stroke-width="4"></text>
</g>`;
    svg.querySelectorAll('.cloud').forEach(g => g.setAttribute('fill', '#ffffff'));
    refs = {};
    ['sk0', 'sk1', 'sk2', 'stars', 'sunG', 'sunHalo', 'rays', 'sunCore', 'moon', 'moonCut', 'cl0', 'cl1', 'cl2', 'pvTiles', 'pvVal', 'pvSub', 'hubVal', 'hubRing', 'hubBox', 'batFill', 'batPct', 'batSub', 'houseVal', 'devChips', 'blackout', 'smoke', 'gridVal', 'gridZone', 'gridOff', 'gridLbl', 'clock', 'dateTxt', 'zoneTxt', 'zoneDot', 'zoneBg', 'cloudTxt', 'sunTxt', 'flabels', 'houseNode', 'gridNode', 'batNode']
      .forEach(id => refs[id] = svg.querySelector('#' + id));
    refs.wins = [...svg.querySelectorAll('.win')]; refs.tiles = [...svg.querySelectorAll('.tile')];
    paths = {}; ['pv', 'house', 'chg', 'dis', 'grid', 'waste'].forEach(k => { const d = svg.querySelector('#d-' + k), t = svg.querySelector('#p-' + k); paths[k] = { dots: d, track: t, len: d.getTotalLength(), mid: d.getPointAtLength(d.getTotalLength() / 2), off: 0, lab: null }; });
    const lab = (k, dx = 0, dy = -14) => { const m = paths[k].mid; return `<g class="fl" id="fl-${k}" transform="translate(${m.x + dx} ${m.y + dy})" opacity="0"><rect x="-38" y="-17" width="76" height="26" rx="13" fill="rgba(5,20,28,.8)" stroke="rgba(255,255,255,.2)"/><text text-anchor="middle" y="2" font-size="16" font-weight="800" fill="#fff"></text></g>`; };
    refs.flabels.innerHTML = lab('pv', 0, -22) + lab('house', 8, -20) + lab('chg', -46, 4) + lab('dis', 46, 4) + lab('grid', -8, 34) + lab('waste', 52, 6);
    svg.querySelectorAll('.fl').forEach(g => { refs['fl-' + g.id.slice(3)] = g; });
    built = true;
    if (rows.length) drawFrame();
  }

  /* ---------- Rysowanie klatki ---------- */
  function skyFor(alt) {
    const night = ['#04101c', '#0a2433', '#123c4a'], twi = ['#1b3b5c', '#d9805a', '#ffd9a0'], day = ['#1e88b8', '#5cc8e8', '#bdf2f6'];
    let a;
    if (alt <= -0.2) a = night; else if (alt < 0.12) { const t = (alt + 0.2) / .32; a = night.map((c, i) => mixHex(c, twi[i], t)); } else if (alt < 0.4) { const t = (alt - .12) / .28; a = twi.map((c, i) => mixHex(c, day[i], t)); } else a = day;
    return a;
  }

  function drawFrame() {
    if (!built || !rows.length) return;
    const v = valuesAt(P); state.v = v;
    const c = ctx, off = c.mode === 'off', kwp = c.kwp || 1;
    /* słońce / księżyc / niebo */
    const sr = dayInfo.sunrise ?? 6, ss = dayInfo.sunset ?? 18, h = v.hour;
    const day = h >= sr && h <= ss, df = clamp((h - sr) / Math.max(1, ss - sr), 0, 1);
    const alt = day ? Math.sin(Math.PI * df) : -Math.min(1, 0.2 + Math.min(Math.abs(h - sr), Math.abs(h - ss)) / 3);
    const sky = skyFor(alt); refs.sk0.setAttribute('stop-color', sky[0]); refs.sk1.setAttribute('stop-color', sky[1]); refs.sk2.setAttribute('stop-color', sky[2]);
    refs.stars.setAttribute('opacity', clamp(-alt * 2.2, 0, 1).toFixed(2));
    const cloudAmt = dayInfo.cloud ?? .2;
    const sunX = 80 + 840 * df, sunY = 300 - 230 * Math.sin(Math.PI * df);
    const sunVis = day ? 1 : 0;
    refs.sunG.setAttribute('opacity', (sunVis * (1 - cloudAmt * .55)).toFixed(2));
    refs.sunG.setAttribute('transform', `translate(${sunX.toFixed(1)} ${sunY.toFixed(1)})`);
    refs.rays.setAttribute('transform', `rotate(${(performance.now() / 60) % 360})`);
    refs.sunHalo.setAttribute('r', (90 + 40 * clamp(v.pv / kwp, 0, 1)).toFixed(1));
    const nightLen = 24 - (ss - sr), nf = h > ss ? (h - ss) / nightLen : (h + (24 - ss)) / nightLen;
    const mx = 90 + 820 * clamp(nf, 0, 1), my = 280 - 200 * Math.sin(Math.PI * clamp(nf, 0, 1));
    refs.moon.setAttribute('opacity', day ? 0 : .95); refs.moon.setAttribute('transform', `translate(${mx.toFixed(1)} ${my.toFixed(1)})`);
    refs.moonCut.setAttribute('fill', sky[0]);
    const tt = performance.now() / 1000;
    [['cl0', 140, 120, 16], ['cl1', 560, 80, 11], ['cl2', 820, 150, 20]].forEach(([id, x0, y0, sp], i) => {
      const x = ((x0 + tt * sp) % 1200) - 100;
      refs[id].setAttribute('transform', `translate(${x.toFixed(1)} ${y0})`);
      refs[id].setAttribute('opacity', clamp(cloudAmt * (i === 2 ? .7 : 1) * (day ? 1 : .35) + (i === 1 ? .05 : 0), 0, .92).toFixed(2));
      refs[id].setAttribute('fill', day ? '#ffffff' : '#9db5c2');
    });
    /* HUD */
    const mins = Math.floor(v.fr * 60), clk = String(v.row.h).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
    refs.clock.textContent = clk;
    const dt = new Date(v.row.d + 'T12:00:00Z'); refs.dateTxt.textContent = `${DAYNAMES[dt.getUTCDay()]}, ${dt.getUTCDate()} ${MONTHS_G[dt.getUTCMonth()]}`;
    const price = c.prices[v.zone] ?? c.prices.flat;
    const zn = { cheap: 'tania strefa', peak: 'szczyt', mid: 'strefa pośrednia', flat: 'taryfa całodobowa' }[v.zone] || '';
    refs.zoneTxt.textContent = `${zn} · ${price.toFixed(2).replace('.', ',')} zł/kWh`;
    refs.zoneDot.setAttribute('fill', v.zone === 'cheap' ? '#26d7e5' : v.zone === 'peak' ? '#f0a63b' : '#9fb3b6');
    refs.zoneBg.setAttribute('width', 44 + refs.zoneTxt.textContent.length * 7.4);
    refs.cloudTxt.textContent = !day ? '☾ noc' : cloudAmt > .6 ? '☁ pochmurno' : cloudAmt > .3 ? '⛅ częściowe zachmurzenie' : '☀ słonecznie';
    refs.sunTxt.textContent = `wschód ${fmtH(sr)} · zachód ${fmtH(ss)}`;

    /* przepływy */
    const flows = { pv: v.pv, house: v.toHouse, chg: v.chargePV + v.chargeGrid, dis: v.discharge, grid: off ? 0 : v.grid, waste: v.wasted };
    const chgCol = v.chargeGrid > v.chargePV ? COL.grid : COL.pv;
    paths.chg.dots.setAttribute('stroke', chgCol);
    Object.entries(flows).forEach(([k, f]) => setFlow(k, f));
    updateLabel('pv', v.pv, ''); updateLabel('house', v.toHouse, ''); updateLabel('chg', flows.chg, ''); updateLabel('dis', v.discharge, ''); updateLabel('grid', flows.grid, ''); updateLabel('waste', v.wasted, '−');

    /* panele */
    const k = clamp(v.pv / Math.max(0.3, kwp * .9), 0, 1);
    refs.tiles.forEach((t, i) => { const sh = 0.5 + 0.5 * Math.sin(tt * 2 + i * .7); t.setAttribute('fill', k < .02 ? 'url(#tileG)' : mixHex('#16425a', '#26d7e5', clamp(k * (0.8 + 0.2 * sh), 0, 1))); t.setAttribute('stroke', '#7ff0f8'); t.setAttribute('stroke-opacity', (0.15 + k * .7).toFixed(2)); });
    refs.pvTiles.setAttribute('filter', k > .15 ? 'url(#glow)' : '');
    refs.pvVal.textContent = kw(v.pv) + ' kW'; refs.pvSub.textContent = `z ${kw(kwp)} kWp (${Math.round(k * 100 / 0.9 > 100 ? 100 : k * 100 / 0.9)}%)`;
    /* falownik */
    const acOut = v.direct + v.discharge, lim = c.inverter || 1;
    refs.hubVal.textContent = `${kw(acOut)} / ${kw(lim)} kW`;
    refs.hubRing.setAttribute('r', (32 + 4 * Math.sin(tt * 3)).toFixed(1)); refs.hubRing.setAttribute('opacity', (0.25 + 0.6 * clamp(acOut / lim, 0, 1)).toFixed(2));
    refs.hubBox.setAttribute('stroke', acOut / lim > 1.001 ? COL.warn : '#26d7e5');
    /* magazyn */
    const hasBat = c.capacity > 0;
    refs.batNode.setAttribute('opacity', hasBat ? 1 : .28);
    const pct = hasBat ? clamp(v.soc, 0, 100) : 0;
    refs.batFill.setAttribute('width', (96 * pct / 100).toFixed(1));
    refs.batFill.setAttribute('fill', pct < 15 ? COL.warn : pct < 40 ? COL.grid : 'url(#batG)');
    refs.batPct.textContent = hasBat ? Math.round(pct) + '%' : '—';
    const chg = flows.chg, dis = v.discharge;
    refs.batSub.textContent = !hasBat ? 'brak magazynu' : chg > .05 ? `ładuje się +${kw(chg)} kW` : dis > .05 ? `oddaje −${kw(dis)} kW` : 'czuwa';
    /* dom */
    const ref = Math.max(1.4, (c.peakLoad || 2) * .85), lit = clamp(v.house / ref, .08, 1), dark = v.unmet > .02 && v.toHouse < v.house * .5;
    refs.wins.forEach((w, i) => { const on = lit > i * .22 + .05; w.setAttribute('fill', dark ? '#0b1a20' : on ? mixHex('#2a4a52', '#ffd76a', clamp(lit * 1.1, 0, 1)) : '#13333a'); w.setAttribute('filter', on && !dark ? 'url(#glow)' : ''); });
    refs.houseVal.textContent = kw(v.house) + ' kW';
    refs.blackout.setAttribute('opacity', dark ? (0.7 + 0.3 * Math.sin(tt * 6)).toFixed(2) : 0);
    refs.smoke.setAttribute('opacity', 0);
    drawDevices(v);
    /* sieć */
    refs.gridNode.setAttribute('opacity', off ? .4 : 1);
    refs.gridOff.setAttribute('opacity', off ? 1 : 0);
    refs.gridLbl.textContent = off ? 'SIEĆ · ODŁĄCZONA' : 'SIEĆ';
    refs.gridVal.textContent = off ? '—' : kw(v.grid) + ' kW';
    refs.gridZone.textContent = !off && v.grid > .05 ? `płacisz ${(v.grid * price).toFixed(2).replace('.', ',')} zł/h` : '';
    /* narracja i oś */
    narrate(v);
    moveHead(v);
  }
  function fmtH(x) { const hh = Math.floor(x), mm = Math.round((x - hh) * 60); return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); }

  function setFlow(k, f) {
    const p = paths[k], act = f > 0.02;
    p.track.style.stroke = act ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.08)';
    if (!act) { p.dots.style.opacity = 0; return; }
    const w = 3 + Math.min(5, Math.sqrt(f) * 1.8), gap = clamp(46 / (0.6 + Math.sqrt(f) * 1.2), 11, 56);
    p.gap = gap; p.dots.style.opacity = 1; p.dots.setAttribute('stroke-width', w.toFixed(1)); p.dots.setAttribute('stroke-dasharray', `0.1 ${gap.toFixed(1)}`);
    p.dots.setAttribute('filter', 'url(#glow)');
  }
  function updateLabel(k, f, sign) {
    const g = refs['fl-' + k]; if (!g) return;
    const on = f > 0.02; g.setAttribute('opacity', on ? 1 : 0); if (on) g.querySelector('text').textContent = sign + kw(f) + ' kW';
  }
  function animateDots(dt) {
    for (const k in paths) { const p = paths[k]; if (!p.gap) continue; p.off = (p.off + dt * 90) % p.gap; p.dots.setAttribute('stroke-dashoffset', (-p.off).toFixed(2)); }
  }

  function drawDevices(v) {
    const g = refs.devChips; if (!ctx || !ctx.devices) return;
    const l = { h: v.row.h, d: v.row.d };
    const act = ctx.devices.map(d => ({ n: d.name.replace(/\s*\(.*?\)/, ''), w: deviceLoad(d, l) * (ctx.loadScale || 1) * 1000 })).filter(x => x.w > 20).sort((a, b) => b.w - a.w).slice(0, 4);
    let y = 500, out = '';
    for (const a of act) { const t = `${a.n.length > 22 ? a.n.slice(0, 21) + '…' : a.n} · ${a.w >= 1000 ? kw(a.w / 1000) + ' kW' : Math.round(a.w) + ' W'}`; out += `<text x="830" y="${y}" text-anchor="middle" font-size="14" fill="#cfe8eb">${t}</text>`; y += 19; }
    if (g.dataset.k !== out) { g.innerHTML = out; g.dataset.k = out; }
  }

  function narrate(v) {
    const el = $('narr'); if (!el || !ctx) return;
    const h = String(v.row.h).padStart(2, '0') + ':00', off = ctx.mode === 'off', fmt = x => `<b>${kw(x)} kW</b>`;
    let t = '';
    if (v.unmet > .02) t = `⚠ <b>${h}</b> — brakuje prądu: dom potrzebuje ${fmt(v.demand)}, a instalacja daje tylko ${fmt(v.demand - v.unmet)}. ${ctx.capacity > 0 ? 'Magazyn jest pusty.' : 'Bez magazynu dom działa tylko, gdy świeci słońce.'}`;
    else if (v.pv > .05) {
      t = `☀ <b>${h}</b> — panele produkują ${fmt(v.pv)}, dom zużywa ${fmt(v.house)}.`;
      if (v.chargePV > .05) t += ` Nadwyżka ${fmt(v.chargePV)} ładuje magazyn (${Math.round(v.soc)}%).`;
      if (v.wasted > .05) t += ` ${off ? 'Magazyn pełny —' : 'Nie można oddać do sieci —'} <b style="color:#ff9d8f">${kw(v.wasted)} kW się marnuje</b>.`;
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
    let out = `<text x="${tl.x0}" y="11" font-size="11.5" font-weight="700" fill="#cfe6e9">moc [kW]</text>` + (hasBat ? `<text x="${tl.W - 2}" y="11" text-anchor="end" font-size="11.5" font-weight="700" fill="#9be19b">magazyn</text>` : '');
    rows.forEach((r, i) => { if (r.z === 'cheap') out += `<rect x="${X(i)}" y="${tl.y0}" width="${X(i + 1) - X(i)}" height="${tl.y1 - tl.y0}" fill="rgba(38,215,229,.13)"/>`; });
    for (let i = 0; i <= 4; i++) { const v = max * i / 4, y = Y(v); out += `<line x1="${tl.x0}" x2="${tl.x1}" y1="${y}" y2="${y}" stroke="rgba(255,255,255,.1)"/><text x="${tl.x0 - 6}" y="${y + 4}" text-anchor="end" font-size="12" fill="#cfe6e9">${nf(v)}</text>`; }
    if (hasBat) for (const pct of [0, 50, 100]) { const y = tl.y1 - (tl.y1 - tl.y0) * pct / 100; out += `<text x="${tl.x1 + 6}" y="${y + 4}" font-size="12" fill="#9be19b">${pct}%</text>`; }
    for (let i = 0; i <= n; i += 3) out += `<line x1="${X(i)}" x2="${X(i)}" y1="${tl.y0}" y2="${tl.y1 + 4}" stroke="rgba(255,255,255,.07)"/>`;
    const pts = k => rows.map((r, i) => `${cx(i).toFixed(1)},${Y(r[k]).toFixed(1)}`);
    out += `<polygon points="${cx(0)},${tl.y1} ${pts('pv').join(' ')} ${cx(n - 1)},${tl.y1}" fill="rgba(38,215,229,.3)"/><polyline points="${pts('pv').join(' ')}" fill="none" stroke="#26d7e5" stroke-width="2.6" stroke-linejoin="round"/>`;
    out += `<polyline points="${pts('grid').join(' ')}" fill="none" stroke="#f0a63b" stroke-width="2.2" stroke-linejoin="round"/>`;
    out += `<polyline points="${pts('house').join(' ')}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/>`;
    if (hasBat) out += `<polyline points="${rows.map((r, i) => `${cx(i).toFixed(1)},${(tl.y1 - (tl.y1 - tl.y0) * clamp(r.socPct, 0, 100) / 100).toFixed(1)}`).join(' ')}" fill="none" stroke="#7ad07a" stroke-width="2.2" stroke-dasharray="6 4"/>`;
    rows.forEach((r, i) => { if (r.unmet > .02) out += `<rect x="${X(i)}" y="${tl.y0}" width="${X(i + 1) - X(i)}" height="${tl.y1 - tl.y0}" fill="rgba(224,88,74,.3)"/>`; });
    for (let i = 0; i < n; i += 3) out += `<text x="${X(i)}" y="${tl.y1 + 20}" text-anchor="middle" font-size="12" fill="#cfe6e9">${String(rows[i].h).padStart(2, '0')}:00</text>`;
    out += `<g id="head"><line id="headL" x1="0" x2="0" y1="${tl.y0 - 4}" y2="${tl.y1 + 4}" stroke="#fff" stroke-width="2"/><circle id="headC" cx="0" cy="${tl.y0 - 4}" r="6" fill="#26d7e5" stroke="#fff" stroke-width="2"/></g>`;
    svg.innerHTML = out; refs.headL = svg.querySelector('#headL'); refs.headC = svg.querySelector('#headC');
  }
  function moveHead(v) {
    if (!refs.headL) return; const x = tl.x0 + (tl.x1 - tl.x0) * P / tl.n; refs.headL.setAttribute('x1', x); refs.headL.setAttribute('x2', x); refs.headC.setAttribute('cx', x);
    const s = $('scrub'); if (s && !dragging) s.value = (P / tl.n * 24).toFixed(2);
    const r = rows[Math.min(rows.length - 1, Math.floor(P))], el = $('tlRead');
    if (r && el) { const k = x2 => (Math.round(x2 * 10) / 10).toLocaleString('pl-PL'); const t = `<b>${String(r.h).padStart(2, '0')}:00</b><span style="color:#26d7e5">panele ${k(r.pv)} kW</span><span>dom ${k(r.house)} kW</span><span style="color:#f0a63b">sieć ${k(r.grid)} kW</span>${ctx && ctx.capacity > 0 ? `<span style="color:#9be19b">magazyn ${Math.round(r.socPct)}%</span>` : ''}`; if (el.dataset.t !== t) { el.innerHTML = t; el.dataset.t = t; } }
  }

  function updateStats() {
    const el = $('dayStats'); if (!el || !rows.length) return;
    const sum = k => rows.reduce((a, r) => a + r[k], 0), f = x => (Math.round(x * 10) / 10).toLocaleString('pl-PL');
    const pvT = sum('pv'), hT = sum('house'), gT = sum('grid'), unmet = sum('unmet'), spill = sum('spill');
    const socMin = Math.min(...rows.map(r => r.socPct)), socMax = Math.max(...rows.map(r => r.socPct));
    const selfPct = hT > 0 ? clamp(1 - (gT - sum('chargeGrid') + unmet) / (hT + 0.0001), 0, 1) : 0;
    const items = [['Produkcja dnia', f(pvT) + ' kWh'], ['Zużycie domu', f(hT) + ' kWh'], ['Z sieci', ctx && ctx.mode === 'off' ? '— (off-grid)' : f(gT) + ' kWh'], ['Własna energia', Math.round(selfPct * 100) + '%']];
    if (ctx && ctx.capacity > 0) items.push(['Magazyn (zakres)', Math.round(socMin) + '–' + Math.round(socMax) + '%']);
    if (spill > .05) items.push(['Zmarnowane', f(spill) + ' kWh']);
    if (unmet > .02) items.push(['Brak prądu', f(unmet) + ' kWh']);
    const dir = sum('direct'), dis = sum('discharge'), gH = Math.max(0, gT - sum('chargeGrid')), srcT = dir + dis + gH + unmet;
    const chg = sum('chargePV'), pvTot = dir + chg + spill;
    const seg = (items2, tot) => tot > 0.01 ? items2.map(([n, v, col]) => v > 0.005 ? `<span style="flex:${v};background:${col}" title="${n}: ${f(v)} kWh"><i>${v / tot > .13 ? n + ' ' + Math.round(v / tot * 100) + '%' : ''}</i></span>` : '').join('') : '';
    const bars = `<div><div><small>Skąd energia dla domu</small><div class="dbar">${seg([['Panele', dir, '#26d7e5'], ['Magazyn', dis, '#7ad07a'], ['Sieć', gH, '#f0a63b'], ['Brak', unmet, '#e0584a']], srcT)}</div></div>
      <div><small>Dokąd trafia produkcja paneli</small><div class="dbar">${seg([['Dom', dir, '#26d7e5'], ['Magazyn', chg, '#7ad07a'], ['Zmarnowane', spill, '#e0584a']], pvTot) || '<span style="flex:1;background:rgba(255,255,255,.1)"><i>brak produkcji</i></span>'}</div></div></div>`;
    const bal = $('dayBal'); if (bal) bal.innerHTML = bars.replace(/^<div>/, '').replace(/<\/div>$/, '');
    el.innerHTML = items.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('');
  }

  /* ---------- Pętla animacji ---------- */
  function frame(now) {
    const dt = Math.min(.1, (now - lastT) / 1000); lastT = now;
    if (seek) { const k = clamp((now - seek.t0) / 430, 0, 1), e = 1 - Math.pow(1 - k, 3); P = lerp(seek.from, seek.to, e); if (k >= 1) seek = null; }
    else if (playing && rows.length) { P += dt * speed / 0.85; if (P >= rows.length) P = 0; }
    animateDots(dt);
    if (rows.length && visible) drawFrame();
    raf = requestAnimationFrame(frame);
  }
  function play(on) {
    playing = on === undefined ? !playing : on;
    const b = $('play'); if (b) { b.classList.toggle('playing', playing); $('playIco').textContent = playing ? '❚❚' : '▶'; }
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
    if (REDUCED) playing = false;
    lastT = performance.now(); raf = requestAnimationFrame(frame);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe($('scene'));
  }
  function refit() { if (rows.length) { buildTimeline(); moveHead(); } }
  return { init, refit, setContext, setRows, play, setPosition, get playing() { return playing; }, get rows() { return rows; } };
})();
