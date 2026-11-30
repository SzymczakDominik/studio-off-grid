/* Kontrola zgodności technicznej komponentów (PV ↔ falownik ↔ magazyn ↔ dom) oraz przeliczenie wyboru z katalogu
   na parametry silnika godzinowego. Wymaga: catalog.js (catalog, byId, presets). Działa też w Node (testy). */
'use strict';

const T_HOT = 70; /* temperatura ogniwa w upale [°C] */

const getPanel = c => c.customPanel || byId(catalog.panels, c.panelId);
const getInv = c => c.customInv || byId(catalog.inverters, c.invId);
const getBat = c => c.customBat || byId(catalog.batteries, c.batId);

/* Napięcia łańcucha o długości `len` w trzech warunkach */
function stringVolts(p, len, tMin) {
  const fVocCold = 1 + (p.tcVoc / 100) * (tMin - 25);
  const fVmpHot = 1 + (p.tcVmp / 100) * (T_HOT - 25);
  const fVmpCold = 1 + (p.tcVmp / 100) * (tMin - 25);
  return { vocStc: len * p.voc, vocCold: len * p.voc * fVocCold, vmpStc: len * p.vmp, vmpHot: len * p.vmp * fVmpHot, vmpCold: len * p.vmp * fVmpCold };
}

/* Rozdział paneli na łańcuchy i wejścia MPPT. Zwraca {strings:[len...], mppts:[{strings:[len...]}], errors:[...]} */
function arrange(n, series, inv) {
  const out = { strings: [], mppts: Array.from({ length: Math.max(1, inv.mppt) }, () => ({ strings: [] })), errors: [] };
  if (n <= 0) return out;
  const s = Math.max(1, Math.min(series || n, n));
  const full = Math.floor(n / s), rem = n % s;
  for (let i = 0; i < full; i++) out.strings.push(s);
  if (rem) out.strings.push(rem);
  const m = out.mppts.length, k = Math.max(1, inv.strPerMppt);
  if (out.strings.length > m * k) out.errors.push('overflow');
  /* pełne łańcuchy: po kolei na kolejne wejścia */
  let placed = 0;
  for (let i = 0; i < full; i++) {
    const slot = out.mppts[i % m];
    if (slot.strings.length < k) { slot.strings.push(s); placed++; }
  }
  if (rem) {
    const free = out.mppts.find(x => x.strings.length === 0);
    if (free) free.strings.push(rem);
    else { out.errors.push('mismatch'); const tgt = out.mppts.find(x => x.strings.length < k); if (tgt) tgt.strings.push(rem); }
  }
  /* niedopasowane długości na jednym wejściu */
  for (const x of out.mppts) if (new Set(x.strings).size > 1) { if (!out.errors.includes('mismatch')) out.errors.push('mismatch'); }
  return out;
}

/* Możliwe układy dla N paneli: lista {series, strings, label} */
function layoutOptions(c) {
  const p = getPanel(c), inv = getInv(c), n = c.panels, list = [];
  for (let s = 1; s <= n; s++) {
    const a = arrange(n, s, inv);
    if (a.errors.includes('overflow')) continue;
    const used = a.mppts.filter(x => x.strings.length).length;
    const lens = [...new Set(a.strings)];
    const label = lens.length === 1 ? `${a.strings.length} × ${s}` : `${a.strings.length - 1} × ${s} + 1 × ${n % s}`;
    list.push({ series: s, strings: a.strings.length, used, label: `${label} (${used} ${used === 1 ? 'wejście' : 'wejścia'} MPPT)`, arr: a });
  }
  return list;
}

function pvScore(c, series) {
  const p = getPanel(c), inv = getInv(c), n = c.panels;
  const a = arrange(n, series, inv);
  let err = a.errors.length * 1000, warn = 0, dev = 0;
  if (!inv.mppt) return { err: 1e6, warn: 0, dev: 0 };
  const mid = (inv.mpptMin + inv.mpptMax) / 2;
  for (const x of a.mppts) {
    if (!x.strings.length) continue;
    const L = x.strings[0], v = stringVolts(p, L, c.tMin);
    if (v.vocCold > inv.vdcMax) err += 1000;
    else if (v.vocCold > 0.95 * inv.vdcMax) warn++;
    if (v.vmpHot < inv.mpptMin) { err += 100; }
    if (v.vmpCold > inv.mpptMax) warn++;
    if (x.strings.length * p.isc > inv.iscMax) err += 1000;
    if (x.strings.length * p.imp > inv.impMax) warn++;
    dev += Math.abs(v.vmpStc - mid) / mid;
  }
  const usedM = a.mppts.filter(x => x.strings.length).length;
  return { err, warn, dev: dev / Math.max(1, usedM) - usedM * 0.02 };
}

