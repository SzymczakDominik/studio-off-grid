/* Kroki 3–4: wynik, wykresy, porady, mapa opłacalności; spięcie symulatora z wynikami. */
'use strict';

function renderAll() {
  syncStep1(); renderStep2(); renderRail(); renderHero(); renderResults(); renderStep4(); updateSim(); syncFields(); mapKeyCheck();
}

/* ---------- Hero ---------- */
function renderHero() {
  const { m, comp, fin, r } = last, off = c.mode === 'off';
  const st = comp.status, label = { good: 'Zestaw zgodny', warn: 'Zgodny, z uwagami', bad: 'Wykryto niezgodności' }[st];
  const zg = { good: '✔', warn: '!', bad: '✖' }[st];
  const el = $('heroChips');
  if (!el.dataset.built) {
    el.dataset.built = 1;
    el.innerHTML = `<div class="chip-stat" id="hc1"><span class="ring"></span><div><b id="hc1v">0</b><small>oszczędności rocznie</small></div></div><div class="chip-stat" id="hc2"><span class="ring"></span><div><b id="hc2v">0%</b><small>własnej energii w domu</small></div></div><div class="chip-stat" id="hc3"><span class="ring"></span><div><b id="hc3v"></b><small id="hc3s"></small></div></div>`;
  }
  $('hc1').querySelector('.ring').innerHTML = ringSVG(m.savingPct, '#26d7e5');
  $('hc2').querySelector('.ring').innerHTML = ringSVG(m.selfSuff, '#7ad07a');
  $('hc3').querySelector('.ring').innerHTML = ringSVG(st === 'good' ? 1 : st === 'warn' ? .66 : .3, st === 'good' ? '#34b67a' : st === 'warn' ? '#f0a63b' : '#e0584a');
  $('hc3').className = 'chip-stat ' + (st === 'good' ? '' : st);
  countTo($('hc1v'), fin.valid ? m.saving : 0, v => f(v) + ' zł');
  countTo($('hc2v'), m.selfSuff * 100, v => f(v) + '%');
  $('hc3v').textContent = zg + ' ' + label; $('hc3s').textContent = `${comp.counts.err} błędów · ${comp.counts.warn} uwag · ${comp.counts.ok} poprawnych kontroli`;
}

