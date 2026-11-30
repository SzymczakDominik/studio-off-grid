/* Ogrzewanie — interfejs (wersja testowa): karta wejść w kroku 1 i karta wyników w kroku 3. */
'use strict';
const HeatUI = (() => {
  const H = () => c.heat;
  const num = (k, label, step, unit) => `<div class="field"><label for="h-${k}">${label}</label><input id="h-${k}" data-h="${k}" type="number" step="${step}" min="0" value="${H()[k]}" inputmode="decimal"${unit ? ` aria-describedby="h-${k}-u"` : ''}></div>`;
  const seg = (k, opts) => `<div class="seg wide" role="group">${opts.map(([v, t]) => `<button type="button" data-hs="${k}" data-v="${v}" class="${String(H()[k]) === String(v) ? 'on' : ''}" aria-pressed="${String(H()[k]) === String(v)}">${t}</button>`).join('')}</div>`;
  const RANGE = { coalT: [0, 100], coalPrice: [0, 10000], woodM3: [0, 200], woodPrice: [0, 2000], area: [20, 1000], persons: [1, 12], bufL: [0, 10000], kw: [0.5, 100], eta: [50, 85], fuelGrowth: [-10, 50], newCost: [0, 1e6], partial: [0, 100], sell: [0, 5] };

  function renderInputs() {
    const el = $('heatCard'); if (!el) return;
    const h = H();
    const head = `<div class="heat-head"><div><h3>Ogrzewanie i ciepła woda <span class="heat-test">WERSJA TESTOWA</span></h3><p class="hint">Opcjonalnie: sprawdź, ile opału (węgla, drewna) zastąpisz nadwyżką prądu z paneli, która dziś by się zmarnowała. Wynik pojawi się w kroku „Wynik”.</p></div>
      <label class="check"><input type="checkbox" id="heatOn" ${h.on ? 'checked' : ''}> Policz oszczędność na ogrzewaniu</label></div>`;
    if (!h.on) { el.innerHTML = head; return; }
    const demand = seg('src', [['fuel', 'Znam roczne zużycie opału'], ['area', 'Znam tylko metraż domu']]);
    const fuelFields = h.src === 'fuel'
      ? `<div class="heat-grid">${num('coalT', 'Węgiel (t / rok)', 0.1)}${num('coalPrice', 'Cena węgla (zł / t)', 50)}${num('woodM3', 'Drewno (m³ przestrzennych / rok)', 0.5)}${num('woodPrice', 'Cena drewna (zł / m³)', 10)}</div>`
      : `<div class="heat-grid">${num('area', 'Powierzchnia ogrzewana (m²)', 5)}<div class="field"><label>Standard budynku</label>${seg('std', [[200, 'stary 200'], [120, 'średni 120'], [70, 'nowy 70']])}</div></div>
         <div class="heat-grid"><div class="field"><label>Czym ogrzewasz</label>${seg('fuelType', [['coal', 'węgiel'], ['wood', 'drewno']])}</div>${h.fuelType === 'coal' ? num('coalPrice', 'Cena węgla (zł / t)', 50) : num('woodPrice', 'Cena drewna (zł / m³)', 10)}</div>
         <p class="heat-note">Standard w kWh/m² rocznie (zapotrzebowanie na ciepło). Gdy znasz zużycie opału, wybierz pierwszą opcję — jest dokładniejsza.</p>`;
    const capKwh = Heating.bufCap(h);
    el.innerHTML = head + `<div class="heat-body">
      <div><h4>Skąd bierzemy zapotrzebowanie</h4>${demand}</div>
      ${fuelFields}
      <div class="heat-grid">${num('persons', 'Liczba domowników (CWU)', 1)}
        <div class="field"><label class="check" style="margin-top:26px"><input type="checkbox" id="heatSummer" ${h.summerBurn ? 'checked' : ''}> Latem palę w kotle na ciepłą wodę</label></div></div>
      <div><h4>Czym grzejemy prądem</h4>${seg('el', [['heater', 'Grzałka / maty (COP 1)'], ['hp', 'Pompa ciepła (COP 2–4 wg temperatury)']])}</div>
      <div class="heat-grid">${num('bufL', 'Bufor ciepła (litry)', 50)}${num('kw', 'Moc grzałki / pompy (kW elektr.)', 0.5)}</div>
      <p class="heat-note" id="heatCap">Bufor ${Math.round(h.bufL)} l mieści ok. ${capKwh.toFixed(0)} kWh ciepła (zakres ΔT 25 K). Grzanie bierze tylko prawdziwą nadwyżkę z paneli — nie rozładowuje magazynu energii.</p>
      <details><summary>Założenia zaawansowane</summary><div class="heat-grid" style="margin-top:12px">
        ${num('eta', 'Sprawność kotła (%) · 50–85', 1)}${num('fuelGrowth', 'Wzrost cen opału (%/rok)', 0.5)}${num('partial', 'Oszczędność przy częściowym pokryciu doby (%)', 5)}${num('newCost', 'Koszt nowego sprzętu grzewczego (zł)', 500)}${num('sell', 'Wartość nadwyżki prądu (zł/kWh; 0 przy zero-export)', 0.05)}</div>
        <p class="heat-note">Kocioł na paliwo stałe nie moduluje mocy: pełną oszczędność liczymy w dobach, gdy prąd pokrył ≥ 85% zapotrzebowania (kocioł niepalony). W pozostałych dobach liczymy ułamek (domyślnie 60%) tego, co dostarczył prąd.</p></details>
    </div>`;
  }

  function monthBars(sim) {
    const MN = ['Sty', 'Lut', 'Mar', 'Kwi', 'Maj', 'Cze', 'Lip', 'Sie', 'Wrz', 'Paź', 'Lis', 'Gru'];
    return `<div class="hm" role="img" aria-label="Pokrycie zapotrzebowania na ciepło w kolejnych miesiącach">${sim.months.map((m, i) => {
      const p = m.cover === null ? null : Math.round(m.cover * 100);
      return `<div class="hm-col${p !== null && p < 30 ? ' gap' : ''}"><b>${p === null ? '–' : p + '%'}</b><div class="hm-bar"><span style="height:${p === null ? 0 : Math.max(2, p)}%"></span></div><small>${MN[i]}</small></div>`;
    }).join('')}</div>`;
  }

  function renderResult() {
    const el = $('heatResult'); if (!el) return;
    const h = H();
    if (!h.on || !last || !last.r.rows) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    const hs = Heating.simulate(last.r.rows, h, outTemp), fe = Heating.finance(last.e, last.fin, hs, h), ef = last.fin, off = c.mode === 'off';
    last.heat = { hs, fe };
    const pb = x => x.payback === null ? 'powyżej horyzontu' : x.payback === 0 ? 'od razu' : dec(x.payback) + ' lat';
    const bothAnnual = fe.annual, elAnnual = ef.annual;
    const coverWin = hs.months.filter((m, i) => [10, 11, 0, 1].includes(i)).reduce((a, m) => ({ d: a.d + m.demand, v: a.v + m.dSpace + m.dCwu }), { d: 0, v: 0 });
    const winterCover = coverWin.d > 0 ? coverWin.v / coverWin.d : 0;
    const warns = [];
    if (hs.warnFuelLow) warns.push('Podane zużycie opału jest mniejsze niż samo zapotrzebowanie na ciepłą wodę — sprawdź dane.');
    if (hs.fuelKwh <= 0) warns.push('Wpisz zużycie opału (lub metraż), żeby policzyć oszczędność.');
    if (h.bufL <= 0) warns.push('Bez bufora ciepła grzanie działa tylko w godzinach nadwyżki z paneli — oszczędność będzie mała.');
    el.innerHTML = `<div class="card-top"><div><h3>Ogrzewanie i ciepła woda <span class="heat-test">WERSJA TESTOWA</span></h3><p class="hint">Nadwyżka z paneli, która inaczej by przepadła, grzeje wodę i bufor ciepła. Porównanie: sam prąd kontra prąd + ogrzewanie.</p></div></div>
      ${warns.map(w => `<div class="alert warn">${esc(w)}</div>`).join('')}
      <table class="heat-cmp"><thead><tr><th></th><th>Sam prąd</th><th>Prąd + ogrzewanie</th></tr></thead><tbody>
        <tr><td>Oszczędność roczna (rok 1)</td><td>${money(elAnnual)}</td><td class="hi">${money(bothAnnual)}</td></tr>
        <tr><td>Nakład</td><td>${money(ef.invest)}</td><td>${money(fe.invest)}</td></tr>
        <tr><td>Zwrot</td><td>${ef.valid ? pb(ef) : 'niedostępny'}</td><td class="hi">${pb(fe)}</td></tr>
        <tr><td>Zysk netto w horyzoncie (${c.horizon} lat, zdyskontowany)</td><td>${money(ef.npv)}</td><td class="hi">${money(fe.npv)}</td></tr></tbody></table>
      <div class="heat-kpis">
        <div><b>${money(hs.fuelSaving)}</b><small>opału mniej rocznie (${f(hs.savedFuelPct * 100)}% zużycia)</small></div>
        <div><b>${f(hs.noFireDays)}</b><small>dób bez palenia w kotle</small></div>
        <div><b>${f(hs.elec)} kWh</b><small>nadwyżki prądu zamienione w ciepło${hs.elecCost > 0 ? ' (wartość ' + money(hs.elecCost) + ')' : ''}</small></div>
        <div><b>${f(hs.cover * 100)}%</b><small>ciepła w roku z prądu${h.el === 'hp' ? ' · średni COP ' + dec(hs.avgCop) : ''}</small></div>
        <div><b>${f(winterCover * 100)}%</b><small>pokrycie w listopadzie–lutym</small></div></div>
      <h4>Pokrycie ogrzewania i CWU w miesiącach</h4>${monthBars(hs)}
      <p class="hint">Słupki: jaką część zapotrzebowania na ciepło (ogrzewanie + CWU) dostarczył prąd z nadwyżki. Zimą słupki są niskie, bo paneli jest wtedy mało — resztę nadal daje kocioł. ${off ? 'W trybie off-grid grzejemy tylko wtedy, gdy magazyn jest pełny.' : ''}</p>
      <p class="hint">Model orientacyjny: zapotrzebowanie ${f(hs.space)} kWh ogrzewania + ${f(hs.cwuYear)} kWh CWU rocznie (${f(hs.heatDays)} dób grzewczych), skalibrowane na podanym zużyciu opału.</p>`;
  }

  function init() {
    document.addEventListener('input', e => {
      const t = e.target, k = t.dataset && t.dataset.h; if (!k || !c.heat) return;
      if (t.type === 'number') { if (t.value === '' || !Number.isFinite(t.valueAsNumber)) return; const [a, b] = RANGE[k] || [0, 1e9]; c.heat[k] = Math.max(a, Math.min(b, t.valueAsNumber)); if (k === 'persons') c.heat[k] = Math.round(c.heat[k]); if (k === 'bufL') { const cp = $('heatCap'); if (cp) cp.textContent = `Bufor ${Math.round(c.heat.bufL)} l mieści ok. ${Heating.bufCap(c.heat).toFixed(0)} kWh ciepła (zakres ΔT 25 K). Grzanie bierze tylko prawdziwą nadwyżkę z paneli — nie rozładowuje magazynu energii.`; } schedule(); }
    });
    document.addEventListener('change', e => {
      const t = e.target;
      if (t.id === 'heatOn') { c.heat.on = t.checked; renderInputs(); schedule(); }
      else if (t.id === 'heatSummer') { c.heat.summerBurn = t.checked; schedule(); }
      else if (t.dataset && t.dataset.h && t.type === 'number') t.value = c.heat[t.dataset.h];
    });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-hs]'); if (!b) return;
      const k = b.dataset.hs, v = b.dataset.v; c.heat[k] = ['std'].includes(k) ? +v : v; renderInputs(); schedule();
    });
    const _rs1 = renderStep1; renderStep1 = function () { _rs1.apply(this, arguments); renderInputs(); };
    const _ra = renderAll; renderAll = function () { _ra.apply(this, arguments); renderResult(); };
    renderInputs();
  }
  return { init, renderInputs, renderResult };
})();