/* Najlepsza długość łańcucha dla bieżącej liczby paneli */
function autoSeries(c) {
  let best = null;
  for (let s = 1; s <= Math.max(1, c.panels); s++) {
    const sc = pvScore(c, s);
    const key = [sc.err, sc.warn, sc.dev];
    if (!best || key[0] < best.k[0] || (key[0] === best.k[0] && (key[1] < best.k[1] || (key[1] === best.k[1] && key[2] < best.k[2])))) best = { s, k: key };
  }
  return best ? best.s : 1;
}

/* Parametry zespołu bateria + falownik */
function batteryPack(c, inv, bat) {
  const n = Math.max(0, Math.round(c.batCount || 0));
  if (bat.kind === 'none' || n === 0) return { n: 0, kwh: 0, vNom: 0, vMin: 0, vMax: 0, chargeKw: 0, dischargeKw: 0, kind: 'none' };
  const hv = bat.kind === 'HV';
  const vNom = hv ? n * bat.vNom : bat.vNom, vMin = hv ? n * bat.vMin : bat.vMin, vMax = hv ? n * bat.vMax : bat.vMax;
  const cA = hv ? bat.chargeA : n * bat.chargeA, dA = hv ? bat.dischargeA : n * bat.dischargeA;
  return { n, kwh: n * bat.kwh, vNom, vMin, vMax, chargeKw: cA * vNom / 1000, dischargeKw: dA * vNom / 1000, kind: bat.kind };
}

/* Czy magazyn może w ogóle współpracować z falownikiem (twarde warunki) */
function batteryUsable(c) {
  const inv = getInv(c), bat = getBat(c), pk = batteryPack(c, inv, bat);
  if (!pk.n) return { ok: true, why: '', pk };
  if (inv.bat === 'none') return { ok: false, why: 'Falownik nie obsługuje magazynu.', pk };
  if (inv.bat !== bat.kind) return { ok: false, why: `Magazyn ${bat.kind} nie pasuje do falownika na baterie ${inv.bat}.`, pk };
  if (pk.vMin < inv.vbMin || pk.vMax > inv.vbMax) return { ok: false, why: 'Napięcie magazynu poza zakresem falownika.', pk };
  if (inv.maxMods && pk.n > inv.maxMods) return { ok: false, why: 'Za dużo modułów dla tego falownika.', pk };
  return { ok: true, why: '', pk };
}

function dcLimitKw(c, inv, p, arr) {
  let sum = 0;
  for (const x of arr.mppts) {
    if (!x.strings.length) continue;
    const L = x.strings[0], pm = x.strings.reduce((a, l) => a + l, 0) * p.wp / 1000;
    const curLimit = inv.impMax * (L * p.vmp) / 1000;
    sum += Math.min(pm, curLimit);
  }
  return Math.min(inv.maxPvKw || Infinity, sum);
}

/* Ceny orientacyjne z katalogu dla danego zestawu */
function autoCosts(c, p, inv, bat, pk, u) {
  const n = pk.n && u.ok ? pk.n : 0, ins = catalog.install, off = c.mode === 'off', r = {};
  r.pvCost = c.panels * p.price + inv.price;
  r.batCost = n * bat.price;
  r.otherCost = ins.base + ins.perPanel * c.panels + ins.perBatModule * n + (off ? ins.offgridExtra : 0);
  r.replaceCost = Math.round(r.batCost * 0.5 / 100) * 100;
  if (!r.batCost) r.replaceYear = 0;
  return r;
}

function costRefNow(c) { return { panels: c.panels, bat: c.batCount, price: { panel: getPanel(c).price, inv: getInv(c).price, bat: getBat(c).price } }; }