/* ---------- Krok 3 ---------- */
function renderResults() {
  const { r, base, pvOnly, fin, s, comp, m, vd, e } = last, off = c.mode === 'off';
  const pb = fin.valid ? fin.payback : null, ct = cities.find(x => x.id === c.city);
  const rbar = (v, mx, col) => `<span class="rb"><span style="width:${mx > 0 ? Math.max(2, v / mx * 100) : 0}%;background:${col}"></span></span>`;
  $('printSummary').innerHTML = `
    <div class="rp-head"><div class="rp-brand"><span class="wordmark">STUDIO <b>OFF-GRID</b></span><small>raport doboru instalacji</small></div><div class="rp-date">${new Date().toLocaleDateString('pl-PL')}<br>${esc(ct ? ct.name : '')}</div></div>
    <div class="rp-verdict ${vd.tone}"><div class="rp-score">${vd.score}<small>/100</small></div><div><h2>${esc(vd.head)}</h2><p>${esc(vd.text)}</p></div></div>
    <div class="rp-kpis">
      <div><small>Oszczędność rocznie</small><b>${fin.valid ? money(m.saving) : '—'}</b></div>
      <div><small>Zwrot inwestycji</small><b>${pb !== null ? dec(pb) + ' lat' : off ? 'n/d' : 'brak'}</b></div>
      <div><small>Własna energia w domu</small><b>${Math.round(m.selfSuff * 100)}%</b></div>
      <div><small>Nakład</small><b>${money(fin.invest)}</b></div>
    </div>
    <div class="rp-cols">
      <div><h3>Zestaw</h3><table>
        <tr><td>Panele</td><td>${c.panels} × ${e.watts} Wp = ${dec(m.kwp)} kWp</td></tr>
        <tr><td>Falownik</td><td>${esc(getInv(c).name)}</td></tr>
        <tr><td>Magazyn</td><td>${e.capacity > 0 ? dec(e.capacity) + ' kWh' : 'brak'}</td></tr>
        <tr><td>Tryb</td><td>${off ? 'pełny off-grid' : 'hybryda z siecią'}</td></tr>
        <tr><td>Taryfa</td><td>${esc(c.tariff)}</td></tr>
        <tr><td>Zgodność techniczna</td><td>${comp.counts.err ? comp.counts.err + ' błędów' : comp.counts.warn ? 'OK, ' + comp.counts.warn + ' uwag' : 'wszystko OK'}</td></tr></table></div>
      <div><h3>Rachunek za prąd rocznie</h3>
        <div class="rp-bar"><span>Bez instalacji</span>${rbar(r.base, r.base, '#9fb3b6')}<b>${money(r.base)}</b></div>
        <div class="rp-bar"><span>Z instalacją</span>${rbar(r.cost, r.base, '#26d7e5')}<b>${money(r.cost)}</b></div>
        <h3 style="margin-top:12px">Energia z paneli</h3>
        <div class="rp-bar"><span>Zużyta od razu</span>${rbar(m.share.direct, 1, '#26d7e5')}<b>${Math.round(m.share.direct * 100)}%</b></div>
        <div class="rp-bar"><span>Przez magazyn</span>${rbar(m.share.stored, 1, '#7ad07a')}<b>${Math.round(m.share.stored * 100)}%</b></div>
        <div class="rp-bar"><span>Niewykorzystana</span>${rbar(m.share.spill, 1, '#e0584a')}<b>${Math.round(m.share.spill * 100)}%</b></div></div>
    </div>
    ${shoppingList(e, m, fin)}
    <p class="rp-foot">Założenia: ${c.year}, ${esc(sourceName())}, zużycie domu ${f(r.house)} kWh/rok, horyzont ${e.horizon} lat. Wynik orientacyjny — parametry sprzętu to typowe klasy, nie oferta ani projekt elektryczny.</p>`;

  const alerts = [];
  if (source === 'demo') alerts.push('<div class="alert"><b>Dane demonstracyjne.</b> Wynik opiera się na syntetycznej pogodzie, więc jest tylko ilustracją. W kroku 1 wybierz miasto i wczytaj prawdziwe dane.</div>');
  if (comp.counts.err) alerts.push(`<div class="alert bad"><b>Zestaw ma ${comp.counts.err} błęd${comp.counts.err === 1 ? '' : 'y'} zgodności.</b> Poniższe liczby są orientacyjne — popraw je w kroku 2.${last.e.capacity === 0 && getBat(c).kind !== 'none' && c.batCount > 0 ? ' Magazyn nie współpracuje z falownikiem, więc w obliczeniach został pominięty.' : ''}</div>`);
  if (off && r.unmet > 1e-6) alerts.push(`<div class="alert bad"><b>Instalacja nie zapewnia pełnej autonomii.</b> Brakuje ${f(r.unmet)} kWh (${f(r.defHours)} godzin). Zwrot i NPV nie są porównywalne, bo część energii w ogóle nie została dostarczona.</div>`);
  if (!off && r.peakLoad > e.inverter + 1e-6) alerts.push(`<div class="alert">Szczyt godzinowy ${dec(r.peakLoad)} kW przekracza moc falownika ${dec(e.inverter)} kW — nadwyżkę pokryje sieć (bypass).</div>`);
  if (source === 'pvgis') alerts.push('<div class="alert">PVGIS: produkcja przeliczona z importowanego pliku (z jego stratami); pola strat i współczynnika temperatury nie zmieniają importu.</div>');
  $('alerts').innerHTML = alerts.join('');

  const kpi = (cls, title, val, sub, why) => `<div class="kstat ${cls}" title="${esc(why)}"><label>${title}</label><strong>${val}</strong><span class="sub">${sub}</span></div>`;
  const pay = fin.valid ? (fin.payback === null ? '—' : dec(fin.payback) + ' <small>lat</small>') : '—';
  const own = m.ownKwh;
  $('kpis').innerHTML =
    kpi('hero-k', 'Oszczędność rocznie', fin.valid ? f(m.saving) + ' <small>zł</small>' : '—', fin.valid ? `rachunek −${f(m.savingPct * 100)}%` : 'brak porównania', 'Różnica między rachunkiem bez instalacji a rachunkiem po montażu (energia z sieci + opłaty stałe).') +
    kpi('', off ? 'Pokrycie potrzeb' : 'Zwrot inwestycji', off ? f(m.served * 100) + ' <small>%</small>' : pay, off ? (r.unmet > 1e-6 ? `brakuje ${f(r.unmet)} kWh` : 'cały rok pokryty') : fin.valid ? (fin.payback === null ? `poza horyzontem ${c.horizon} lat` : `NPV ${money(fin.npv)} po ${c.horizon} l.`) : 'brak porównania', off ? 'Jaką część godzin roku instalacja w pełni zasila dom.' : 'Po tylu latach zaoszczędzone pieniądze wyrównują nakład (z wymianą magazynu i wzrostem cen prądu).') +
    (() => { const hsm = typeof HeatUI !== 'undefined' ? HeatUI.summary() : null; return hsm ? kpi('', 'Zwrot z ogrzewaniem', hsm.pb === null ? '—' : dec(hsm.pb) + ' <small>lat</small>', `prąd + ogrzewanie: ${f(hsm.annual)} zł/rok · nakład ${money(hsm.invest)}`, 'Zwrot z całości: oszczędność na prądzie plus oszczędność na opale (netto), przy nakładzie powiększonym o bufor, sprzęt grzewczy i montaż.') : ''; })() +
    kpi('', 'Własna energia', f(m.selfSuff * 100) + ' <small>%</small>', `${f(r.renewable)} z ${f(r.house)} kWh`, 'Samowystarczalność: jaka część prądu zużywanego w domu pochodzi z własnych paneli (bezpośrednio lub przez magazyn).') +
    kpi('', 'Produkcja z paneli', f(r.pv) + ' <small>kWh/rok</small>', `${f(m.specificYield)} kWh/kWp`, 'Uzysk jednostkowy w Polsce to zwykle 900–1100 kWh/kWp rocznie. Mniej oznacza straty (ucinanie, cień, upał).') +
    kpi('', 'Koszt własnej energii', own ? dec2(own) + ' <small>zł/kWh</small>' : '—', own ? `z sieci ok. ${dec2(m.avgGridPrice)} zł/kWh` : 'brak własnej energii', 'Cały nakład, serwis i wymiana rozłożone na energię z Twoich paneli w horyzoncie ' + c.horizon + ' lat — porównaj z ceną z sieci.');

  /* rachunek przed/po */
  const fixed = c.fixed * 12, baseVar = Math.max(0, r.base - fixed), nowFixed = off ? 0 : fixed, nowVar = Math.max(0, r.cost - nowFixed), scale = Math.max(r.base, r.cost, 1);
  const bar = (varV, fixV, cls) => `<div class="bill-bar"><span style="width:${varV / scale * 100}%;background:${cls}" title="Energia z sieci: ${money(varV)}"></span><span style="width:${fixV / scale * 100}%;background:repeating-linear-gradient(45deg,#b9c9cc,#b9c9cc 5px,#d3e0e2 5px,#d3e0e2 10px)" title="Opłaty stałe: ${money(fixV)}"></span></div>`;
  $('billCompare').innerHTML = `<div class="bill"><div class="bill-row"><div class="lab"><span>Bez instalacji</span><b>${money(r.base)}</b></div>${bar(baseVar, fixed, '#151515')}</div><div class="bill-row"><div class="lab"><span>Z Twoją instalacją</span><b>${money(r.cost)}</b></div>${bar(nowVar, nowFixed, 'linear-gradient(90deg,#26d7e5,#198f9c)')}</div>
    <div class="legend"><span><i style="background:#151515"></i>energia z sieci</span><span><i style="background:repeating-linear-gradient(45deg,#b9c9cc,#b9c9cc 3px,#d3e0e2 3px,#d3e0e2 6px)"></i>opłaty stałe</span></div>
  </div>`;

  /* podział produkcji PV */
  const sh = m.share, pvv = Math.max(r.pv, 1e-9);
  const seg = (w, bg, t) => `<span style="width:${w * 100}%;background:${bg}" title="${t}">${w > .09 ? f(w * 100) + '%' : ''}</span>`;
  const chip = (col, t, v, tip) => `<span title="${esc(tip)}"><i style="background:${col}"></i>${t} <b>${f(v)} kWh</b></span>`;
  $('pvSplit').innerHTML = `<div class="split">${seg(sh.direct, '#26d7e5', 'Bezpośrednio do domu')}${seg(sh.stored, '#7ad07a', 'Przez magazyn')}${seg(sh.spill, '#e0584a', 'Niewykorzystane')}</div>
    <div class="split-chips">${chip('#26d7e5', 'Od razu do domu', r.direct, 'Zużywasz na bieżąco')}${chip('#7ad07a', 'Przez magazyn', r.chargePV, 'Ładujesz i zużywasz wieczorem (straty baterii: ' + f(r.loss) + ' kWh)')}${chip('#e0584a', 'Niewykorzystane', r.spill, off ? 'Magazyn pełny, nadwyżka przepada' : 'Nie można odsprzedać do sieci (zero-export)')}${r.clip > 1 ? chip('#9fb3b6', 'Ucięte przez falownik', r.clip, 'Moc paneli ponad limit falownika') : ''}</div>
    ${r.spill > 1 ? `<p class="hint">${f(sh.spill * 100)}% produkcji się marnuje — ${off ? 'magazyn jest pełny' : 'nie można odsprzedać nadwyżki do sieci'}. Pomaga większy magazyn lub przesunięcie zużycia na dzień.</p>` : '<p class="hint">Prawie cała energia z paneli się przydaje.</p>'}`;
  renderMonthly(r);
  $('sourceBadge').textContent = sourceName(); $('sourceBadge').classList.toggle('warn', source === 'demo');
  $('simSource').textContent = sourceName(); $('simSource').classList.toggle('warn', source === 'demo');
  $('simMode').textContent = off ? 'Off-grid · bez sieci' : 'Hybryda · zero-export';
  c.devices.forEach((d, i) => { const el = $('dt-' + i); if (el) el.textContent = f(sum(s.map(l => deviceLoad(d, l, c.tMin))) * (c.loadScale || 1)) + ' kWh/rok (szacunek)'; });
  $('loadInfo').textContent = (loadMap ? 'Import CSV aktywny. ' : 'Harmonogram urządzeń aktywny. ') + `Dom: ${f(r.house)} kWh/rok, ${dec(r.house / (s.length / 24))} kWh/dzień. Pobór falownika dodatkowo: ${f(r.demand - r.house)} kWh.`;
}

