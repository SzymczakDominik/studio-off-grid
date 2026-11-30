/* Testy kontroli zgodności komponentów, doboru z katalogu i wskaźników. Uruchom: node tests/compat.test.cjs */
const fs = require('node:fs'); const vm = require('node:vm'); const assert = require('node:assert/strict'); const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8');
const code = ['engine.js', 'heating.js', 'catalog.js', 'compat.js', 'insights.js'].map(read).join('\n');
const results = vm.runInNewContext(code + String.raw`
const test = []; const check = (n, p) => test.push([n, !!p]);
const base = copy => ({ ...defaults, devices: defaults.devices.map(d => ({ ...d })), ...copy });
const ids = comp => comp.items.filter(i => i.level === 'err').map(i => i.id);
const has = (comp, id, level) => comp.items.some(i => i.id === id && i.level === level);

/* 1. konfiguracja domyślna jest zgodna */
let c = base({}); let comp = checkCompat(c);
check('Domyślny zestaw: brak błędów', comp.counts.err === 0);
check('Domyślny zestaw: auto-układ 2 × 6', comp.series === 6 && comp.arr.strings.length === 2);
let e = effective(c);
check('Efektywna pojemność = 2 × 5,12 kWh', Math.abs(e.capacity - 10.24) < 1e-9);
check('Moc ładowania ograniczona przez falownik', Math.abs(e.charge - 5.1) < 1e-9);
check('Koszty z katalogu > 0', capex(c) > 20000);

/* 2. napięcie: duży panel w zbyt długim łańcuchu */
comp = checkCompat(base({ panelId: 'p600', panels: 10, series: 10 }));
check('Przekroczone Voc zimą → błąd', has(comp, 'voc', 'err'));
let auto = autoSeries(base({ panelId: 'p600', panels: 10 }));
check('Auto-układ unika przekroczenia Voc', !has(checkCompat(base({ panelId: 'p600', panels: 10, series: auto })), 'voc', 'err'));
comp = checkCompat(base({ panels: 2, series: 2 }));
check('Krótki łańcuch: napięcie w upale poniżej MPPT', has(comp, 'mpptmin', 'warn') || has(comp, 'mpptmin', 'err'));

/* 3. prąd i układ łańcuchów */
comp = checkCompat(base({ invId: 'h3', panels: 8, series: 4 }));
check('Dwa łańcuchy na jednym wejściu: Isc ponad limit', has(comp, 'isc', 'err'));
comp = checkCompat(base({ panels: 11, series: 4 }));
check('Różne długości łańcuchów na wejściu → błąd', has(comp, 'strings', 'err'));
comp = checkCompat(base({ panels: 7, series: 4 }));
check('Łańcuch 4+3 na osobnych wejściach → dopuszczalny', !has(comp, 'strings', 'err'));
comp = checkCompat(base({ panels: 30, series: 6 }));
check('Za dużo łańcuchów → błąd', has(comp, 'strings', 'err'));
check('layoutOptions zawiera 6 w szeregu dla 12 paneli', layoutOptions(base({})).some(o => o.series === 6));

/* 4. magazyn ↔ falownik */
comp = checkCompat(base({ batId: 'hv4', batCount: 4 }));
check('Magazyn HV przy falowniku LV → błąd', has(comp, 'batkind', 'err'));
check('Niezgodny magazyn nie działa w symulacji', effective(base({ batId: 'hv4', batCount: 4 })).capacity === 0);
comp = checkCompat(base({ invId: 'h8hv', batId: 'hv4', batCount: 7, housePhases: 3 }));
check('HV: 7 modułów przekracza napięcie falownika', has(comp, 'batvolt', 'err'));
comp = checkCompat(base({ invId: 'h8hv', batId: 'hv4', batCount: 4, housePhases: 3 }));
check('HV: 4 moduły OK', ids(comp).length === 0);
check('Moc HV liczona z napięcia stosu', Math.abs(batteryPack(base({ invId: 'h8hv', batId: 'hv4', batCount: 4 }), getInv({ invId: 'h8hv' }), getBat({ batId: 'hv4' })).dischargeKw - 25 * 4 * 76.8 / 1000) < 1e-9);
comp = checkCompat(base({ invId: 'ong6', batId: 'lv5', batCount: 1 }));
check('Falownik on-grid nie obsługuje magazynu', has(comp, 'batkind', 'err'));
comp = checkCompat(base({ invId: 'h5', batId: 'lv5', batCount: 9 }));
check('Za dużo modułów LV', has(comp, 'batmods', 'err') || has(comp, 'batvolt', 'err'));

/* 5. tryb pracy */
comp = checkCompat(base({ mode: 'off', invId: 'ong6', batId: 'none', batCount: 0 }));
check('Off-grid z falownikiem sieciowym → błąd', has(comp, 'mode', 'err'));
comp = checkCompat(base({ mode: 'hybrid', invId: 'off5' }));
check('Hybryda z falownikiem off-grid → błąd', has(comp, 'mode', 'err'));
check('Off-grid: moc awaryjna EPS użyta w silniku', effective(base({ mode: 'off', invId: 'h5eco' })).inverter === 3);
comp = checkCompat(base({ invId: 'h8hv', batId: 'hv4', batCount: 4, housePhases: 1 }));
check('Falownik 3-fazowy przy przyłączu 1-fazowym (hybryda) → błąd', has(comp, 'phases', 'err'));
comp = checkCompat(base({ invId: 'h5', housePhases: 3 }));
check('Falownik 1-fazowy w domu 3-fazowym → ostrzeżenie', has(comp, 'phases', 'warn'));

/* 6. kontekst z symulacji */
let hrs = hoursFor(2023), s = demoData(c, hrs), loads = generateLoad(c, s, null);
let ee = effective(c), r = solve(ee, s, loads);
let ctx = loadContext(c, r);
comp = checkCompat(c, ctx);
check('Kontekst: szczyt godzinowy pochodzi z symulacji', ctx.peakKw === r.peakLoad && ctx.peakKw > 0);
check('Domyślny zestaw z kontekstem: nadal bez błędów', comp.counts.err === 0);
let offC = base({ mode: 'off', invId: 'off5', panels: 4, series: 0, batId: 'lv5', batCount: 1 });
let offE = effective(offC), offR = solve(offE, s, generateLoad(offC, s, null));
comp = checkCompat(offC, loadContext(offC, offR));
check('Off-grid z za małym zestawem: błąd braku prądu', offR.unmet > 0 && has(comp, 'unmet', 'err'));

/* 7. dcMax i bilans energii z katalogu */
check('dcMax ograniczone przez maks. moc PV falownika', effective(base({ panelId: 'p550', panels: 16, series: 8 })).dcMax <= getInv({ invId: 'h5' }).maxPvKw + 1e-9);
function balance(r) { return Math.abs(r.pv + r.grid + r.unmet - (r.demand + r.spill + r.loss + r.final - r.initial)) < 1e-6; }
check('Bilans energii przy konfiguracji z katalogu', balance(r));
let tight = base({ panelId: 'p550', panels: 16, series: 8 }), te = effective(tight), tr = solve(te, s, generateLoad(tight, s, null));
check('Ucinanie DC liczone jako clipping, bilans zachowany', tr.clip > 0 && balance(tr));
check('Pomiar bez zapisu godzin (record:false) daje te same sumy', (() => { let a = solve(ee, s, loads, { record: false }); return Math.abs(a.grid - r.grid) < 1e-9 && a.rows.length === 0; })());

/* 8. skalowanie zużycia */
let l1 = generateLoad(c, s, null), l2 = generateLoad({ ...c, loadScale: 2 }, s, null);
check('loadScale mnoży zużycie', Math.abs(sum(l2) / sum(l1) - 2) < 1e-9);

/* 9. wskaźniki i werdykt */
let m = metrics(c, ee, r, solve(ee, s, loads, { pv: false, battery: false, off: false }), solve(ee, s, loads, { battery: false, off: false }), finance(ee, r));
check('Wskaźniki w zakresie 0–1', m.selfSuff >= 0 && m.selfSuff <= 1 && m.selfCons >= 0 && m.selfCons <= 1);
check('Rozkład produkcji PV sumuje się do 100%', Math.abs(m.share.direct + m.share.stored + m.share.spill - 1) < 1e-6);
check('Oszczędność dodatnia dla domyślnego zestawu', m.saving > 0);
check('Werdykt: zgodny zestaw nie jest oznaczony jako zły', verdict(c, checkCompat(c), m, r, finance(ee, r)).tone !== 'bad');
check('Werdykt: błędy zgodności → ton zły', verdict(c, checkCompat(base({ panelId: 'p600', panels: 10, series: 10 })), m, r, finance(ee, r)).tone === 'bad');

/* 10. mapa opłacalności */
let cell = evalCell(c, s, loads, 12, 2);
check('Komórka mapy: skończone NPV', Number.isFinite(cell.fin.npv) && cell.errs === 0);
check('Komórka z niezgodnym układem zgłasza błędy', evalCell(base({ invId: 'h3' }), s, loads, 30, 1).errs > 0);
let best = pickBest([cell, { ...cell, n: 4, fin: { ...cell.fin, npv: cell.fin.npv - 1000 } }], false);
check('pickBest wybiera wyższe NPV', best.n === 12);
const man = base({ autoCost: false, pvCost: 15000, batCost: 12000, otherCost: 4000, replaceCost: 6000, batCount: 2, costRef: { panels: 12, bat: 2 } });
const m1 = evalCell(man, s, loads, 12, 1), m4 = evalCell(man, s, loads, 12, 4);
check('Ręczne ceny: nakład rośnie z liczbą modułów magazynu', m4.capex > m1.capex + 1000);
const eM = effective({ ...man, batCount: 4 });
check('Ręczne ceny: effective() skaluje koszt magazynu ×2 przy 4 modułach zamiast 2', Math.abs(eM.batCost - 24000) < 1);
check('Ręczne ceny: bieżący zestaw zachowuje wpisany nakład', Math.abs(evalCell(man, s, loads, 12, 2).capex - (15000 + 12000 + 4000 - (man.grant || 0))) < 1);
const manP = base({ autoCost: false, pvCost: 15000, batCost: 12000, otherCost: 4000, replaceCost: 6000, batCount: 2, costRef: { panels: 12, bat: 2, price: { panel: getPanel(man).price, inv: getInv(man).price, bat: getBat(man).price } } });
const eP = effective({ ...manP, customInv: { ...getInv(manP), id: 'custom', price: getInv(manP).price + 5000 } });
check('Ręczne ceny: wyższa cena falownika podnosi koszt dokładnie o różnicę', Math.abs(eP.pvCost - 20000) < 1);
const eB = effective({ ...manP, customBat: { ...getBat(manP), id: 'custom', price: getBat(manP).price + 1000 } });
check('Ręczne ceny: wyższa cena modułu magazynu podnosi koszt o różnicę × liczba modułów', Math.abs(eB.batCost - 14000) < 1);
test;
`);
for (const [n, p] of results) { console.log((p ? 'PASS ' : 'FAIL ') + n); }
const failed = results.filter(x => !x[1]);
assert.equal(failed.length, 0, 'Niezaliczone: ' + failed.map(x => x[0]).join('; '));
console.log(results.length + ' testów zgodności OK');