/* Wybór z katalogu → parametry silnika */
function effective(c) {
  const p = getPanel(c), inv = getInv(c), bat = getBat(c), e = { ...c };
  const series = c.series > 0 ? c.series : autoSeries(c);
  const arr = arrange(c.panels, series, inv);
  const off = c.mode === 'off', u = batteryUsable(c), pk = u.pk;
  e.watts = p.wp; e.tempCoef = p.tcP;
  e.loss = Math.round((1 - (1 - c.loss / 100) * (inv.eff / 100)) * 1000) / 10;
  e.standby = inv.standbyW;
  e.inverter = off ? inv.epsKw : inv.acKw;
  e.dcMax = c.panels > 0 ? dcLimitKw(c, inv, p, arr) : 0;
  if (u.ok && pk.n) {
    e.capacity = pk.kwh; e.charge = Math.min(pk.chargeKw, inv.batChargeKw); e.discharge = Math.min(pk.dischargeKw, inv.batDischargeKw);
    e.etaC = bat.etaC; e.etaD = bat.etaD;
  } else { e.capacity = 0; e.charge = 0; e.discharge = 0; }
  const ac = autoCosts(c, p, inv, bat, pk, u);
  if (c.autoCost) { Object.assign(e, ac); if (Number.isFinite(c.otherCostUser)) e.otherCost = c.otherCostUser; if (Number.isFinite(c.replaceCostUser) && e.batCost > 0) e.replaceCost = c.replaceCostUser; }
  else if (c.costRef && c.costRef.panels >= 0 && c.costRef.bat >= 0) {
    /* ręczne ceny dotyczą zestawu z chwili wpisania (costRef) — skalujemy je proporcjonalnie do liczby paneli i modułów */
    const rc = { ...c, panels: c.costRef.panels, batCount: c.costRef.bat, series: 0 }, ru = batteryUsable(rc), a1 = autoCosts(rc, p, inv, bat, ru.pk, ru);
    /* ceny jednostkowe z chwili wpisania ręcznych kosztów: zmiana ceny panelu/falownika/magazynu dolicza się dokładnie o różnicę */
    const rp = c.costRef.price || {}, cat = (list, id, cur) => { const x = list.find(i => i.id === id); return x ? x.price : cur; };
    /* stare zapisy bez cen odniesienia: bazą jest cena wybranego modelu z katalogu (własne parametry liczą się jako zmiana względem niego) */
    const a0 = autoCosts(rc, { ...p, price: rp.panel ?? cat(catalog.panels, c.panelId, p.price) }, { ...inv, price: rp.inv ?? cat(catalog.inverters, c.invId, inv.price) }, { ...bat, price: rp.bat ?? cat(catalog.batteries, c.batId, bat.price) }, ru.pk, ru);
    const sc = (man, x0, x1, d) => (x0 > 0 ? man * x1 / x0 : x1) + d;
    e.pvCost = sc(c.pvCost, a1.pvCost, ac.pvCost, a1.pvCost - a0.pvCost); e.batCost = sc(c.batCost, a1.batCost, ac.batCost, a1.batCost - a0.batCost); e.otherCost = sc(c.otherCost, a1.otherCost, ac.otherCost, 0);
    e.replaceCost = a1.batCost > 0 ? c.replaceCost * ac.batCost / a1.batCost : ac.replaceCost;
    if (!e.batCost) e.replaceYear = 0; else if (!e.replaceYear) e.replaceYear = defaults.replaceYear;
  }
  e._series = series; e._arr = arr;
  return e;
}

const capex = c => { const e = effective(c); return Math.max(0, e.pvCost + e.batCost + e.otherCost - c.grant); };

/* ---------- Kontrole zgodności ---------- */
const LEVEL = { err: 3, warn: 2, info: 1, ok: 0 };
const nf1 = v => (Math.round(v * 10) / 10).toLocaleString('pl-PL');
const nf0 = v => Math.round(v).toLocaleString('pl-PL');

