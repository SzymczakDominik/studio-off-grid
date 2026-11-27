/* Wskaźniki zrozumiałe dla laika, werdykt, porady i mapa opłacalności (wyszukiwanie wariantów).
   Wymaga: engine.js, catalog.js, compat.js. */
'use strict';

const _n0 = v => Math.round(v).toLocaleString('pl-PL');
const _n1 = v => (Math.round(v * 10) / 10).toLocaleString('pl-PL');
const _pc = v => Math.round(v * 100) + '%';
const _zl = v => _n0(v) + ' zł';

/* Wskaźniki z jednego przebiegu symulacji */
function metrics(c, e, r, base, pvOnly, fin) {
  const kwp = pvKW(e), off = c.mode === 'off';
  const selfSuff = r.house > 0 ? clamp(r.renewable / r.house, 0, 1) : 0;
  const selfCons = r.pv > 0 ? clamp((r.pv - r.spill) / r.pv, 0, 1) : 0;
  const saving = r.base - r.cost;
  const savingPct = r.base > 0 ? saving / r.base : 0;
  /* koszt własnej kWh: (nakład + serwis + wymiana) / energia z własnej instalacji w horyzoncie */
  let lifeEnergy = 0, lifeCost = fin.invest;
  for (let y = 1; y <= e.horizon; y++) {
    lifeEnergy += r.renewable * Math.pow(1 - e.degrade / 100, y - 1);
    lifeCost += e.service + (e.replaceYear === y && e.capacity > 0 ? e.replaceCost : 0);
  }
  const ownKwh = lifeEnergy > 0 ? lifeCost / lifeEnergy : null;
  const gridKwh = r.grid > 0 ? (r.cost - (off ? 0 : e.fixed * 12)) / r.grid : (rate(e, e.tariff === 'G11' ? 'flat' : 'peak'));
  const avgGridPrice = base.grid > 0 ? (base.base - e.fixed * 12) / base.grid : 0;
  const share = r.pv > 0 ? { direct: r.direct / r.pv, stored: r.chargePV / r.pv, spill: r.spill / r.pv } : { direct: 0, stored: 0, spill: 0 };
  const batBenefit = pvOnly.cost - r.cost;
  return { kwp, selfSuff, selfCons, saving, savingPct, ownKwh, gridKwh, avgGridPrice, share, batBenefit, specificYield: kwp > 0 ? r.pv / kwp : 0, served: r.house ? clamp(1 - r.unmetHouse / r.house, 0, 1) : 1 };
}