function aggregateMonths(r) { const m = Array.from({ length: 12 }, () => ({ pv: 0, house: 0, grid: 0, unmet: 0 })); for (const x of r.rows) for (const k of Object.keys(m[x.m])) m[x.m][k] += x[k]; return m; }
function renderMonthly(r) {
  const m = aggregateMonths(r), max = Math.max(1, ...m.flatMap(v => Object.values(v))) * 1.08, top = 14, bot = 205, H2 = bot - top;
  const series = [['pv', '#26d7e5', 'Produkcja PV'], ['house', '#151515', 'Zużycie'], ['grid', '#f0a63b', 'Z sieci'], ['unmet', '#e0584a', 'Braki']];
  let str = Array.from({ length: 5 }, (_, i) => { const y = top + H2 * i / 4, v = max * (1 - i / 4); return `<line class="grid" x1="46" x2="750" y1="${y}" y2="${y}"/><text x="40" y="${y + 3}" text-anchor="end">${v < 10 ? dec(v) : f(v)}</text>`; }).join('');
  const hasUnmet = m.some(x => x.unmet > .5), ser = hasUnmet ? series : series.slice(0, 3), bw = hasUnmet ? 10 : 13;
  m.forEach((v, i) => {
    const x = 52 + i * 58.2;
    ser.forEach(([k, col, nm], j) => { const h = v[k] / max * H2; str += `<rect class="bar" x="${x + j * (bw + 1)}" y="${bot - h}" width="${bw}" height="${h}" rx="2.500" fill="${col}" style="animation-delay:${i * 40 + j * 60}ms"><title>${MONTHS[i]} · ${nm}: ${f(v[k])} kWh</title></rect>`; });
    str += `<text x="${x + (ser.length * (bw + 1)) / 2}" y="224" text-anchor="middle">${MONTHS[i]}</text>`;
  });
  $('monthly').innerHTML = str;
}