/* ctx (opcjonalnie): {peakKw, avgKw, unmet, sumAllKw, maxSurge:{name,kw}} — z symulacji / listy urządzeń */
function checkCompat(c, ctx = {}) {
  const p = getPanel(c), inv = getInv(c), bat = getBat(c), off = c.mode === 'off';
  const series = c.series > 0 ? c.series : autoSeries(c);
  const arr = arrange(c.panels, series, inv);
  const items = [];
  const add = (level, group, id, title, text, fix, metric) => items.push({ level, group, id, title, text, fix: fix || '', metric: metric || null });
  const kwp = c.panels * p.wp / 1000;

  /* ===== Panele ↔ falownik ===== */
  if (c.panels <= 0) add('err', 'Panele', 'nopv', 'Brak paneli', 'Dodaj co najmniej jeden panel.', 'Zwiększ liczbę paneli.');
  else {
    const used = arr.mppts.filter(x => x.strings.length);
    const worst = (f, pick) => used.reduce((a, x) => pick(a, f(x)), null);
    const vocCold = worst(x => stringVolts(p, x.strings[0], c.tMin).vocCold, (a, v) => a === null ? v : Math.max(a, v));
    const maxSeriesVoc = Math.floor(inv.vdcMax / stringVolts(p, 1, c.tMin).vocCold);
    if (vocCold > inv.vdcMax) add('err', 'Panele', 'voc', 'Za wysokie napięcie zimą',
      `Przy mrozie ${c.tMin} °C napięcie łańcucha wzrośnie do ${nf0(vocCold)} V, a falownik wytrzymuje ${nf0(inv.vdcMax)} V. To może go uszkodzić.`,
      `Skróć łańcuch do maks. ${maxSeriesVoc} paneli w szeregu albo wybierz falownik o wyższym napięciu wejściowym.`, { label: 'Napięcie zimą (Voc)', cur: vocCold, limit: inv.vdcMax, kind: 'max', unit: 'V' });
    else if (vocCold > 0.95 * inv.vdcMax) add('warn', 'Panele', 'voc', 'Napięcie zimą blisko limitu',
      `Zimą napięcie łańcucha dojdzie do ${nf0(vocCold)} V przy limicie ${nf0(inv.vdcMax)} V — zapas poniżej 5%.`, 'Rozważ krótszy łańcuch dla bezpieczeństwa.', { label: 'Napięcie zimą (Voc)', cur: vocCold, limit: inv.vdcMax, kind: 'max', unit: 'V' });
    else add('ok', 'Panele', 'voc', 'Napięcie zimą bezpieczne', `Przy mrozie ${c.tMin} °C: ${nf0(vocCold)} V (limit falownika ${nf0(inv.vdcMax)} V).`, '', { label: 'Napięcie zimą (Voc)', cur: vocCold, limit: inv.vdcMax, kind: 'max', unit: 'V' });

    const vmpHot = worst(x => stringVolts(p, x.strings[0], c.tMin).vmpHot, (a, v) => a === null ? v : Math.min(a, v));
    const vmpStc = worst(x => stringVolts(p, x.strings[0], c.tMin).vmpStc, (a, v) => a === null ? v : Math.min(a, v));
    const minSeriesHot = Math.ceil(inv.mpptMin / stringVolts(p, 1, c.tMin).vmpHot);
    if (vmpStc < inv.mpptMin) add('err', 'Panele', 'mpptmin', 'Zbyt niskie napięcie pracy',
      `Nawet w normalnych warunkach łańcuch daje ${nf0(vmpStc)} V, a falownik zaczyna śledzić moc od ${nf0(inv.mpptMin)} V — nie pobierze energii.`, `Połącz w szereg co najmniej ${minSeriesHot} paneli.`, { label: 'Napięcie pracy (Vmp)', cur: vmpStc, limit: inv.mpptMin, kind: 'min', unit: 'V' });
    else if (vmpHot < inv.mpptMin) add('warn', 'Panele', 'mpptmin', 'W upale napięcie spada poniżej okna MPPT',
      `W upale (ogniwa ${T_HOT} °C) napięcie spadnie do ${nf0(vmpHot)} V, poniżej ${nf0(inv.mpptMin)} V. W najcieplejsze godziny falownik nie wykorzysta panelu w pełni.`, `Dodaj panele do łańcucha (min. ${minSeriesHot} w szeregu).`, { label: 'Napięcie w upale (Vmp)', cur: vmpHot, limit: inv.mpptMin, kind: 'min', unit: 'V' });
    else add('ok', 'Panele', 'mpptmin', 'Napięcie pracy w oknie MPPT', `Nawet w upale ${nf0(vmpHot)} V (min. falownika ${nf0(inv.mpptMin)} V).`, '', { label: 'Napięcie w upale (Vmp)', cur: vmpHot, limit: inv.mpptMin, kind: 'min', unit: 'V' });

    const vmpCold = worst(x => stringVolts(p, x.strings[0], c.tMin).vmpCold, (a, v) => a === null ? v : Math.max(a, v));
    if (vmpCold > inv.mpptMax) add('warn', 'Panele', 'mpptmax', 'Zimą napięcie powyżej okna MPPT', `W mroźne, słoneczne dni napięcie pracy (${nf0(vmpCold)} V) przekroczy górną granicę MPPT ${nf0(inv.mpptMax)} V; część mocy zostanie ucięta.`, 'Skróć łańcuch o jeden panel, jeśli zależy Ci na zimowym uzysku.', { label: 'Napięcie pracy zimą', cur: vmpCold, limit: inv.mpptMax, kind: 'max', unit: 'V' });

    const vocStc = worst(x => stringVolts(p, x.strings[0], c.tMin).vocStc, (a, v) => a === null ? v : Math.min(a, v));
    if (vocStc < inv.startV) add('err', 'Panele', 'start', 'Falownik nie uruchomi się', `Napięcie łańcucha (${nf0(vocStc)} V) jest niższe niż napięcie startu falownika (${nf0(inv.startV)} V).`, 'Dodaj panele do łańcucha.', { label: 'Napięcie startu', cur: vocStc, limit: inv.startV, kind: 'min', unit: 'V' });

    const iscMax = worst(x => x.strings.length * p.isc, (a, v) => a === null ? v : Math.max(a, v));
    if (iscMax > inv.iscMax) add('err', 'Panele', 'isc', 'Za duży prąd zwarciowy wejścia', `Na jednym wejściu MPPT prąd zwarciowy wyniesie ${nf1(iscMax)} A, a falownik dopuszcza ${nf1(inv.iscMax)} A.`, 'Rozdziel łańcuchy na osobne wejścia MPPT albo użyj panelu o mniejszym prądzie.', { label: 'Prąd zwarciowy (Isc)', cur: iscMax, limit: inv.iscMax, kind: 'max', unit: 'A' });
    else add('ok', 'Panele', 'isc', 'Prąd zwarciowy w normie', `${nf1(iscMax)} A na wejście (limit ${nf1(inv.iscMax)} A).`, '', { label: 'Prąd zwarciowy (Isc)', cur: iscMax, limit: inv.iscMax, kind: 'max', unit: 'A' });
    const impMax = worst(x => x.strings.length * p.imp, (a, v) => a === null ? v : Math.max(a, v));
    if (impMax > inv.impMax) add('warn', 'Panele', 'imp', 'Prąd pracy ponad limit wejścia', `Prąd pracy ${nf1(impMax)} A przekracza ${nf1(inv.impMax)} A na wejście. Nadwyżka zostanie ucięta (mniejszy uzysk w pełnym słońcu).`, 'Rozdziel łańcuchy na więcej wejść MPPT.', { label: 'Prąd pracy (Imp)', cur: impMax, limit: inv.impMax, kind: 'max', unit: 'A' });

    if (arr.errors.includes('overflow')) add('err', 'Panele', 'strings', 'Za dużo łańcuchów', `Falownik ma ${inv.mppt} wejść MPPT po ${inv.strPerMppt} łańcuch(ów) — razem ${inv.mppt * inv.strPerMppt}. Przy ${series} panelach w szeregu potrzeba ${arr.strings.length}.`, 'Wydłuż łańcuchy (jeśli napięcie pozwala) lub zmniejsz liczbę paneli.', { label: 'Łańcuchy', cur: arr.strings.length, limit: inv.mppt * inv.strPerMppt, kind: 'max', unit: '' });
    else if (arr.errors.includes('mismatch')) add('err', 'Panele', 'strings', 'Łańcuchy o różnej długości na jednym wejściu', `Przy ${c.panels} panelach i ${series} w szeregu ostatni łańcuch ma ${c.panels % series} paneli. Nie wolno łączyć równolegle łańcuchów o różnej długości.`, 'Zmień układ paneli (np. liczbę dopasuj do wielokrotności długości łańcucha).');
    else add('ok', 'Panele', 'strings', 'Układ łańcuchów poprawny', `${arr.strings.length} ${arr.strings.length === 1 ? 'łańcuch' : 'łańcuchy'} po ${[...new Set(arr.strings)].join('/')} paneli na ${used.length} ${used.length === 1 ? 'wejściu' : 'wejściach'} MPPT.`);

    const dcac = kwp / inv.acKw;
    const dcacMetric = { label: 'Moc paneli / moc falownika', cur: dcac, limit: 1.4, kind: 'max', unit: '×', dec: 2 };
    if (dcac > 1.6) add('warn', 'Panele', 'dcac', 'Panele znacznie przewymiarowane względem falownika', `Moc paneli (${nf1(kwp)} kWp) to ${nf1(dcac)}× moc falownika (${nf1(inv.acKw)} kW). Duża część produkcji zostanie ucięta w słoneczne południa.`, 'Wybierz mocniejszy falownik albo mniej paneli.', dcacMetric);
    else if (dcac > 1.4) add('warn', 'Panele', 'dcac', 'Umiarkowane ucinanie mocy', `Panele ${nf1(kwp)} kWp przy falowniku ${nf1(inv.acKw)} kW (${nf1(dcac)}×). W pełnym słońcu część mocy zostanie ucięta — zwykle akceptowalne.`, '', dcacMetric);
    else if (dcac < 0.7) add('info', 'Panele', 'dcac', 'Falownik większy niż potrzeba', `Panele ${nf1(kwp)} kWp to tylko ${nf1(dcac)}× moc falownika — płacisz za zapas, który się nie wykorzysta.`, 'Mniejszy falownik będzie tańszy.', dcacMetric);
    else add('ok', 'Panele', 'dcac', 'Dobry stosunek paneli do falownika', `${nf1(kwp)} kWp paneli przy ${nf1(inv.acKw)} kW falownika (${nf1(dcac)}×) — optymalny zakres 0,9–1,4.`, '', dcacMetric);

    if (kwp > inv.maxPvKw) add(kwp > inv.maxPvKw * 1.5 ? 'err' : 'warn', 'Panele', 'maxpv', 'Przekroczona maks. moc wejścia PV', `Falownik przyjmie maks. ${nf1(inv.maxPvKw)} kW z paneli, a podłączasz ${nf1(kwp)} kWp. Nadwyżka przepadnie.`, 'Zmniejsz liczbę paneli lub wybierz większy falownik.', { label: 'Moc paneli (DC)', cur: kwp, limit: inv.maxPvKw, kind: 'max', unit: 'kWp' });

    if (c.roofM2 > 0) {
      const area = c.panels * p.w * p.h;
      add(area > c.roofM2 ? 'err' : 'ok', 'Panele', 'roof', area > c.roofM2 ? 'Panele nie zmieszczą się na dachu' : 'Panele mieszczą się na dachu', `Potrzebna powierzchnia ${nf1(area)} m² przy dostępnych ${nf1(c.roofM2)} m².`, area > c.roofM2 ? 'Zmniejsz liczbę paneli lub wybierz mocniejszy panel.' : '', { label: 'Powierzchnia', cur: area, limit: c.roofM2, kind: 'max', unit: 'm²' });
    }
  }

  /* ===== Falownik ↔ tryb pracy ===== */
  if (off) {
    if (inv.type === 'ongrid' || inv.epsKw <= 0) add('err', 'Falownik', 'mode', 'Ten falownik nie działa bez sieci', 'Falownik sieciowy wyłącza się po zaniku napięcia z sieci — nie zasili domu w trybie off-grid.', 'Wybierz falownik hybrydowy z funkcją wyspową lub falownik off-grid.');
    else if (inv.type === 'hybrid') add('info', 'Falownik', 'mode', 'Hybryda pracuje jako wyspa', `W trybie bez sieci falownik hybrydowy da do ${nf1(inv.epsKw)} kW. Sprawdź w karcie katalogowej, czy dopuszcza pracę bez przyłącza do sieci na stałe.`, '');
    else add('ok', 'Falownik', 'mode', 'Falownik przeznaczony do pracy wyspowej', `Moc ciągła ${nf1(inv.epsKw)} kW, chwilowo do ${nf1(inv.surgeKw)} kW.`);
  } else {
    if (!inv.gridTie) add('err', 'Falownik', 'mode', 'Falownik off-grid nie współpracuje z siecią', 'Ten model nie ma synchronizacji z siecią — nie można go przyłączyć do sieci energetycznej (hybryda).', 'Wybierz falownik hybrydowy albo przełącz dom na pełny off-grid.');
    else add('ok', 'Falownik', 'mode', 'Falownik współpracuje z siecią', 'Obsługuje przyłącze do sieci (tryb hybrydowy).');
  }
  if (c.housePhases === 1 && inv.phases === 3) add(off ? 'warn' : 'err', 'Falownik', 'phases', 'Falownik 3-fazowy w domu z przyłączem 1-fazowym', off ? 'Moc będzie dostępna tylko na jednej fazie odbiorników.' : 'Falownik 3-fazowy wymaga przyłącza 3-fazowego.', 'Wybierz falownik 1-fazowy.');
  else if (c.housePhases === 3 && inv.phases === 1) add('warn', 'Falownik', 'phases', 'Falownik 1-fazowy w domu 3-fazowym', 'Falownik zasili (awaryjnie) tylko jedną fazę — odbiorniki 3-fazowe (np. duża pompa ciepła, ładowarka 11 kW) nie zadziałają w trybie awaryjnym.', 'Dla pełnego zasilania awaryjnego wybierz falownik 3-fazowy.');
  else add('ok', 'Falownik', 'phases', 'Liczba faz pasuje do przyłącza', `${inv.phases}-fazowy falownik w domu z przyłączem ${c.housePhases}-fazowym.`);

  /* ===== Magazyn ===== */
  const pk = batteryPack(c, inv, bat);
  if (pk.n === 0) {
    add('info', 'Magazyn', 'nobat', 'Bez magazynu energii', off ? 'W trybie off-grid bez magazynu dom zadziała tylko, gdy świeci słońce.' : 'Wynik dotyczy samej fotowoltaiki — nadwyżki nie da się odsprzedać (zero-export) i przepadają.', off ? 'Dodaj magazyn energii.' : '');
  } else {
    if (inv.bat === 'none') add('err', 'Magazyn', 'batkind', 'Falownik nie obsługuje magazynu', `„${inv.name}” nie ma wejścia na baterię.`, 'Wybierz falownik hybrydowy lub off-grid.');
    else if (inv.bat !== bat.kind) add('err', 'Magazyn', 'batkind', `Niezgodny typ magazynu (${bat.kind} ↔ ${inv.bat})`, `Falownik współpracuje z magazynami ${inv.bat === 'LV' ? 'niskonapięciowymi (ok. 48 V)' : 'wysokonapięciowymi (160–600 V)'}, a wybrano ${bat.kind}.`, `Wybierz magazyn typu ${inv.bat}.`);
    else {
      add('ok', 'Magazyn', 'batkind', 'Typ magazynu pasuje do falownika', `${bat.kind === 'LV' ? 'Niskonapięciowy (48 V)' : 'Wysokonapięciowy'} — zgodnie z wymaganiem falownika.`);
      if (pk.vMin < inv.vbMin || pk.vMax > inv.vbMax) {
        let hint = 'Wybierz inną liczbę modułów.';
        if (bat.kind === 'HV') {
          const nMin = Math.ceil(inv.vbMin / bat.vMin), nMax = Math.floor(inv.vbMax / bat.vMax);
          hint = nMax >= nMin ? `Dla tego falownika potrzeba od ${nMin} do ${nMax} modułów w szeregu.` : 'Ten moduł nie pasuje do okna napięcia falownika.';
        }
        add('err', 'Magazyn', 'batvolt', 'Napięcie magazynu poza zakresem falownika', `Zespół baterii pracuje w zakresie ${nf0(pk.vMin)}–${nf0(pk.vMax)} V, a falownik dopuszcza ${nf0(inv.vbMin)}–${nf0(inv.vbMax)} V.`, hint, { label: 'Napięcie magazynu (max)', cur: pk.vMax, limit: inv.vbMax, kind: 'max', unit: 'V' });
      } else add('ok', 'Magazyn', 'batvolt', 'Napięcie magazynu w zakresie', `Zespół baterii: ${nf0(pk.vMin)}–${nf0(pk.vMax)} V (falownik ${nf0(inv.vbMin)}–${nf0(inv.vbMax)} V).`, '', { label: 'Napięcie magazynu (max)', cur: pk.vMax, limit: inv.vbMax, kind: 'max', unit: 'V' });
      if (inv.maxMods && pk.n > inv.maxMods) add('err', 'Magazyn', 'batmods', 'Za dużo modułów magazynu', `Ten falownik obsługuje maks. ${inv.maxMods} modułów, wybrano ${pk.n}.`, 'Zmniejsz liczbę modułów lub użyj większego modułu.', { label: 'Moduły', cur: pk.n, limit: inv.maxMods, kind: 'max', unit: '' });
      const effCh = Math.min(pk.chargeKw, inv.batChargeKw), effDis = Math.min(pk.dischargeKw, inv.batDischargeKw);
      const limiter = (a, b) => (a <= b ? 'magazyn' : 'falownik');
      const needDis = off ? inv.epsKw : inv.acKw * 0.6;
      if (effDis < needDis * 0.8) add(off ? 'warn' : 'info', 'Magazyn', 'batpower', 'Moc rozładowania ogranicza zasilanie', `Magazyn odda maks. ${nf1(effDis)} kW (ogranicza ${limiter(pk.dischargeKw, inv.batDischargeKw)}), a falownik mógłby ${nf1(off ? inv.epsKw : inv.acKw)} kW. ${off ? 'Gdy włączysz kilka urządzeń naraz, falownik się przeciąży.' : 'Gdy włączysz kilka urządzeń naraz, braki pokryje sieć.'}`, 'Dodaj moduły (zwiększa moc) albo wybierz większy moduł.', { label: 'Moc rozładowania', cur: effDis, limit: needDis, kind: 'min', unit: 'kW' });
      else add('ok', 'Magazyn', 'batpower', 'Moc magazynu wystarczająca', `Rozładowanie do ${nf1(effDis)} kW, ładowanie do ${nf1(effCh)} kW.`, '', { label: 'Moc rozładowania', cur: effDis, limit: needDis, kind: 'min', unit: 'kW' });
      if (kwp > 0 && effCh < kwp * 0.35) add('warn', 'Magazyn', 'batcharge', 'Magazyn ładuje się wolniej niż panele produkują', `Moc ładowania ${nf1(effCh)} kW przy ${nf1(kwp)} kWp paneli — w słoneczne południe część energii nie zmieści się w baterii.`, 'Dodaj moduły magazynu (więcej modułów = większa moc ładowania).', { label: 'Moc ładowania', cur: effCh, limit: kwp * 0.35, kind: 'min', unit: 'kW' });
      const hrs = pk.kwh / inv.acKw;
      if (hrs < 1) add('info', 'Magazyn', 'batsize', 'Mały magazyn względem falownika', `Pełny magazyn (${nf1(pk.kwh)} kWh) wystarczy na ok. ${nf1(hrs)} h pracy falownika z pełną mocą.`, '');
    }
  }

  /* ===== Dom i obciążenie ===== */
  const cap = off ? inv.epsKw : inv.acKw;
  if (ctx.peakKw > 0) {
    const m = { label: 'Szczytowy pobór (godzinowy)', cur: ctx.peakKw, limit: cap, kind: 'max', unit: 'kW' };
    if (ctx.peakKw > cap + 1e-6) add(off ? 'err' : 'warn', 'Dom', 'peak', off ? 'Dom pobiera więcej niż falownik odda' : 'Szczyt zużycia przekracza moc falownika', off ? `W najbardziej obciążonej godzinie dom potrzebuje ${nf1(ctx.peakKw)} kW, a falownik daje ${nf1(cap)} kW. Zasilanie zostanie wyłączone.` : `W szczycie dom potrzebuje ${nf1(ctx.peakKw)} kW (falownik ${nf1(cap)} kW). Nadwyżkę dobierze sieć — bateria nie pomoże.`, off ? 'Wybierz mocniejszy falownik lub ogranicz jednoczesne włączanie urządzeń.' : '', m);
    else add('ok', 'Dom', 'peak', 'Moc falownika pokrywa szczyt zużycia', `Najwyższy godzinowy pobór ${nf1(ctx.peakKw)} kW przy ${nf1(cap)} kW falownika.`, '', m);
  }
  if (ctx.sumAllKw > 0 && ctx.sumAllKw > cap * 1.0) add(off ? 'warn' : 'info', 'Dom', 'sumall', 'Gdyby włączyć wszystko naraz', `Wszystkie urządzenia razem to ${nf1(ctx.sumAllKw)} kW, więcej niż ${nf1(cap)} kW falownika. Nie jest to częste, ale w off-grid trzeba tego pilnować.`, off ? 'Nie włączaj jednocześnie bojlera, kuchenki i pompy ciepła.' : '', { label: 'Suma wszystkich urządzeń', cur: ctx.sumAllKw, limit: cap, kind: 'max', unit: 'kW' });
  if (ctx.maxSurge && ctx.maxSurge.kw > inv.surgeKw && (off || true)) add(off ? 'warn' : 'info', 'Dom', 'surge', 'Prąd rozruchowy silnika', `Rozruch „${ctx.maxSurge.name}” może chwilowo pobrać ok. ${nf1(ctx.maxSurge.kw)} kW (z innymi urządzeniami), falownik wytrzyma ${nf1(inv.surgeKw)} kW przez kilka sekund.`, 'Wybierz falownik z większą przeciążalnością albo soft-start dla tego urządzenia.', { label: 'Rozruch', cur: ctx.maxSurge.kw, limit: inv.surgeKw, kind: 'max', unit: 'kW' });
  if (off && ctx.unmet !== undefined) {
    if (ctx.unmet > 1e-6) add('err', 'Dom', 'unmet', 'W roku zdarzają się braki prądu', `Symulacja pokazuje ${nf0(ctx.unmet)} kWh niedostarczonej energii (${nf0(ctx.defHours || 0)} godzin). Najczęściej zimą.`, 'Zwiększ magazyn i/lub liczbę paneli, albo ogranicz zużycie zimą.');
    else add('ok', 'Dom', 'unmet', 'Zasilanie całoroczne bez braków', 'W symulowanym roku żadna godzina nie została bez prądu. Sprawdź jeszcze kilka lat i szczyty mocy.');
  }

  const counts = { err: 0, warn: 0, info: 0, ok: 0 };
  items.forEach(i => counts[i.level]++);
  items.sort((a, b) => LEVEL[b.level] - LEVEL[a.level]);
  const status = counts.err ? 'bad' : counts.warn ? 'warn' : 'good';
  return { items, counts, status, series, arr, kwp };
}

/* Kontekst do kontroli z listy urządzeń */
function loadContext(c, rSolve) {
  const inv = getInv(c);
  const sumAllKw = (c.baseW + c.devices.reduce((a, d) => a + d.w, 0)) * (c.loadScale > 0 ? c.loadScale : 1) / 1000 + inv.standbyW / 1000;
  let maxSurge = null;
  for (const d of c.devices) {
    const surge = d.surge || 1; if (surge <= 1) continue;
    const kw = (sumAllKw - d.w / 1000 + d.w * surge / 1000) * 0.6; /* założenie: ~60% pozostałych pracuje równolegle */
    const own = d.w * surge / 1000 + 0.3;
    const val = Math.max(own, kw);
    if (!maxSurge || val > maxSurge.kw) maxSurge = { name: d.name, kw: val };
  }
  return { peakKw: rSolve ? rSolve.peakLoad : undefined, sumAllKw, maxSurge, unmet: rSolve ? rSolve.unmet : undefined, defHours: rSolve ? rSolve.defHours : undefined };
}