/* Werdykt: jedno zdanie + ton + ocena 0–100 */
function verdict(c, comp, m, r, fin) {
  const off = c.mode === 'off';
  const parts = [];
  let tone = 'good', head = '';
  const pb = fin.valid ? fin.payback : null;
  if (comp.counts.err) {
    tone = 'bad'; head = 'Ten zestaw nie jest technicznie zgodny';
    parts.push(`Wykryto ${comp.counts.err} ${comp.counts.err === 1 ? 'błąd' : comp.counts.err < 5 ? 'błędy' : 'błędów'} zgodności — popraw je przed zakupem. Poniższy wynik jest orientacyjny.`);
  } else if (off && r.unmet > 1e-6) {
    tone = 'bad'; head = 'Instalacja nie zapewni prądu przez cały rok';
    parts.push(`Zabraknie ok. ${_n0(r.unmet)} kWh (${_n0(r.defHours)} godzin). Zwiększ magazyn lub liczbę paneli.`);
  } else if (off) {
    tone = comp.counts.warn ? 'ok' : 'good'; head = comp.counts.warn ? 'Pełna autonomia, z uwagami' : 'Pełna autonomia przez cały rok';
  } else if (pb === null && fin.valid) {
    tone = 'warn'; head = 'Zestaw zgodny, ale nie zwraca się w horyzoncie';
  } else if (pb !== null && pb > 13) {
    tone = 'warn'; head = 'Zestaw zgodny, ale zwrot jest długi';
  } else if (pb !== null && pb > 9) {
    tone = 'ok'; head = comp.counts.warn ? 'Zgodny z uwagami, opłacalność umiarkowana' : 'Zestaw zgodny, opłacalność umiarkowana';
  } else {
    tone = comp.counts.warn ? 'ok' : 'good'; head = comp.counts.warn ? 'Zestaw zgodny, z drobnymi uwagami' : 'Zestaw zgodny i dobrze dobrany';
  }
  if (!off || r.unmet <= 1e-6) {
    parts.push(`Pokryje ${_pc(m.selfSuff)} zużycia domu własną energią.`);
    if (fin.valid && m.saving > 0) parts.push(`Rachunek spadnie z ${_zl(r.base)} do ${_zl(r.cost)} rocznie — oszczędzasz ok. ${_zl(m.saving)}.`);
    if (fin.valid && pb !== null && !off) parts.push(`Inwestycja zwróci się po ok. ${_n1(pb)} lat.`);
    else if (fin.valid && pb === null && !off) parts.push('W przyjętym horyzoncie inwestycja się nie zwróci.');
    if (!off && r.pv > 0 && r.spill / r.pv > 0.2) parts.push(`Uwaga: ${_pc(r.spill / r.pv)} produkcji paneli się marnuje — zobacz porady w kroku 4.`);
  }
  let score = 100;
  score -= comp.counts.err * 30 + comp.counts.warn * 6;
  if (off && r.unmet > 1e-6) score -= Math.min(40, r.unmet / Math.max(1, r.house) * 400);
  if (!off && fin.valid) score -= pb === null ? 38 : pb <= 7 ? 0 : pb <= 10 ? 6 : pb <= 13 ? 14 : pb <= 16 ? 26 : 38;
  score -= (1 - m.selfCons) * 20;
  score = clamp(Math.round(score), 0, 100);
  return { tone, head, text: parts.join(' '), score };
}

/* Porady (co poprawić) */
function advice(c, comp, m, r, fin, extra = {}) {
  const out = [], off = c.mode === 'off';
  const add = (level, title, text) => out.push({ level, title, text });
  if (comp.counts.err) add('bad', 'Najpierw napraw błędy zgodności', 'Dopóki sprzęt nie jest zgodny, wyniki finansowe nie mają znaczenia. Szczegóły w panelu „Zgodność”.');
  if (!off && r.pv > 0 && r.spill / r.pv > 0.1) add('warn', `${_pc(r.spill / r.pv)} produkcji PV się marnuje`, 'W trybie bez eksportu nadwyżka, której nie zużyjesz ani nie zmagazynujesz, przepada. Dołożenie magazynu lub przesunięcie zużycia (bojler, pralka) na godziny słoneczne ją wykorzysta.');
  if (r.clip > 0 && r.potential > 0 && r.clip / r.potential > 0.08) add('warn', `Falownik ucina ${_pc(r.clip / r.potential)} możliwej produkcji`, 'Mocniejszy falownik albo mniej paneli na jedno wejście zmniejszy straty w słoneczne południa.');
  if (!off && c.capacity > 0 && fin.valid && m.batBenefit > 0) {
    const pb = e_batCost(c) / m.batBenefit;
    if (pb > 18) add('warn', 'Magazyn zwraca się bardzo wolno', `Sam magazyn obniża rachunek o ok. ${_zl(m.batBenefit)} rocznie, co przy jego koszcie daje zwrot po ok. ${_n0(pb)} lat. Mniejszy magazyn może być rozsądniejszy.`);
    else add('good', 'Magazyn się broni', `Sam magazyn obniża rachunek o ok. ${_zl(m.batBenefit)} rocznie (zwrot ok. ${_n1(pb)} lat).`);
  } else if (!off && c.capacity > 0 && fin.valid && m.batBenefit <= 0) add('warn', 'Magazyn nie obniża rachunku', 'W tej taryfie i profilu zużycia magazyn nie daje dodatkowej oszczędności — pełni głównie rolę zasilania awaryjnego.');
  if (!off && c.capacity === 0 && r.spill / Math.max(1, r.pv) > 0.15) add('info', 'Rozważ magazyn energii', 'Bez magazynu duża część produkcji idzie w nadwyżkę. Zobacz Mapę opłacalności, żeby sprawdzić, ile baterii się opłaca.');
  if (!off && c.tariff === 'G11' && c.capacity > 0) add('info', 'Taryfa dwustrefowa może poprawić wynik', 'Przy magazynie warto sprawdzić G12/G12w i ładowanie z sieci w taniej strefie (porównanie w sekcji „Taryfy”).');
  if (off && r.unmet <= 1e-6) add('good', 'Pełna autonomia w symulowanym roku', 'Pamiętaj: jeden rok to za mało. Zima o 20% słabsza od średniej może już dać braki — sprawdź kilka lat w danych PVGIS.');
  if (off && r.unmet > 1e-6) add('bad', 'Braki prądu — zwykle zimą', 'Zwiększ magazyn i panele, ogranicz zimowe odbiory elastyczne (bojler, pralka) lub rozważ agregat jako rezerwę.');
  if (fin.valid && fin.payback !== null && fin.payback > 13 && !off) add('warn', 'Długi zwrot', 'Zwrot dłuższy niż ~13 lat zbliża się do żywotności elektroniki. Szukaj dotacji lub mniejszego zestawu.');
  if (extra.source === 'demo') add('info', 'Dane demonstracyjne', 'Wynik opiera się o syntetyczną pogodę. Wybierz miasto i wczytaj prawdziwe dane, aby uzyskać wiarygodną prognozę.');
  return out;
}
function e_batCost(c) { return effective(c).batCost || 0; }