/* ---------- Krok 4 ---------- */
function renderStep4() {
  const { r, base, pvOnly, fin, s, loads, comp, m, e } = last, off = c.mode === 'off';
  const adv = advice(c, comp, m, r, fin, { source });
  $('advice').innerHTML = adv.map(a => `<div class="adv ${a.level}"><span class="lv" aria-hidden="true">${{ good: '✔', warn: '!', bad: '✖', info: 'i' }[a.level]}</span><div><b>${esc(a.title)}</b><p>${esc(a.text)}</p></div></div>`).join('') || '<p class="hint">Brak uwag.</p>';
  $('scenarios').innerHTML = '<thead><tr><th>Wariant</th><th>Pobór z sieci<small>kWh rocznie</small></th><th>Rachunek za prąd<small>zł rocznie</small></th><th>Oszczędność<small>w porównaniu z domem bez instalacji</small></th></tr></thead><tbody>' + [['Dom bez instalacji', base], ['Same panele (bez magazynu)', pvOnly], ['Twój zestaw', r]].map(([label, x], i) => `<tr class="${i === 2 ? 'active-row' : ''}"><td>${label}</td><td>${f(x.grid)}</td><td>${money(x.cost)}</td><td>${i === 0 ? '—' : money(base.cost - x.cost)}</td></tr>`).join('') + '</tbody>';
  const trows = ['G11', 'G12', 'G12w', 'G13'].map(t => { const v = solve({ ...e, tariff: t }, s, loads, { record: false }); return { t, v }; });
  const bestT = trows.reduce((a, x) => (x.v.cost < a.v.cost ? x : a));
  $('tariffCompare').innerHTML = '<thead><tr><th>Taryfa</th><th>Rachunek rocznie<small>dom bez instalacji</small></th><th>Rachunek rocznie<small>z Twoją instalacją</small></th><th>Oszczędność rocznie<small>różnica obu rachunków</small></th><th>Pobór z sieci<small>kWh rocznie, z instalacją</small></th></tr></thead><tbody>' + trows.map(({ t, v }) => `<tr class="${t === c.tariff ? 'active-row' : ''}"><td>${t}${t === c.tariff ? ' <small>(wybrana)</small>' : ''}${t === bestT.t ? ' ★' : ''}</td><td>${money(v.base)}</td><td>${money(v.cost)}</td><td>${money(v.base - v.cost)}</td><td>${f(v.grid)}</td></tr>`).join('') + '</tbody>';
  renderFinance(fin, e);
  const autonomy = (r.demand / s.length) > 0 ? last.e.capacity * (c.socMax - c.socMin) / 100 * (e.etaD / 100) / (r.demand / s.length) : 0;
  const mr = (k, v) => `<div class="mrow"><span>${k}</span><b>${v}</b></div>`;
  $('reliability').innerHTML = mr('Szczyt obciążenia godzinowego', dec(r.peakLoad) + ' kW') + mr('Godziny bez pełnego zasilania', f(r.defHours) + ' h') + mr('Najdłuższy ciąg braków', f(r.maxDef) + ' h') + mr('Rezerwa przy średnim obciążeniu', dec(autonomy) + ' h') + mr('Nadwyżka, która przepadła', f(r.spill) + ' kWh') + mr('Straty magazynu', f(r.loss) + ' kWh') + mr('Cykle równoważne / rok', e.capacity ? dec(r.discharge / (e.etaD / 100) / (e.capacity * (c.socMax - c.socMin) / 100)) : '—') + mr('Zmiana SoC w okresie', dec(r.final - r.initial) + ' kWh') + mr('Pobór: tania / pośrednia / szczyt', `${f(r.cheapImport)} / ${f(r.midImport)} / ${f(r.peakImport)} kWh`);
  if (forecastData) renderForecast();
}
function renderFinance(fin, e) {
  const costRows = [[`Panele (${c.panels} × ${dec(e.watts)} Wp)`, c.autoCost ? c.panels * getPanel(c).price : e.pvCost], ['Falownik', c.autoCost ? getInv(c).price : 0], ['Magazyn', e.batCost], ['Montaż i pozostałe', e.otherCost]];
  if (!c.autoCost) costRows.splice(0, 2, ['Panele + falownik', e.pvCost]);
  if (c.grant) costRows.push(['Dotacja', -c.grant]);
  $('costTable').innerHTML = '<h4 style="margin-top:0">Skąd nakład?</h4>' + costRows.map(([k, v]) => `<div class="mrow"><span>${k}</span><b>${money(v)}</b></div>`).join('') + `<div class="mrow" style="border-bottom:2px solid var(--ink)"><span><b>Razem</b></span><b>${money(fin.invest)}</b></div><p class="hint" style="margin-top:8px">${c.autoCost ? 'Ceny orientacyjne z katalogu (zmienisz w ⚙ Zaawansowane → Ekonomia).' : 'Ceny wpisane ręcznie.'}</p>`;
  if (!fin.valid) { $('financeChart').innerHTML = '<text x="320" y="110" text-anchor="middle" style="font-size:15px">Brak porównywalnego zasilania — analiza zwrotu niedostępna</text>'; $('financeStats').innerHTML = ''; return; }
  const min = Math.min(0, ...fin.values), max = Math.max(0, ...fin.values), range = Math.max(1, max - min), y = v => 190 - (v - min) / range * 165, x = i => 56 + i * 570 / (fin.values.length - 1);
  let str = '';
  for (let i = 0; i < 5; i++) { const v = min + range * i / 4; str += `<line class="grid" x1="56" x2="626" y1="${y(v)}" y2="${y(v)}"/><text x="50" y="${y(v) + 3}" text-anchor="end">${f(v / 1000)}k</text>`; }
  const pts = fin.values.map((v, i) => `${x(i)},${y(v)}`);
  str += `<line x1="56" x2="626" y1="${y(0)}" y2="${y(0)}" stroke="#566b70" stroke-dasharray="4 3"/><polygon points="${x(0)},${y(0)} ${pts.join(' ')} ${x(fin.values.length - 1)},${y(0)}" fill="rgba(38,215,229,.2)"/><polyline fill="none" stroke="#198f9c" stroke-width="3.200" stroke-linejoin="round" points="${pts.join(' ')}" pathLength="1" style="stroke-dasharray:1;stroke-dashoffset:0;animation:draw 1.2s ease both"/>`;
  fin.values.forEach((v, i) => { if (i === 0 || i === fin.values.length - 1 || i % 5 === 0) str += `<circle cx="${x(i)}" cy="${y(v)}" r="3.500" fill="#198f9c"><title>Rok ${i}: ${money(v)}</title></circle><text x="${x(i)}" y="212" text-anchor="middle">${i}</text>`; });
  $('financeChart').innerHTML = str;
  $('financeStats').innerHTML = `<div class="metricgrid"><div class="mrow"><span>Inwestycja po dotacji</span><b>${money(fin.invest)}</b></div><div class="mrow"><span>Oszczędność / rok</span><b>${money(fin.annual)}</b></div><div class="mrow"><span>Po serwisie / rok</span><b>${money(fin.net)}</b></div><div class="mrow"><span>NPV · ${c.horizon} lat</span><b>${money(fin.npv)}</b></div><div class="mrow"><span>Zwrot nominalny</span><b>${fin.payback === null ? 'poza horyzontem' : dec(fin.payback) + ' lat'}</b></div></div>`;
}

