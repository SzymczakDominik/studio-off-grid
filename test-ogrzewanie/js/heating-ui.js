/* Ogrzewanie — interfejs (wersja testowa): karta wejść w kroku 1 i karta wyników w kroku 3. */
'use strict';
const HeatUI = (() => {
  const H = () => c.heat; let hid = 0;
  const num = (k, label, step, hint, ph) => `<div class="field"><label for="h-${k}">${label}</label><input id="h-${k}" data-h="${k}" type="number" step="${step}" min="0" value="${H()[k] === null || H()[k] === undefined ? '' : H()[k]}"${ph !== undefined ? ` placeholder="${ph}"` : ''} inputmode="decimal">${hint ? `<small class="fh">${hint}</small>` : ''}</div>`;
  const seg = (k, opts) => `<div class="seg wide" role="group">${opts.map(([v, t]) => `<button type="button" data-hs="${k}" data-v="${v}" class="${String(H()[k]) === String(v) ? 'on' : ''}" aria-pressed="${String(H()[k]) === String(v)}">${t}</button>`).join('')}</div>`;
  const RANGE = { coalT: [0, 100], coalPrice: [0, 10000], woodM3: [0, 200], woodPrice: [0, 2000], area: [20, 1000], persons: [1, 12], bufL: [0, 10000], kw: [0.5, 100], massK: [1, 60], overheat: [0, 4], eta: [50, 85], fuelGrowth: [-10, 50], newCost: [0, 1e6], installCost: [0, 1e6], bufCost: [0, 1e6], partial: [0, 100], sell: [0, 5] };

  const capNote = h => (h.useBuf ? `Bufor z wodą ${Math.round(h.bufL)} l mieści ok. ${Heating.bufCap(h).toFixed(0)} kWh ciepła (zakres ΔT 25 K) i przyjmuje przez cały rok każdą nadwyżkę, która nie trafi do magazynu energii.` : 'Bez bufora z wodą: nadwyżka grzeje tylko zasobnik CWU' + (h.mats ? ' i maty (dom jako magazyn).' : '.')) + (h.mats ? ` Maty ${h.useBuf ? 'mają pierwszeństwo w sezonie grzewczym' : 'pracują w sezonie grzewczym'}: dom przegrzany o ${h.overheat} K magazynuje ok. ${(h.massK * h.overheat).toFixed(0)} kWh (ok. 0,05 kWh/K na m²).` : '') + ' Grzanie bierze tylko prawdziwą nadwyżkę z paneli, nie rozładowuje magazynu energii.';
  const capexNote = cx => `Razem do nakładu: ${cx.total.toLocaleString('pl-PL')} zł (bufor ${cx.buf.toLocaleString('pl-PL')} + sprzęt ${cx.equip.toLocaleString('pl-PL')} + montaż ${cx.install.toLocaleString('pl-PL')}). Dodaje się do nakładu na fotowoltaikę w zwrocie „prąd + ogrzewanie”.` + (cx.equip === 0 ? ' Uwaga: koszt grzałki / pompy / mat to 0 zł — jeśli ich jeszcze nie masz, wpisz go, bo inaczej zwrot będzie zbyt optymistyczny.' : '');
  const step = (n, title, sub, body, id) => `<section class="hstep"${id ? ` id="${id}"` : ''}><header><span class="hn">${n}</span><div><h4>${title}</h4>${sub ? `<p class="hsub">${sub}</p>` : ''}</div></header>${body}</section>`;
  /* opcja z checkboxem: nagłówek, krótki opis i pola widoczne tylko po włączeniu */
  const opt = (id, on, title, desc, fields) => `<div class="hopt${on ? ' on' : ''}"><label class="check"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span><b>${title}</b><small>${desc}</small></span></label>${on && fields ? `<div class="heat-grid">${fields}</div>` : ''}</div>`;
  const flowStrip = h => {
    const chips = [['Nadwyżka z paneli', 1, 'sun'], ['Zasobnik CWU', 1, ''], ['Maty / dom', h.mats, ''], ['Bufor z wodą', h.useBuf, ''], ['Kocioł dopala resztę', 1, 'boil']];
    return `<div class="hflow" aria-label="Droga nadwyżki z paneli">${chips.map(([t, on, cl], i) => `${i ? '<i>→</i>' : ''}<span class="${cl}${on ? '' : ' off'}">${t}</span>`).join('')}</div>`;
  };
  function renderInputs() {
    const el = $('heatCard'); if (!el) return;
    const h = H();
    const head = `<div class="heat-head"><div><h3>Ogrzewanie i ciepła woda <span class="heat-test">WERSJA TESTOWA</span></h3><p class="hint">Opcjonalnie: sprawdź, ile opału (węgla, drewna) zastąpisz nadwyżką prądu z paneli, która dziś by przepadła. Wynik pojawi się w kroku „Wynik”.</p></div>
      <label class="check heat-switch"><input type="checkbox" id="heatOn" ${h.on ? 'checked' : ''}> <b>Policz oszczędność na ogrzewaniu</b></label></div>`;
    if (!h.on) { el.innerHTML = head; return; }
    const cx = Heating.capex(h);
    const fuelFields = h.src === 'fuel'
      ? `<div class="heat-grid two"><div class="hfuel"><b>Węgiel</b>${num('coalT', 'Zużycie (t / rok)', 0.1)}${num('coalPrice', 'Cena (zł / t)', 50)}</div><div class="hfuel"><b>Drewno</b>${num('woodM3', 'Zużycie (m³ przestrz. / rok)', 0.5)}${num('woodPrice', 'Cena (zł / m³)', 10)}</div></div>`
      : `<div class="heat-grid">${num('area', 'Powierzchnia ogrzewana (m²)', 5)}<div class="field"><label>Standard budynku</label>${seg('std', [[200, 'stary 200'], [120, 'średni 120'], [70, 'nowy 70']])}<small class="fh">zapotrzebowanie w kWh/m² rocznie</small></div><div class="field"><label>Czym ogrzewasz</label>${seg('fuelType', [['coal', 'węgiel'], ['wood', 'drewno']])}</div>${h.fuelType === 'coal' ? num('coalPrice', 'Cena węgla (zł / t)', 50) : num('woodPrice', 'Cena drewna (zł / m³)', 10)}</div>`;
    const s1 = step(1, 'Ile ciepła zużywasz dziś', 'Z tego wyliczamy, ile opału można zastąpić. Dokładniejsza jest opcja ze zużyciem opału.',
      `${seg('src', [['fuel', 'Znam roczne zużycie opału'], ['area', 'Znam tylko metraż domu']])}${fuelFields}<div class="heat-grid">${num('eta', 'Sprawność kotła (%)', 1, 'kocioł na paliwo stałe zwykle 60–75%')}</div>`);
    const s2 = step(2, 'Ciepła woda użytkowa (CWU)', 'Ciepła woda to najłatwiejszy odbiorca nadwyżki — pobiera ją przez cały rok.',
      `<div class="heat-grid">${num('persons', 'Liczba domowników', 1, 'ok. 1,25 kWh ciepła na osobę dziennie')}</div><label class="check"><input type="checkbox" id="heatSummer" ${h.summerBurn ? 'checked' : ''}><span>Latem też palę w kotle na ciepłą wodę<small>odznacz, jeśli latem wodę grzejesz inaczej — wtedy latem nie ma czego zastępować</small></span></label>`);
    const s3 = step(3, 'Co przyjmie nadwyżkę z paneli', 'Nadwyżka trafia po kolei: zasobnik CWU → maty (w sezonie grzewczym) → bufor z wodą (cały rok). Włącz to, co masz lub planujesz.',
      `${flowStrip(h)}
       ${opt('heatMats', h.mats, 'Maty grzewcze w pomieszczeniach', 'dogrzewają dom ponad normę (dom jest magazynem ciepła); działają tylko w sezonie grzewczym, ze sprawnością 1:1', num('massK', 'Pojemność cieplna domu (kWh/K)', 0.5, 'ok. 0,05 kWh/K na m²') + num('overheat', 'Dopuszczalne przegrzanie (K)', 0.5, 'o ile wolno dogrzać dom ponad normę'))}
       ${opt('heatUseBuf', h.useBuf, 'Bufor z wodą', 'zbiornik na ciepło: przyjmuje każdą resztę nadwyżki przez cały rok i oddaje ją na CWU i ogrzewanie', num('bufL', 'Pojemność bufora (litry)', 50, 'ok. ' + Heating.bufCap(h).toFixed(0) + ' kWh ciepła'))}
       <div class="hpower"><div class="field"><label>Czym grzejemy wodę (zasobnik CWU i bufor)</label>${seg('el', [['heater', 'Grzałka elektryczna (COP 1)'], ['hp', 'Pompa ciepła (COP 2–4)']])}</div><div class="heat-grid">${num('kw', 'Łączna moc grzania (kW)', 0.5, 'moc elektryczna grzałki / pompy / mat')}</div></div>
       <p class="heat-note" id="heatCap">${capNote(h)}</p>`);
    const s4 = step(4, 'Koszty inwestycji i ceny opału', 'Nakład na ogrzewanie dodaje się do nakładu na fotowoltaikę, żeby zwrot był realistyczny.',
      `${h.useBuf ? `<label class="check"><input type="checkbox" id="heatHasBuf" ${h.hasBuf ? 'checked' : ''}><span>Mam już bufor z wodą<small>nie doliczaj jego kosztu</small></span></label>` : ''}
       <div class="heat-grid">${h.hasBuf || !h.useBuf ? '' : num('bufCost', 'Bufor z wodą (zł)', 100, 'puste = szacunek ' + cx.bufAuto.toLocaleString('pl-PL') + ' zł', cx.bufAuto)}${num('newCost', 'Grzałka / pompa ciepła / maty (zł)', 500, 'sprzęt grzewczy — wpisz, żeby zwrot był uczciwy')}${num('installCost', 'Montaż i instalacja (zł)', 500, 'hydraulika, elektryka, podłączenia')}${num('fuelGrowth', 'Wzrost cen opału (% / rok)', 0.5, 'liczony osobno od cen prądu')}</div>
       <p class="heat-note" id="heatCapex">${capexNote(cx)}</p>`);
    const adv = `<details class="hadv"><summary>Założenia zaawansowane</summary>
        <div class="heat-grid" style="margin-top:12px">${num('partial', 'Oszczędność przy częściowym pokryciu doby (%)', 5, 'kocioł nie moduluje mocy')}${num('sell', 'Wartość nadwyżki prądu (zł/kWh)', 0.05, '0 przy zero-export')}</div>
        <p class="heat-note">Kocioł na paliwo stałe nie moduluje mocy. Gdy prąd pokrywa mniej niż 85% zapotrzebowania doby, liczymy tylko część (domyślnie 75%) dostarczonego ciepła jako zaoszczędzony opał. Od 85% do 100% pokrycia oszczędność rośnie płynnie do pełnej (kocioł niepalony).</p></details>`;
    el.innerHTML = head + `<div class="heat-body">${s1}${s2}${s3}${s4}${adv}</div>`;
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
    if (!h.on || !last || !last.r.rows) { el.hidden = true; el.innerHTML = ''; const hs0 = $('heatSim'); if (hs0) hs0.hidden = true; return; }
    el.hidden = false;
    const hs = Heating.simulate(last.r.rows, h, outTemp), fe = Heating.finance(last.e, last.fin, hs, h), ef = last.fin, off = c.mode === 'off';
    const cxp = Heating.capex(h);
    last.heat = { hs, fe, id: ++hid }; const hsEl = $('heatSim'); if (hsEl) hsEl.hidden = false; pk = '';
    const pb = x => x.payback === null ? 'powyżej horyzontu' : x.payback === 0 ? 'od razu' : dec(x.payback) + ' lat';
    const bothAnnual = fe.annual, elAnnual = ef.annual;
    const coverWin = hs.months.filter((m, i) => [10, 11, 0, 1].includes(i)).reduce((a, m) => ({ d: a.d + m.demand, v: a.v + m.dSpace + m.dCwu }), { d: 0, v: 0 });
    const winterCover = coverWin.d > 0 ? coverWin.v / coverWin.d : 0;
    const warns = [];
    if (hs.warnFuelLow) warns.push('Podane zużycie opału jest mniejsze niż samo zapotrzebowanie na ciepłą wodę — sprawdź dane.');
    if (hs.fuelKwh <= 0) warns.push('Wpisz zużycie opału (lub metraż), żeby policzyć oszczędność.');
    if (!(hs.bufCap > 0) && !h.mats) warns.push('Bez bufora i bez mat grzanie działa tylko w godzinach nadwyżki z paneli (zasobnik CWU) — oszczędność będzie mała.');
    else if (!(hs.bufCap > 0)) warns.push('Bez bufora z wodą ciepło z nadwyżki trafia tylko do ciepłej wody i mat (dom jako magazyn, w sezonie grzewczym). Latem poza CWU nadwyżka przepada.');
    const leadText = fe.invest > 0 ? `Z ogrzewaniem oszczędzasz <b>${money(bothAnnual)}</b> rocznie zamiast <b>${money(elAnnual)}</b>, a zwrot to <b>${pb(fe)}</b>${ef.valid ? ' zamiast ' + pb(ef) : ''}. Ogrzewanie samo daje ok. <b>${money(hs.net)}</b> rocznie za nakład <b>${money(cxp.total)}</b>.` : '';
    el.innerHTML = `<div class="card-top"><div><h3>Ogrzewanie i ciepła woda <span class="heat-test">WERSJA TESTOWA</span></h3><p class="hint">Nadwyżka z paneli, która inaczej by przepadła, grzeje wodę i bufor ciepła. Porównanie: sam prąd kontra prąd + ogrzewanie.</p></div></div>
      ${warns.map(w => `<div class="alert warn">${esc(w)}</div>`).join('')}
      <p class="heat-lead">${leadText}</p>
      <table class="heat-cmp"><thead><tr><th></th><th>Sam prąd</th><th>Prąd + ogrzewanie</th></tr></thead><tbody>
        <tr><td>Oszczędność roczna (rok 1)</td><td>${money(elAnnual)}</td><td class="hi">${money(bothAnnual)}</td></tr>
        <tr><td>Nakład</td><td>${money(ef.invest)}</td><td>${money(fe.invest)}<br><small class="fh">w tym ogrzewanie ${money(cxp.total)}: bufor ${money(cxp.buf)}, sprzęt ${money(cxp.equip)}, montaż ${money(cxp.install)}</small></td></tr>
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


  /* ---------- Bufor w symulacji na żywo ---------- */
  const fk = v => (Math.abs(v) < .005 ? '0' : Math.abs(v) < 10 ? v.toFixed(1) : Math.round(v).toString()).replace('.', ',');
  let pk = '', built = false;
  function buildPanel() {
    const el = $('heatSim'); if (!el) return;
    el.innerHTML = `<div class="hs-head"><b id="hsTitle">Bufor ciepła</b><span id="hsBoiler" class="hs-boiler"></span></div>
      <div class="hs-body"><svg class="hs-tank" viewBox="0 0 80 130" role="img" aria-label="Poziom naładowania bufora ciepła">
        <defs><linearGradient id="hsG" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#f0a63b"/><stop offset="1" stop-color="#e0584a"/></linearGradient></defs>
        <rect x="14" y="8" width="52" height="114" rx="14" fill="none" stroke="#2a5d6b" stroke-width="3"/>
        <clipPath id="hsC"><rect x="16.5" y="10.5" width="47" height="109" rx="12"/></clipPath>
        <rect id="hsFill" x="16" y="119" width="48" height="0" fill="url(#hsG)" clip-path="url(#hsC)"/>
        <text id="hsPct" x="40" y="70" text-anchor="middle" font-size="17" font-weight="800" fill="#151515" stroke="#fff" stroke-width="3" paint-order="stroke">0%</text></svg>
        <div class="hs-rows" id="hsRows"></div></div>
      <svg id="hsLine" class="hs-line" viewBox="0 0 300 54" preserveAspectRatio="none" role="img" aria-label="Poziom bufora w ciągu doby"></svg>`;
    built = true;
  }
  function lineFor(hs, i0, n, day) {
    const HR = hs.hourly, useB = hs.bufCap > 0, cap = (useB ? hs.bufCap : hs.matsCap) || 1, A = useB ? HR.buf : HR.bld, X = k => 300 * k / n, Y = v => 50 - 46 * Math.min(1, v / cap);
    let pts = '', ins = '';
    for (let k = 0; k < n; k++) { pts += `${(X(k) + 150 / n).toFixed(1)},${Y(A[i0 + k]).toFixed(1)} `; const e = HR.eC[i0 + k] + HR.eS[i0 + k]; if (e > 0) ins += `<rect x="${X(k).toFixed(1)}" y="50" width="${(300 / n).toFixed(1)}" height="${(3 + Math.min(1, e / Math.max(.5, c.heat.kw)) * 0).toFixed(1)}" fill="#f0a63b"/>`; }
    return `<polyline points="${pts}" fill="none" stroke="#e0584a" stroke-width="2"/>${ins}<line id="hsHead" x1="0" x2="0" y1="0" y2="54" stroke="#2a5d6b" stroke-width="1.5"/>`;
  }
  /* stan do sceny i znacznika: poziom bufora, przepływ prądu na grzanie (kW) w danej chwili */
  function sceneState(P, rows) {
    if (!c.heat || !c.heat.on || !last || !last.heat || !rows || !rows.length) return null;
    const hs = last.heat.hs, di = hs.dayMap[rows[0].d], useB = hs.bufCap > 0; if (!di || !(useB || hs.matsCap > 0)) return null;
    const HR = hs.hourly, A = useB ? HR.buf : HR.bld, cap = useB ? hs.bufCap : hs.matsCap, i = Math.min(rows.length - 1, Math.floor(P)), fr = P - i, g = di.i0 + i, prev = g > 0 ? A[g - 1] : 0, lvl = prev + (A[g] - prev) * fr;
    return { pct: Math.min(100, 100 * lvl / cap), lvl, cap, flow: HR.eC[g] + HR.eS[g], mats: !useB };
  }
  function dayHeat(rows) {
    if (!c.heat || !c.heat.on || !last || !last.heat || !rows || !rows.length) return 0;
    const hs = last.heat.hs, di = hs.dayMap[rows[0].d]; if (!di) return 0;
    let t = 0; for (let k = 0; k < rows.length; k++) t += hs.hourly.eC[di.i0 + k] + hs.hourly.eS[di.i0 + k]; return t;
  }
  function tick() {
    requestAnimationFrame(tick);
    const el = $('heatSim'); if (!el || el.hidden || !last || !last.heat || typeof Sim === 'undefined') return;
    const rows = Sim.rows; if (!rows || !rows.length) return;
    const hs = last.heat.hs, h = c.heat, d = rows[0].d, di = hs.dayMap[d]; if (!di) return;
    const P = Sim.pos, i = Math.min(rows.length - 1, Math.floor(P)), fr = P - i, g = di.i0 + i, HR = hs.hourly;
    const key = [d, P.toFixed(2), g, h.el, h.kw, h.bufL, h.useBuf, h.mats, h.massK, h.overheat].join('|'); if (key === pk) return; pk = key;
    if (!built) buildPanel();
    const useB = hs.bufCap > 0, cap = useB ? hs.bufCap : hs.matsCap, A = useB ? HR.buf : HR.bld, prev = g > 0 ? A[g - 1] : 0, lvl = prev + (A[g] - prev) * fr, pct = cap > 0 ? Math.min(1, lvl / cap) : 0;
    const eIn = HR.eC[g] + HR.eS[g], heatIn = HR.eS[g] * Heating.cop(h.el, Number.isFinite(rows[i].temp) ? rows[i].temp : outTemp(rows[i])), spill = HR.spill[g];
    $('hsTitle').textContent = useB ? 'Bufor ciepła (woda)' : 'Maty (ciepło w murach)';
    $('hsFill').setAttribute('y', 119 - 109 * pct); $('hsFill').setAttribute('height', 109 * pct); $('hsPct').textContent = Math.round(pct * 100) + '%';
    
    const ln = $('hsLine'); if (ln.dataset.k !== d + '|' + last.heat.id) { ln.innerHTML = lineFor(hs, di.i0, rows.length, d); ln.dataset.k = d + '|' + last.heat.id; }
    const hd = ln.querySelector('#hsHead'); if (hd) { const x = 300 * P / rows.length; hd.setAttribute('x1', x); hd.setAttribute('x2', x); }
    const r = (a, b, cls) => `<div class="hs-r${cls ? ' ' + cls : ''}"><span>${a}</span><b>${b}</b></div>`;
    $('hsRows').innerHTML =
      r('Nadwyżka z paneli (dziś by przepadła)', fk(spill) + ' kW') +
      r('→ grzanie (CWU, maty, bufor)', fk(eIn) + ' kW elektr.', eIn > .01 ? 'on' : '') +
      (hs.mats ? r('   w tym maty (ciepło w murach)', `${fk(HR.eM[g])} kW · ${fk(HR.bld[g])} / ${fk(hs.matsCap)} kWh`) : '') +
      (useB ? r('Ciepło w buforze z wodą', `${fk(lvl)} / ${fk(cap)} kWh`) : '') +
      r('→ ogrzewanie domu', fk(HR.dS[g]) + ' kW', HR.dS[g] > .01 ? 'on' : '') +
      r('→ ciepła woda (CWU)', fk(HR.dC[g]) + ' kW') + (HR.cw[g] + HR.sp[g] > 0 ? r('Zapotrzebowanie domu na ciepło', fk(HR.sp[g] + HR.cw[g]) + ' kW') : '');
    const b = $('hsBoiler');
    b.textContent = !di.dem ? 'Kocioł: bez zapotrzebowania' : di.noFire ? 'Kocioł: dziś nie pali (prąd pokrył ' + Math.round(di.f * 100) + '%)' : 'Kocioł: dopala resztę (prąd pokrył ' + Math.round(di.f * 100) + '% ciepła tej doby)';
    b.className = 'hs-boiler' + (di.noFire ? ' off' : '');
  }

  /* zwrot z uwzględnieniem ogrzewania — do oceny zestawu (kafelki wyniku i panel boczny) */
  function summary() {
    if (!c.heat || !c.heat.on || !last || !last.heat || !last.fin.valid) return null;
    const { hs, fe } = last.heat; return { pb: fe.payback, annual: fe.annual, npv: fe.npv, invest: fe.invest, heatNet: hs.net };
  }
  function init() {
    document.addEventListener('input', e => {
      const t = e.target, k = t.dataset && t.dataset.h; if (!k || !c.heat) return;
      if (t.type === 'number') { if (k === 'bufCost' && t.value === '') { c.heat.bufCost = null; const cn0 = $('heatCapex'); if (cn0) cn0.textContent = capexNote(Heating.capex(c.heat)); schedule(); return; } if (t.value === '' || !Number.isFinite(t.valueAsNumber)) return; const [a, b] = RANGE[k] || [0, 1e9]; c.heat[k] = Math.max(a, Math.min(b, t.valueAsNumber)); if (k === 'persons') c.heat[k] = Math.round(c.heat[k]); if (['bufL', 'massK', 'overheat'].includes(k)) { const cp = $('heatCap'); if (cp) cp.textContent = capNote(c.heat); }
      { const cn = $('heatCapex'); if (cn) cn.textContent = capexNote(Heating.capex(c.heat)); } schedule(); }
    });
    document.addEventListener('change', e => {
      const t = e.target;
      if (t.id === 'heatOn') { c.heat.on = t.checked; renderInputs(); schedule(); }
      else if (t.id === 'heatHasBuf') { c.heat.hasBuf = t.checked; renderInputs(); schedule(); }
      else if (t.id === 'heatUseBuf') { c.heat.useBuf = t.checked; renderInputs(); schedule(); }
      else if (t.id === 'heatMats') { c.heat.mats = t.checked; renderInputs(); schedule(); }
      else if (t.id === 'heatSummer') { c.heat.summerBurn = t.checked; schedule(); }
      else if (t.dataset && t.dataset.h && t.type === 'number') t.value = c.heat[t.dataset.h] === null ? '' : c.heat[t.dataset.h];
    });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-hs]'); if (!b) return;
      const k = b.dataset.hs, v = b.dataset.v; c.heat[k] = ['std'].includes(k) ? +v : v; renderInputs(); schedule();
    });
    const _rs1 = renderStep1; renderStep1 = function () { _rs1.apply(this, arguments); renderInputs(); };
    const _ra = renderAll; renderAll = function () { renderResult(); _ra.apply(this, arguments); };
    renderInputs(); requestAnimationFrame(tick);
  }
  return { init, renderInputs, renderResult, sceneState, dayHeat, summary };
})();