/* ---------- Mapa opłacalności ---------- */
function gridAxes(c) {
  const p = getPanel(c);
  const kwps = [2, 3, 4, 5, 6, 8, 10, 12];
  const ns = [...new Set(kwps.map(k => Math.max(2, Math.round(k * 1000 / p.wp))))];
  const bat = getBat(c);
  const bs = bat.kind === 'none' ? [0] : bat.kind === 'HV' ? [0, 3, 4, 5, 6] : bat.kwh > 8 ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5, 6];
  return { ns, bs };
}

/* Ocena jednej komórki: n paneli, b modułów magazynu */
function evalCell(c, s, loads, n, b) {
  const cc = { ...c, panels: n, batCount: b, series: 0 };
  const e = effective(cc);
  if (!c.autoCost) {
    /* ręczne ceny dotyczą bieżącego zestawu — w mapie skalujemy je proporcjonalnie do liczby paneli i modułów magazynu */
    const a0 = effective({ ...c, autoCost: true }), a1 = effective({ ...cc, autoCost: true });
    const sc = (man, x0, x1) => (x0 > 0 ? man * x1 / x0 : x1);
    e.pvCost = sc(c.pvCost, a0.pvCost, a1.pvCost); e.batCost = sc(c.batCost, a0.batCost, a1.batCost); e.otherCost = sc(c.otherCost, a0.otherCost, a1.otherCost);
    e.replaceCost = a0.batCost > 0 ? c.replaceCost * a1.batCost / a0.batCost : a1.replaceCost;
    if (!e.batCost) e.replaceYear = 0; else if (!e.replaceYear) e.replaceYear = a1.replaceYear || c.replaceYear;
  }
  const comp = checkCompat(cc, { sumAllKw: 0 });
  const r = solve(e, s, loads, { record: false });
  const fin = finance(e, r);
  return { n, b, kwp: n * e.watts / 1000, kwh: e.capacity, errs: comp.counts.err, warns: comp.counts.warn, r: { cost: r.cost, base: r.base, unmet: r.unmet, house: r.house, renewable: r.renewable, spill: r.spill, pv: r.pv }, fin: { valid: fin.valid, npv: fin.npv, payback: fin.payback, invest: fin.invest }, capex: fin.invest };
}

function pickBest(cells, off) {
  const ok = cells.filter(x => x.errs === 0);
  if (!ok.length) return null;
  if (off) {
    const full = ok.filter(x => x.r.unmet <= 1e-6);
    if (full.length) return full.reduce((a, x) => (x.capex < a.capex ? x : a));
    return ok.reduce((a, x) => (x.r.unmet < a.r.unmet ? x : a));
  }
  const withFin = ok.filter(x => x.fin.valid);
  return (withFin.length ? withFin : ok).reduce((a, x) => (x.fin.npv > a.fin.npv ? x : a));
}