/* ================= Mapa opłacalności ================= */
let map = { key: '', cells: null, best: null, running: false, token: 0, visible: false, ax: null, base: null };
function mapKey() {
  const e = last.e;
  return JSON.stringify([c.invId, c.customInv, c.panelId, c.customPanel, c.batId, c.customBat, c.mode, c.tariff, c.flat, c.cheap, c.peak, c.mid, c.fixed, c.gridCharge, c.socMin, c.socMax, c.devices, c.baseW, c.loadScale, c.housePhases, c.tMin, c.autoCost, c.grant, c.service, c.priceGrowth, c.degrade, c.discount, c.horizon, c.tilt, c.azimuth, c.loss, c.year, source, !!loadMap, c.autoCost ? 0 : [c.pvCost, c.batCost, c.otherCost, c.replaceCost], c.replaceYear, c.roofM2]);
}
function mapKeyCheck() {
  const k = mapKey();
  if (k !== map.key) { map.key = k; map.cells = null; map.best = null; map.token++; map.running = false; renderMap(); if (map.visible) { clearTimeout(mapKeyCheck._t); mapKeyCheck._t = setTimeout(runMap, 700); } }
  else renderMap(true);
}
function mapBase() { const cc0 = { ...c, ...harmonizedBattery({ ...c, batCount: c.batCount || 1 }, true) }; if (getInv(cc0).bat === 'none') { cc0.batId = 'none'; cc0.batCount = 0; } return cc0; }
function runMap() {
  if (map.running || !last) return;
  const cc0 = mapBase(), ax = gridAxes(cc0), cells = [], total = ax.ns.length * ax.bs.length, token = ++map.token, { s, loads } = last;
  map.running = true; map.ax = ax; map.base = cc0; $('mapProg').classList.add('on'); $('mapRun').disabled = true;
  let i = 0; const jobs = []; for (const b of ax.bs) for (const n of ax.ns) jobs.push([n, b]);
  const step = () => {
    if (token !== map.token) return;
    const t0 = performance.now();
    while (i < jobs.length && performance.now() - t0 < 24) { const [n, b] = jobs[i++]; cells.push(evalCell(cc0, s, loads, n, b)); }
    $('mapProg').firstElementChild.style.width = (i / total * 100) + '%';
    if (i < jobs.length) setTimeout(step, 0);
    else { map.cells = cells; map.best = pickBest(cells, c.mode === 'off'); map.running = false; $('mapProg').classList.remove('on'); $('mapRun').disabled = false; renderMap(); }
  };
  setTimeout(step, 0);
}
function cellColor(cell, off, ext) {
  if (off) { const cov = cell.r.house ? 1 - cell.r.unmet / cell.r.house : 1; return cov >= .9999 ? '#26d7e5' : mixHexUI('#f3b3aa', '#bdeff3', clamp((cov - .5) / .5, 0, 1)); }
  const v = cell.fin.valid ? cell.fin.npv : 0;
  if (v < 0) return mixHexUI('#f6f1e4', '#f2a59b', clamp(-v / Math.max(1, ext.neg), 0, 1));
  return mixHexUI('#f6f1e4', '#26d7e5', clamp(v / Math.max(1, ext.pos), 0, 1));
}
function mixHexUI(a, b, t) { const pa = a.match(/\w\w/g).map(x => parseInt(x, 16)), pb = b.match(/\w\w/g).map(x => parseInt(x, 16)); return '#' + pa.map((x, i) => Math.round(x + (pb[i] - x) * t).toString(16).padStart(2, '0')).join(''); }
function renderMap(soft) {
  const el = $('heat'), off = c.mode === 'off';
  if (!map.cells) {
    el.innerHTML = ''; $('heatX').innerHTML = ''; $('heatY').innerHTML = ''; $('heatLegend').innerHTML = ''; $('mapRec').innerHTML = '';
    $('mapHint').textContent = map.running ? 'Liczę wszystkie kombinacje… to potrwa kilka sekund.' : 'Mapa przeliczy się automatycznie, gdy ją zobaczysz — albo kliknij „Przelicz mapę”.';
    return;
  }
  const { ns, bs } = map.ax, cells = map.cells, cc0 = map.base, bat = getBat(cc0), p = getPanel(cc0), inv = getInv(cc0);
  const ok = cells.filter(x => x.errs === 0 && x.fin.valid);
  const ext = { pos: Math.max(1, ...ok.map(x => x.fin.npv)), neg: Math.max(1, ...ok.map(x => -x.fin.npv)) };
  const ncol = ns.length; el.style.gridTemplateColumns = '1fr'; $('heatX').style.gridTemplateColumns = `repeat(${ncol},1fr)`;
  const curN = c.panels, curB = c.batCount;
  el.innerHTML = [...bs].reverse().map(b => `<div class="hrow" style="grid-template-columns:repeat(${ncol},1fr)">${ns.map(n => {
    const cell = cells.find(x => x.n === n && x.b === b), bad = cell.errs > 0, isBest = map.best && map.best.n === n && map.best.b === b, isCur = n === curN && b === curB && bat.id === c.batId;
    const txt = bad ? '✖' : off ? f((cell.r.house ? 1 - cell.r.unmet / cell.r.house : 1) * 100) + '%' : (cell.fin.valid ? (cell.fin.npv >= 0 ? '+' : '−') + (innerWidth <= 520 ? f(Math.abs(cell.fin.npv) / 1000) : dec(Math.abs(cell.fin.npv) / 1000)) + 'k' : '—');
    const tip = `${n} × ${p.wp} Wp = ${dec(cell.kwp)} kWp · magazyn ${dec(cell.kwh)} kWh\nNakład ${money(cell.capex)}\n${bad ? 'Niezgodny: ' + cell.errs + ' błąd(y) zgodności' : off ? 'Pokrycie ' + f((1 - cell.r.unmet / Math.max(1, cell.r.house)) * 100) + '%' : 'NPV ' + money(cell.fin.npv) + ' · zwrot ' + (cell.fin.payback === null ? 'poza horyzontem' : dec(cell.fin.payback) + ' lat') + '\nOszczędność ' + money(cell.r.base - cell.r.cost) + '/rok'}`;
    return `<button type="button" class="hcell ${bad ? 'bad' : ''} ${isBest ? 'best' : ''} ${isCur ? 'cur' : ''}" style="background:${bad ? '' : cellColor(cell, off, ext)}" data-n="${n}" data-b="${b}" title="${esc(tip)}" ${bad ? '' : ''}>${txt}</button>`;
  }).join('')}</div>`).join('');
  $('heatX').innerHTML = ns.map(n => `<div>${n}<br><small>${dec(n * p.wp / 1000)} kWp</small></div>`).join('');
  $('heatY').innerHTML = [...bs].reverse().map(b => `<div>${b === 0 ? 'bez magazynu' : dec(b * bat.kwh) + ' kWh'}<small>${b ? b + '×' : ''}</small></div>`).join('');
  
  $('heatLegend').innerHTML = off ? '<span><i style="background:#26d7e5"></i>pełne pokrycie roku</span><span><i style="background:#f3b3aa"></i>braki prądu</span><span><i style="background:repeating-linear-gradient(135deg,#e7eef0,#e7eef0 3px,#d6e2e5 3px,#d6e2e5 6px)"></i>niezgodne technicznie</span><span>★ najtańszy zestaw bez braków</span><span>▢ Twój zestaw</span>' : '<span><i style="background:#26d7e5"></i>zysk po ' + c.horizon + ' latach (NPV)</span><span><i style="background:#f2a59b"></i>strata</span><span><i style="background:repeating-linear-gradient(135deg,#e7eef0,#e7eef0 3px,#d6e2e5 3px,#d6e2e5 6px)"></i>niezgodne technicznie</span><span>★ najlepszy zestaw</span><span>▢ Twój zestaw</span>';
  $('mapHint').textContent = `Panele (oś pozioma) × magazyn (oś pionowa) na falowniku „${inv.name}”. Kliknij komórkę, aby ją wybrać.${c.autoCost ? '' : ' Twoje ręczne ceny są w mapie skalowane proporcjonalnie do liczby paneli i modułów.'}`;
  const b = map.best;
  if (b) {
    const same = b.n === curN && b.b === curB && bat.id === c.batId;
    $('mapRec').innerHTML = `<div class="map-rec"><div><small>${off ? 'Najtańszy zestaw bez braków prądu' : 'Najlepszy zgodny zestaw (najwyższy zysk)'}</small><div><b>${b.n} × ${p.wp} Wp (${dec(b.kwp)} kWp)${b.b ? ' + magazyn ' + dec(b.kwh) + ' kWh' : ' bez magazynu'}</b></div><small>${off ? `Nakład ${money(b.capex)}` : `Nakład ${money(b.capex)} · oszczędność ${money(b.r.base - b.r.cost)}/rok · zwrot ${b.fin.payback === null ? 'poza horyzontem' : dec(b.fin.payback) + ' lat'} · NPV ${money(b.fin.npv)}`}</small></div>${same ? '<span class="badge">To Twój obecny zestaw ✔</span>' : '<button class="btn primary" type="button" id="applyBest">Zastosuj ten zestaw</button>'}</div>`;
  } else $('mapRec').innerHTML = `<div class="alert bad">Żadna kombinacja na tym falowniku nie jest technicznie zgodna${off ? '' : ' lub opłacalna'}. Wybierz inny falownik w kroku 2.</div>`;
}
function applyCell(n, b) {
  const cc0 = map.base || c;
  c.panels = n; c.series = 0; c.batId = cc0.batId; c.customBat = cc0.customBat; c.batCount = b;
  if (b === 0 && c.batId !== 'none') { /* zostaw typ baterii, liczba 0 = bez magazynu */ }
  toast(`Zastosowano: ${n} paneli${b ? ' + ' + b + ' modułów magazynu' : ', bez magazynu'}.`); calculate();
}

/* Podpowiedź zestawu: przeszukaj kilka falowników */
async function autoPick() {
  if (!last) return;
  const btn = $('autoPick'); btn.disabled = true; const old = btn.textContent; btn.textContent = 'Szukam…';
  const { s, loads } = last, cands = catalog.inverters.filter(i => i.type !== 'ongrid' && (c.mode === 'off' ? i.epsKw > 0 : i.gridTie && i.type !== 'offgrid') && (c.housePhases === 3 ? true : i.phases === 1) && i.bat !== 'none');
  let best = null;
  for (const inv of cands) {
    const cc0 = { ...c, invId: inv.id, customInv: null, series: 0 }; Object.assign(cc0, harmonizedBattery({ ...cc0, batCount: 1 }, false));
    const ax = gridAxes(cc0), cells = [];
    for (const b of ax.bs) for (const n of ax.ns) { cells.push(evalCell(cc0, s, loads, n, b)); if (cells.length % 6 === 0) await new Promise(r => setTimeout(r, 0)); }
    const pick = pickBest(cells, c.mode === 'off'); if (!pick) continue;
    const score = c.mode === 'off' ? -pick.capex - pick.r.unmet * 1000 : pick.fin.npv;
    if (!best || score > best.score) best = { score, inv, pick, cc0 };
  }
  btn.disabled = false; btn.textContent = old;
  if (!best) { toast('Nie znalazłem zgodnego zestawu dla tych ustawień — sprawdź tryb pracy i liczbę faz.', 6000); return; }
  c.invId = best.inv.id; c.customInv = null; c.panels = best.pick.n; c.series = 0; c.batId = best.cc0.batId; c.customBat = null; c.batCount = best.pick.b;
  toast(`Podpowiedź: ${best.pick.n} paneli, ${best.inv.name}${best.pick.b ? ', magazyn ' + dec(best.pick.kwh) + ' kWh' : ', bez magazynu'}.`, 6500);
  calculate();
}

/* ================= Symulator ================= */
let simDay = null;
function sunTimes(dateStr) {
  const m = +dateStr.slice(5, 7) - 1;
  if (source === 'demo') { const daylen = 12 + 4 * Math.sin((m - 2.5) * Math.PI / 6), center = 12.5 + c.azimuth / 90 * 1.6; return { sunrise: center - daylen / 2, sunset: center + daylen / 2 }; }
  const d = new Date(dateStr + 'T12:00:00Z'), N = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000), decl = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + N) / 365), lat = c.lat * Math.PI / 180;
  const ha = Math.acos(clamp(-Math.tan(lat) * Math.tan(decl), -1, 1)), daylen = 24 / Math.PI * ha;
  const dst = last && last.r.rows.find(x => x.d === dateStr); const off = dst ? (dst.h - new Date(dst.t).getUTCHours() + 24) % 24 : 1;
  const noon = 12 - (c.lon - 15 * off) / 15;
  return { sunrise: noon - daylen / 2, sunset: noon + daylen / 2 };
}
function dayTotals() { const t = {}; for (const x of last.r.rows) { t[x.d] = t[x.d] || { pv: 0, bad: 0, m: x.m }; t[x.d].pv += x.pv; t[x.d].bad += x.unmet + (c.mode === 'hybrid' ? x.grid : 0); } return t; }
function pickDay(kind) {
  const t = dayTotals(), ent = Object.entries(t);
  if (kind === 'summer') { const l = ent.filter(([, v]) => v.m >= 5 && v.m <= 7).sort((a, b) => a[1].pv - b[1].pv); return l.length ? l[Math.floor(l.length * .9)][0] : ent[0][0]; }
  if (kind === 'winter') { const l = ent.filter(([, v]) => v.m === 11 || v.m <= 1).sort((a, b) => a[1].pv - b[1].pv); return l.length ? l[Math.floor(l.length * .5)][0] : ent[0][0]; }
  return ent.sort((a, b) => b[1].bad - a[1].bad)[0][0];
}
function updateSim() {
  if (!last) return;
  const { r, e, m } = last, day = $('day');
  day.min = c.year + '-01-01'; day.max = c.year + '-12-31';
  if (!simDay || simDay.slice(0, 4) !== String(c.year)) simDay = pickDay('summer');
  day.value = simDay;
  const rows = r.rows.filter(x => x.d === simDay); if (!rows.length) { simDay = pickDay('summer'); day.value = simDay; return updateSim(); }
  const st = sunTimes(simDay), tot = dayTotals(), mon = rows[0].m;
  const monthMax = Math.max(1e-6, ...Object.values(tot).filter(v => v.m === mon).map(v => v.pv)), cloud = m.kwp > 0 ? clamp(1 - tot[simDay].pv / monthMax, .03, .92) : .3;
  const soc0 = e.capacity > 0 ? (rows[0].soc - (rows[0].chargePV + rows[0].chargeGrid) * (e.etaC / 100) + rows[0].discharge / (e.etaD / 100)) : 0;
  Sim.setContext({ mode: c.mode, kwp: m.kwp, inverter: e.inverter, capacity: e.capacity, peakLoad: r.peakLoad, prices: { cheap: e.cheap, peak: e.peak, mid: e.mid, flat: e.flat }, devices: c.devices, loadScale: c.loadScale, socStartPct: e.capacity > 0 ? c.socMin + soc0 / e.capacity * 100 : 0 });
  Sim.setRows(simDay, rows, { sunrise: st.sunrise, sunset: st.sunset, cloud });
}
function setSimDay(d) { simDay = d; updateSim(); }
function shiftDay(n) { const d = new Date($('day').value + 'T12:00Z'); d.setUTCDate(d.getUTCDate() + n); const v = d.toISOString().slice(0, 10); if (v >= $('day').min && v <= $('day').max) setSimDay(v); }

/* ================= Opisy ================= */
function renderMethod() {
  $('method').innerHTML = `
  <p><b>Symulacja godzinowa.</b> Czas UTC, taryfy w strefie Europe/Warsaw z uwzględnieniem zmiany czasu i polskich świąt (G12w/G13: weekendy i święta w taniej strefie). Priorytet energii: panele → dom → ładowanie magazynu → nadwyżka (w trybie bez eksportu przepada). Niedobór pokrywa magazyn, potem sieć (hybryda). Rok „rozgrzewkowy” wyznacza stan początkowy magazynu.</p>
  <p><b>Zgodność techniczna.</b> Napięcie łańcucha liczymy dla najniższej temperatury (domyślnie −20 °C; Voc rośnie przy mrozie) i dla ogniw nagrzanych do ${T_HOT} °C (Vmp spada). Porównujemy je z oknem MPPT i maksymalnym napięciem falownika. Prąd zwarciowy Isc i prąd pracy Imp sumujemy dla łańcuchów na jednym wejściu MPPT. Magazyn musi być tego samego typu (LV/HV) co wejście falownika, mieścić się w oknie napięcia i liczbie modułów, a moc ładowania/rozładowania wynika z mniejszej z wartości (magazyn, falownik). W trybie bez sieci używamy mocy awaryjnej (EPS) falownika. Ucinanie po stronie DC (limit prądu i mocy wejścia PV) trafia do symulacji jako dodatkowe straty.</p>
  <p><b>Katalog sprzętu</b> zawiera typowe parametry klas urządzeń (nie konkretnych produktów, ceny orientacyjne brutto). Przed zakupem wpisz wartości z kart katalogowych w ⚙ Zaawansowane → Instalacja → Własne parametry.</p>
  <p><b>Wskaźniki.</b> Samowystarczalność = energia z własnych paneli zużyta w domu / zużycie domu. Wykorzystanie produkcji = (produkcja po limicie falownika − niewykorzystana nadwyżka) / produkcja. Koszt własnej energii = (nakład + serwis + wymiana) / energia z paneli w horyzoncie, z degradacją. Zwrot nominalny uwzględnia wzrost cen prądu, degradację korzyści, serwis i wymianę magazynu; NPV jest zdyskontowane.</p>
  <p><b>Ograniczenia.</b> Jedna połać dachu, model AC-coupled, krok 1 h (szczyty mocy chwilowej są uśrednione — dlatego osobno oceniamy rozruch silników), brak net-billingu, harmonogramów 15-min i optymalizacji sterowania, brak kredytu i podatków. Dane demonstracyjne są syntetyczne. Stawki i godziny taryf to przykłady, nie cennik żadnego operatora. To narzędzie pomocnicze — nie zastępuje projektu elektrycznego ani oferty instalatora.</p>`;
}

/* ---------- Lista zakupowa do raportu ---------- */
function shoppingList(e, m, fin) {
  const pn = getPanel(c), iv = getInv(c), bt = getBat(c), u = batteryUsable(c), n = u.ok && u.pk && u.pk.n ? u.pk.n : 0, off = c.mode === 'off';
  const sp = (...a) => a.filter(Boolean).join(' · '), num = v => (Math.round(v * 100) / 100).toLocaleString('pl-PL');
  const rows = [];
  if (c.panels > 0) rows.push(['Panele fotowoltaiczne', esc(pn.name || ''), sp(`${num(pn.wp)} Wp`, `Voc ${num(pn.voc)} V`, `Vmp ${num(pn.vmp)} V`, `Isc ${num(pn.isc)} A`, `Imp ${num(pn.imp)} A`, `${num(pn.w)} × ${num(pn.h)} m`, `wsp. mocy ${num(pn.tcP)} %/°C`), c.panels, pn.price]);
  rows.push(['Falownik', esc(iv.name || ''), sp(`${num(iv.acKw)} kW AC`, `${iv.phases}-faz.`, iv.type === 'hybrid' ? 'hybrydowy' : iv.type === 'offgrid' ? 'off-grid' : iv.type === 'ongrid' ? 'sieciowy' : '', `MPPT ${iv.mppt}×${iv.strPerMppt} (${num(iv.mpptMin)}–${num(iv.mpptMax)} V)`, `maks. DC ${num(iv.vdcMax)} V`, `maks. PV ${num(iv.maxPvKw)} kW`, iv.epsKw ? `awaryjnie ${num(iv.epsKw)} kW` : '', iv.bat && iv.bat !== 'none' ? `bateria ${iv.bat} ${num(iv.vbMin)}–${num(iv.vbMax)} V` : 'bez baterii', `sprawność ${num(iv.eff)}%`), 1, iv.price]);
  if (n > 0) rows.push(['Magazyn energii (moduły)', esc(bt.name || ''), sp(`${num(bt.kwh)} kWh/moduł`, `razem ${num(e.capacity)} kWh`, bt.kind, `${num(bt.vNom)} V (${num(bt.vMin)}–${num(bt.vMax)} V)`, `ład. ${num(bt.chargeA)} A / rozład. ${num(bt.dischargeA)} A`, `sprawność ${num(bt.etaC)}/${num(bt.etaD)}%`), n, bt.price]);
  const listed = rows.reduce((a, r) => a + r[3] * r[4], 0), total = e.pvCost + e.batCost + e.otherCost, rest = Math.round(total - listed);
  const body = rows.map((r, i) => `<tr><td>${i + 1}</td><td><b>${r[0]}</b><br>${r[1]}</td><td>${r[2]}</td><td class="n">${r[3]} szt.</td><td class="n">${money(r[4])}</td><td class="n">${money(r[3] * r[4])}</td></tr>`).join('');
  const extra = rest !== 0 ? `<tr><td>${rows.length + 1}</td><td><b>${rest > 0 ? 'Montaż, okablowanie i pozostałe' : 'Korekta ręcznych cen'}</b></td><td>${rest > 0 ? 'konstrukcja, zabezpieczenia AC/DC, kable, robocizna' + (off ? ', wyposażenie off-grid' : '') : 'różnica względem cen urządzeń'}</td><td class="n">1</td><td class="n">${money(rest)}</td><td class="n">${money(rest)}</td></tr>` : '';
  const grant = c.grant > 0 ? `<tr class="sub"><td colspan="5">Dotacja</td><td class="n">−${money(c.grant)}</td></tr>` : '';
  return `<div class="rp-list"><h3>Lista zakupowa</h3><table><thead><tr><th>Lp.</th><th>Urządzenie</th><th>Specyfikacja</th><th>Ilość</th><th>Cena jedn.</th><th>Wartość</th></tr></thead><tbody>${body}${extra}${grant}<tr class="tot"><td colspan="5">Razem (orientacyjnie)</td><td class="n">${money(fin.invest)}</td></tr></tbody></table><p class="rp-note">Ceny z katalogu lub wpisane ręcznie — orientacyjne, bez oferty. Przed zakupem sprawdź dostępność i dane w karcie katalogowej konkretnego modelu.${c.series > 0 || e._series ? ` Układ paneli: ${e._series} w szeregu (łańcuch).` : ''}</p></div>`;
}
