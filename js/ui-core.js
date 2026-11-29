/* Rdzeń interfejsu: stan, zapis, dane pogodowe, obliczenia i panel zaawansowany. */
'use strict';
const $ = id => document.getElementById(id);
const nfI = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 }), nfD = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1 }), nfD2 = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 2 });
const f = v => nfI.format(v), dec = v => nfD.format(v), dec2 = v => nfD2.format(v), money = v => f(v) + ' zł', pct = v => f(v * 100) + '%';
const esc = v => String(v).replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
const copy = o => JSON.parse(JSON.stringify(o));
const STORE = 'zakupowiec-offgrid-v2';
const CREDITS = {
  hero: { what: 'Panele słoneczne na dachu, Logan Pass (hero)', who: 'GlacierNPS / National Park Service', lic: 'domena publiczna', url: 'https://commons.wikimedia.org/wiki/File:Solar_Panels_at_Logan_Pass_(51420891744).jpg' },
  monter: { what: 'Montaż paneli na dachu domu', who: 'W.carter', lic: 'CC0', url: 'https://commons.wikimedia.org/wiki/File:Three_men_installing_solar_panels_on_a_house.jpg' },
  domek: { what: 'Domek z panelami słonecznymi', who: 'Steve Hillebrand, U.S. Fish and Wildlife Service', lic: 'domena publiczna', url: 'https://commons.wikimedia.org/wiki/File:Cabin_with_solar_panels.jpg' },
  licznik: { what: 'Licznik energii elektrycznej', who: 'National Institute of Standards and Technology', lic: 'domena publiczna', url: 'https://commons.wikimedia.org/wiki/File:Smart_Meter_(10945291434).jpg' }
};

/* ---------- Schemat pól (zakres → czyszczenie konfiguracji, panel zaawansowany) ---------- */
const schema = {
  instFields: [['tilt', 'Kąt nachylenia paneli (°)', 0, 90, 1], ['azimuth', 'Azymut (°; 0 = południe, −90 = wschód)', -180, 180, 1], ['loss', 'Straty systemu (%)', 0, 60, 1], ['tMin', 'Najniższa temperatura (°C)', -40, 5, 1], ['roofM2', 'Dostępna powierzchnia dachu (m², 0 = bez kontroli)', 0, 2000, 1]],
  batFields: [['socMin', 'Minimalny stan naładowania (%)', 0, 100, 1], ['socMax', 'Maksymalny stan naładowania (%)', 0, 100, 1]],
  loadFields: [['baseW', 'Stałe obciążenie poza listą (W)', 0, 10000, 1]],
  tariffFields: [['tariff', 'Grupa taryfowa', [['G11', 'G11 · całodobowa'], ['G12', 'G12 · dwie strefy'], ['G12w', 'G12w · weekendowa'], ['G13', 'G13 · trzy strefy (przykład)']]], ['fixed', 'Koszty stałe (zł/mies.)', 0, 1000, .01], ['flat', 'Cena G11 (zł/kWh)', 0, 20, .01], ['cheap', 'Strefa tania (zł/kWh)', 0, 20, .01], ['peak', 'Szczyt (zł/kWh)', 0, 20, .01], ['mid', 'Strefa pośrednia (zł/kWh)', 0, 20, .01], ['nightStart', 'Tania noc od (h)', 0, 23, 1], ['nightEnd', 'Tania noc do (h)', 0, 24, 1], ['dayStart', 'Tania w dzień od (h)', 0, 23, 1], ['dayEnd', 'Tania w dzień do (h)', 0, 24, 1], ['morningStart', 'G13 pośrednia od (h)', 0, 23, 1], ['morningEnd', 'G13 pośrednia do (h)', 0, 24, 1], ['winterStart', 'G13 zimą szczyt od (h)', 0, 23, 1], ['winterEnd', 'G13 zimą szczyt do (h)', 0, 24, 1], ['summerStart', 'G13 latem szczyt od (h)', 0, 23, 1], ['summerEnd', 'G13 latem szczyt do (h)', 0, 24, 1]],
  moneyFields: [['pvCost', 'Panele + falownik (zł)', 0, 1e7, 100], ['batCost', 'Magazyn (zł)', 0, 1e7, 100], ['otherCost', 'Montaż i pozostałe (zł)', 0, 1e7, 100], ['grant', 'Dotacja (zł)', 0, 1e7, 100], ['service', 'Serwis (zł/rok)', 0, 1e5, 10], ['priceGrowth', 'Wzrost cen prądu (%/rok)', -20, 50, .1], ['degrade', 'Spadek korzyści (%/rok)', 0, 30, .1], ['discount', 'Stopa dyskontowa (%)', 0, 50, .1], ['horizon', 'Horyzont (lat)', 1, 40, 1], ['replaceYear', 'Rok wymiany magazynu (0 = brak)', 0, 40, 1], ['replaceCost', 'Koszt wymiany (zł)', 0, 1e6, 100]],
  weatherFields: [['lat', 'Szerokość geogr.', -90, 90, .01], ['lon', 'Długość geogr.', -180, 180, .01], ['year', 'Rok historyczny', 2005, new Date().getFullYear() - 1, 1]]
};
const EXTRA = [['panels', 0, 200, 1], ['series', 0, 200, 1], ['batCount', 0, 24, 1], ['loadScale', .05, 20, 0], ['annualTarget', 0, 100000, 0], ['tMin', -40, 5, 1]];
const INTEGERS = ['panels', 'series', 'batCount', 'year', 'horizon', 'replaceYear', 'nightStart', 'nightEnd', 'dayStart', 'dayEnd', 'morningStart', 'morningEnd', 'winterStart', 'winterEnd', 'summerStart', 'summerEnd'];
const CUSTOM_SPECS = {
  panel: { key: 'customPanel', get: getPanel, nums: [['wp', 'Moc (Wp)'], ['voc', 'Voc (V)'], ['vmp', 'Vmp (V)'], ['isc', 'Isc (A)'], ['imp', 'Imp (A)'], ['tcVoc', 'Wsp. Voc (%/°C)'], ['tcVmp', 'Wsp. Vmp (%/°C)'], ['tcP', 'Wsp. mocy (%/°C)'], ['w', 'Długość (m)'], ['h', 'Szerokość (m)'], ['price', 'Cena (zł)']], sels: [] },
  inv: { key: 'customInv', get: getInv, nums: [['acKw', 'Moc AC (kW)'], ['surgeKw', 'Moc chwilowa (kW)'], ['epsKw', 'Moc awaryjna/wyspowa (kW)'], ['phases', 'Liczba faz'], ['mppt', 'Wejścia MPPT'], ['strPerMppt', 'Łańcuchów na wejście'], ['vdcMax', 'Maks. napięcie DC (V)'], ['mpptMin', 'MPPT od (V)'], ['mpptMax', 'MPPT do (V)'], ['startV', 'Napięcie startu (V)'], ['impMax', 'Maks. prąd pracy/wejście (A)'], ['iscMax', 'Maks. Isc/wejście (A)'], ['maxPvKw', 'Maks. moc PV (kW)'], ['vbMin', 'Bateria od (V)'], ['vbMax', 'Bateria do (V)'], ['batChargeKw', 'Maks. ładowanie (kW)'], ['batDischargeKw', 'Maks. rozładowanie (kW)'], ['maxMods', 'Maks. modułów baterii'], ['standbyW', 'Pobór własny (W)'], ['eff', 'Sprawność (%)'], ['price', 'Cena (zł)']], sels: [['bat', 'Typ baterii', [['none', 'brak'], ['LV', 'LV (48 V)'], ['HV', 'HV']]], ['type', 'Typ falownika', [['hybrid', 'hybrydowy'], ['offgrid', 'off-grid'], ['ongrid', 'sieciowy']]], ['gridTie', 'Współpraca z siecią', [[true, 'tak'], [false, 'nie']]]] },
  bat: { key: 'customBat', get: getBat, nums: [['kwh', 'Pojemność nominalna modułu (kWh)'], ['vNom', 'Napięcie nominalne (V)'], ['vMin', 'Napięcie min (V)'], ['vMax', 'Napięcie max (V)'], ['chargeA', 'Maks. prąd ładowania (A)'], ['dischargeA', 'Maks. prąd rozładowania (A)'], ['etaC', 'Sprawność ładowania (%)'], ['etaD', 'Sprawność rozładowania (%)'], ['price', 'Cena (zł)']], sels: [['kind', 'Typ', [['LV', 'LV (równolegle)'], ['HV', 'HV (szeregowo)']]]] }
};

const _nz = v => (Math.round(v * 100) / 100).toLocaleString('pl-PL');
function customName(t, o) {
  if (t === 'panel') return `Własny panel ${_nz(o.wp)} Wp`;
  if (t === 'inv') return `Własny falownik ${_nz(o.acKw)} kW · ${o.phases}-faz.${o.bat === 'none' ? '' : ' · bat. ' + o.bat}`;
  return `Własny magazyn ${_nz(o.kwh)} kWh/moduł (${o.kind})`;
}
const CUSTOM_T = { customPanel: 'panel', customInv: 'inv', customBat: 'bat' };
function cleanCustom(o, spec, base) {
  if (!o || typeof o !== 'object') return null;
  const out = { ...base, id: 'custom', name: '' };
  for (const [k] of spec.nums) { const v = Number(o[k]); if (Number.isFinite(v)) out[k] = Math.max(-100, Math.min(100000, v)); }
  for (const [k, , opts] of spec.sels) if (opts.some(x => x[0] === o[k])) out[k] = o[k];
  out.name = customName(CUSTOM_T[spec.key], out);
  return out;
}

function cleanConfig(o) {
  const v = copy(defaults);
  for (const spec of Object.values(schema).flat()) {
    const [k, , a, b] = spec;
    if (Array.isArray(a)) { if (a.some(x => x[0] === o[k])) v[k] = o[k]; } else if (typeof o[k] === 'number' && Number.isFinite(o[k])) v[k] = clamp(o[k], a, b);
  }
  for (const [k, a, b] of EXTRA) if (typeof o[k] === 'number' && Number.isFinite(o[k])) v[k] = clamp(o[k], a, b);
  for (const k of INTEGERS) v[k] = Math.round(v[k]);
  if (o.mode === 'off' || o.mode === 'hybrid') v.mode = o.mode;
  v.gridCharge = !!o.gridCharge; v.autoCost = o.autoCost === undefined ? true : !!o.autoCost;
  v.costRef = o.costRef && Number.isFinite(+o.costRef.panels) && Number.isFinite(+o.costRef.bat) ? { panels: Math.max(0, +o.costRef.panels), bat: Math.max(0, +o.costRef.bat), price: o.costRef.price && typeof o.costRef.price === 'object' ? ['panel', 'inv', 'bat'].reduce((a, k) => (Number.isFinite(+o.costRef.price[k]) ? (a[k] = +o.costRef.price[k], a) : a), {}) : undefined } : null;
  if (!v.autoCost && !v.costRef) v.costRef = { panels: Math.max(0, Math.round(+o.panels) || 0), bat: Math.max(0, Math.round(+o.batCount) || 0) };
  if (catalog.panels.some(x => x.id === o.panelId)) v.panelId = o.panelId;
  if (catalog.inverters.some(x => x.id === o.invId)) v.invId = o.invId;
  if (catalog.batteries.some(x => x.id === o.batId)) v.batId = o.batId;
  if (o.housePhases === 1 || o.housePhases === 3) v.housePhases = o.housePhases;
  if (profiles[o.profile]) v.profile = o.profile;
  if (cities.some(x => x.id === o.city)) v.city = o.city;
  v.customPanel = cleanCustom(o.customPanel, CUSTOM_SPECS.panel, byId(catalog.panels, v.panelId));
  v.customInv = cleanCustom(o.customInv, CUSTOM_SPECS.inv, byId(catalog.inverters, v.invId));
  v.customBat = cleanCustom(o.customBat, CUSTOM_SPECS.bat, byId(catalog.batteries, v.batId));
  if (Array.isArray(o.devices)) v.devices = o.devices.slice(0, 100).map(d => ({ key: typeof d.key === 'string' ? d.key.slice(0, 20) : undefined, name: String(d.name ?? 'Urządzenie').slice(0, 100), w: clamp(Number(d.w) || 0, 0, 100000), hours: clamp(Number(d.hours) || 0, 0, 24), start: clamp(Math.round(Number(d.start) || 0), 0, 23), days: ['all', 'work', 'weekend'].includes(d.days) ? d.days : 'all', season: ['all', 'winter', 'summer', 'heating'].includes(d.season) ? d.season : 'all', tOn: clamp(Number.isFinite(Number(d.tOn)) && d.tOn !== null && d.tOn !== '' ? Number(d.tOn) : 12, -10, 25), surge: clamp(Number(d.surge) || 1, 1, 10) }));
  else v.devices = copy(defaults.devices);
  if (v.socMax < v.socMin) v.socMax = v.socMin;
  return v;
}

/* ---------- Stan ---------- */
let c = copy(defaults), source = 'demo', weatherMap = null, weatherSignature = '', pvMap = null, pvMeta = '', loadMap = null, loadYear = null, last = null, cacheYear = null, hrsCache = null, timer = null, forecastData = null, busy = false, rawAnnualCache = { key: '', v: 0 };
try { const stored = localStorage.getItem(STORE); if (stored) c = cleanConfig(JSON.parse(stored)); } catch (e) { /* brak localStorage */ }

function hours() { if (cacheYear !== c.year) { hrsCache = hoursFor(c.year); cacheYear = c.year; } return hrsCache; }
const weatherSig = () => [c.lat, c.lon, c.tilt, c.azimuth, c.year].join('|');
function sourceName() { return source === 'demo' ? 'DEMO · dane syntetyczne' : source === 'weather' ? 'Open-Meteo · archiwum' : 'PVGIS · import JSON'; }
function status(s, bad = false) { const el = $('weatherStatus'); el.textContent = s; el.classList.toggle('error', bad); }
function toast(msg, ms = 4200) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), ms); }

function validateSource() {
  if (source === 'weather' && weatherSignature !== weatherSig()) { source = 'demo'; weatherMap = null; status('Zmieniono lokalizację, kąt, azymut lub rok — wróciły dane demonstracyjne. Pobierz dane ponownie.', true); }
  if (source === 'pvgis' && weatherSignature !== weatherSig()) { source = 'demo'; pvMap = null; status('Parametry importu PVGIS zmienione — pobierz nowy plik.', true); }
  if (loadMap && loadYear !== c.year) { loadMap = null; loadYear = null; status('Rok profilu zużycia nie pasuje — użyto urządzeń.', true); }
}
function seriesData() { validateSource(); const h = hours(); return source === 'weather' ? weatherSeries(c, h, weatherMap) : source === 'pvgis' ? pvgisSeries(h, pvMap) : demoData(c, h); }

/* roczne zużycie domu bez skalowania (do suwaka) */
function rawAnnual() {
  const key = JSON.stringify([c.devices, c.baseW, c.year, !!loadMap, c.tMin, source, source === 'weather' ? weatherMap.size : 0]);
  if (rawAnnualCache.key === key) return rawAnnualCache.v;
  const h = hours(); let v;
  if (loadMap) v = h.reduce((a, l) => a + (loadMap.get(l.t) || 0), 0); else v = generateLoad({ ...c, loadScale: 1 }, source === 'weather' ? h.map(l => ({ ...l, temp: (weatherMap.get(l.t) || {}).temp })) : h, null).reduce((a, x) => a + x, 0);
  rawAnnualCache = { key, v }; return v;
}
function applyAnnualTarget() { const raw = rawAnnual(); c.loadScale = loadMap ? 1 : (c.annualTarget > 0 && raw > 0 ? clamp(c.annualTarget / raw, .05, 20) : 1); }

/* ---------- Obliczenia ---------- */
function schedule() { clearTimeout(timer); timer = setTimeout(calculate, 130); }
function calculate() {
  try {
    if (c.socMin > c.socMax) c.socMax = c.socMin;
    validateSource(); applyAnnualTarget();
    const s = seriesData(), loads = generateLoad(c, s, loadMap), e = effective(c);
    const r = solve(e, s, loads);
    const base = solve(e, s, loads, { pv: false, battery: false, off: false }), pvOnly = solve(e, s, loads, { battery: false, off: false });
    const fin = finance(e, r), ctx = loadContext(c, r), comp = checkCompat(c, ctx), m = metrics(c, e, r, base, pvOnly, fin), vd = verdict(c, comp, m, r, fin);
    last = { e, r, base, pvOnly, fin, s, loads, comp, m, vd, ctx };
    try { localStorage.setItem(STORE, JSON.stringify(c)); } catch (err) { /* ignoruj */ }
    renderAll();
  } catch (err) {
    console.error(err);
    $('alerts').innerHTML = `<div class="alert bad">Błąd obliczeń: ${esc(err.message)}</div>`;
  }
}

/* ---------- Pola formularzy (panel zaawansowany + taryfa w kroku 1) ---------- */
function fieldHTML(spec, pre = 'f') {
  const [key, label, a, b, step] = spec;
  const control = Array.isArray(a)
    ? `<select data-key="${key}" id="${pre}-${key}">${a.map(([v, t]) => `<option value="${v}" ${c[key] === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`
    : `<input id="${pre}-${key}" data-key="${key}" type="number" min="${a}" max="${b}" step="${step}" value="${c[key]}" inputmode="decimal">`;
  return `<div class="field" data-k="${key}"><label for="${pre}-${key}">${label}</label>${control}</div>`;
}
const TARIFF_KEYS = ['flat', 'cheap', 'peak', 'mid', 'nightStart', 'nightEnd', 'dayStart', 'dayEnd', 'morningStart', 'morningEnd', 'winterStart', 'winterEnd', 'summerStart', 'summerEnd'];
function tariffShows(k) { return c.tariff === 'G11' ? k === 'flat' : c.tariff === 'G13' ? !['flat', 'nightStart', 'nightEnd', 'dayStart', 'dayEnd'].includes(k) : ['cheap', 'peak', 'nightStart', 'nightEnd', 'dayStart', 'dayEnd'].includes(k); }
function renderTariffStrip() {
  const el = document.getElementById('tariffStrip'); if (!el) return;
  const col = { cheap: '#26d7e5', peak: '#f0a63b', mid: '#9fb3b6', flat: '#c6d6d9' }, nm = { cheap: 'tania', peak: 'szczyt', mid: 'pośrednia', flat: 'całodobowa' };
  el.innerHTML = Array.from({ length: 24 }, (_, h) => { const z = zone(c, { h, w: 2, d: '2023-06-13', m: 6 }); return `<div style="background:${col[z] || col.flat}" title="${h}:00 — ${nm[z] || ''}"></div>`; }).join('');
}
function tariffVisibility() {
  renderTariffStrip();
  document.querySelectorAll('#tariffSimple .field').forEach(el => { const k = el.dataset.k; if (TARIFF_KEYS.includes(k)) el.classList.toggle('hide', !tariffShows(k)); });
}
function renderAdvanced() {
  $('instFields').innerHTML = schema.instFields.map(s => fieldHTML(s, 'a')).join('');
  $('batFields').innerHTML = schema.batFields.map(s => fieldHTML(s, 'a')).join('');
  $('loadFields').innerHTML = schema.loadFields.map(s => fieldHTML(s, 'a')).join('');
  $('moneyFields').innerHTML = schema.moneyFields.map(s => fieldHTML(s, 'a')).join('');
  $('weatherFields').innerHTML = schema.weatherFields.map(s => fieldHTML(s, 'a')).join('');
  document.querySelectorAll('#drawer [data-key="gridCharge"]').forEach(el => el.checked = c.gridCharge);
  document.querySelectorAll('#drawer [data-key="autoCost"]').forEach(el => el.checked = c.autoCost);
  $('presetSel').innerHTML = '<option value="">Dodaj z katalogu…</option>' + Object.values(presets).map(p => `<option value="${p.key}">${esc(p.name)}</option>`).join('');
  renderDevices(); renderCustom(); tariffVisibility(); syncFields();
}
function syncFields() {
  const mr = $('moneyRef'); if (mr) mr.textContent = c.autoCost ? '' : (c.costRef ? `Ręczne ceny dotyczą zestawu: ${c.costRef.panels} paneli i ${c.costRef.bat} modułów magazynu. Zmiana ich liczby przelicza koszty proporcjonalnie.` : 'Ręczne ceny są stałe — nie zależą od liczby paneli i modułów.');
  document.querySelectorAll('[data-key]').forEach(el => {
    if (el === document.activeElement) return;
    const k = el.dataset.key;
    if (el.type === 'checkbox') el.checked = !!c[k]; else if (el.value !== String(c[k]) && c[k] !== undefined) el.value = c[k];
  });
  document.querySelectorAll('#moneyFields input').forEach(el => { if (['pvCost', 'batCost', 'otherCost', 'replaceCost'].includes(el.dataset.key)) { el.disabled = c.autoCost; if (last && c.autoCost) el.value = Math.round(last.e[el.dataset.key]); } });
}
function renderDevices() {
  const fd = (d, i, k, label, min, max, step) => `<div class="field"><label for="d-${i}-${k}">${label}</label><input id="d-${i}-${k}" type="number" min="${min}" max="${max}" step="${step}" data-i="${i}" data-d="${k}" value="${d[k]}"></div>`;
  const sd = (d, i, k, label, opts) => `<div class="field"><label for="d-${i}-${k}">${label}</label><select id="d-${i}-${k}" data-i="${i}" data-d="${k}">${opts.map(([v, t]) => `<option value="${v}" ${d[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
  $('devices').innerHTML = c.devices.map((d, i) => `<div class="device"><div class="device-head"><input aria-label="Nazwa urządzenia ${i + 1}" data-i="${i}" data-d="name" value="${esc(d.name)}"><button aria-label="Usuń urządzenie ${i + 1}" data-remove="${i}" type="button">×</button></div><div class="fields">${fd(d, i, 'w', 'Moc średnia (W)', 0, 100000, 1)}${fd(d, i, 'hours', 'Czas (h/dzień)', 0, 24, .25)}${fd(d, i, 'start', 'Start (h)', 0, 23, 1)}${fd(d, i, 'surge', 'Krotność prądu rozruchu', 1, 10, .5)}${sd(d, i, 'days', 'Dni', [['all', 'Codziennie'], ['work', 'Robocze'], ['weekend', 'Weekend']])}${sd(d, i, 'season', 'Sezon', [['all', 'Cały rok'], ['winter', 'Paź–mar'], ['summer', 'Kwi–wrz'], ['heating', 'Sezon grzewczy (wg temperatury)']])}${d.season === 'heating' ? fd(d, i, 'tOn', 'Ogrzewanie włącza się poniżej (°C)', -10, 25, 1) : ''}</div><div class="device-total" id="dt-${i}"></div></div>`).join('');
}
function customSig() { return [!!c.customPanel, !!c.customInv, !!c.customBat].join(); }
function renderCustom(force) {
  if (!force && document.activeElement && document.activeElement.closest && document.activeElement.closest('.custom-edit')) return;
  [['panel', 'panelu'], ['inv', 'falownika'], ['bat', 'magazynu']].forEach(([t, label]) => {
    const host = document.getElementById('ce-' + t); if (!host) return;
    const spec = CUSTOM_SPECS[t], cur = spec.get(c), isCustom = !!c[spec.key], prevEl = document.getElementById('cb-' + t), wasOpen = !!(prevEl && prevEl.open);
    if (!isCustom) { host.innerHTML = ''; return; }
    const nums = spec.nums.map(([k, l]) => `<div class="field"><label for="cu-${t}-${k}">${l}</label><input id="cu-${t}-${k}" type="number" step="any" data-custom="${t}" data-p="${k}" value="${cur[k]}"></div>`).join('');
    const sels = spec.sels.map(([k, l, opts]) => `<div class="field"><label for="cu-${t}-${k}">${l}</label><select id="cu-${t}-${k}" data-custom="${t}" data-p="${k}" data-sel="1">${opts.map(([v, tx]) => `<option value="${v}" ${String(cur[k]) === String(v) ? 'selected' : ''}>${tx}</option>`).join('')}</select></div>`).join('');
    host.innerHTML = `<details class="custom-block inline" id="cb-${t}"${wasOpen ? ' open' : ''}><summary>Parametry własnego ${label}: <span class="cn">${esc(cur.name)}</span></summary><p class="hint">Wpisz wartości z karty katalogowej — zgodność i wyniki przeliczają się na bieżąco.</p><div class="fields">${nums}${sels}</div><div class="row"><button class="btn tiny" type="button" data-resetcustom="${t}">Wróć do katalogu</button></div></details>`;
  });
  const cp = document.getElementById('customParams');
  if (cp) cp.innerHTML = '<p class="hint">Własny panel, falownik lub magazyn dodasz w kroku „Sprzęt” — wybierz kafelek „＋ Własny…” i wpisz parametry od razu pod nim.</p><button class="btn tiny" type="button" data-goto="s2">Przejdź do wyboru sprzętu →</button>';
}

/* ---------- Dane pogodowe ---------- */
function weatherURL(forecast = false) {
  const base = forecast ? 'https://api.open-meteo.com/v1/forecast' : 'https://archive-api.open-meteo.com/v1/archive';
  const p = new URLSearchParams({ latitude: c.lat, longitude: c.lon, hourly: 'global_tilted_irradiance,temperature_2m', tilt: c.tilt, azimuth: c.azimuth, timezone: 'GMT', timeformat: 'unixtime' });
  if (forecast) p.set('forecast_days', '7'); else { p.set('start_date', (c.year - 1) + '-12-31'); p.set('end_date', (c.year + 1) + '-01-01'); }
  return base + '?' + p;
}
async function fetchWeather(forecast = false) {
  if (busy) return;
  const sig = weatherSig(); busy = true; $('useWeather').disabled = true; status('Pobieranie danych godzinowych z Open-Meteo…');
  try {
    const res = await fetch(weatherURL(forecast), { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw Error('HTTP ' + res.status);
    const j = await res.json(), h = j.hourly;
    if (!h?.time || !h.global_tilted_irradiance || !h.temperature_2m) throw Error('Niepełna odpowiedź API');
    const m = new Map();
    h.time.forEach((t, i) => { const g = h.global_tilted_irradiance[i], temp = h.temperature_2m[i]; if (typeof g === 'number' && typeof temp === 'number') m.set(t * 1000 - H, { gti: Math.max(0, g), temp }); });
    if (sig !== weatherSig()) throw Error('Parametry zmieniono podczas pobierania');
    if (forecast) { forecastData = { m, sig }; renderForecast(); status('Prognoza pobrana. Nie wpływa na analizę roczną.'); }
    else {
      if (hours().some(l => !m.has(l.t))) throw Error('Archiwum nie pokrywa pełnego roku. Wybierz starszy rok w ustawieniach zaawansowanych.');
      weatherMap = m; weatherSignature = sig; source = 'weather'; pvMap = null; status('Pobrano pełny rok z Open-Meteo. Wyniki opierają się teraz na prawdziwej pogodzie.'); calculate();
    }
  } catch (e) { status('Pogoda na żywo chwilowo niedostępna (' + e.message + ') — pokazuję dane demonstracyjne. Kliknij „Odśwież pogodę”, aby spróbować ponownie.', true); }
  finally { busy = false; $('useWeather').disabled = false; if (!forecast && sig !== weatherSig() && source !== 'pvgis') setTimeout(() => fetchWeather(false), 50); }
}
function renderForecast() {
  if (!forecastData || forecastData.sig !== weatherSig()) { $('forecastResult').innerHTML = ''; return; }
  const now = Date.now(), m = {}, e = effective(c);
  for (const [t, v] of forecastData.m) { if (t + H <= now) continue; const l = local(t), cell = v.temp + v.gti * .03, p = Math.min(e.inverter, Math.max(0, v.gti / 1000 * (1 + e.tempCoef / 100 * (cell - 25)) * (1 - e.loss / 100) * pvKW(e))); m[l.d] = (m[l.d] || 0) + p; }
  const vals = Object.values(m), max = Math.max(1, ...vals);
  $('forecastResult').innerHTML = '<h4>Prognozowana produkcja</h4>' + Object.entries(m).map(([d, v]) => `<div class="mrow"><span>${d.slice(5)}</span><span class="barcell"><span style="width:${v / max * 100}%"></span></span><b>${dec(v)} kWh</b></div>`).join('');
}
function parseLoad(text) {
  const m = new Map();
  for (const line of text.trim().replace(/^\ufeff/, '').split(/\r?\n/)) {
    const parts = line.split(line.includes(';') ? ';' : ','); if (parts.length < 2) continue;
    const raw = parts[0].trim(); if (!/(Z|[+-]\d\d:\d\d)$/.test(raw)) continue;
    const t = Date.parse(raw), v = Number(parts[1].trim().replace(',', '.'));
    if (!Number.isFinite(t) || t % H || !Number.isFinite(v) || v < 0) throw Error('Nieprawidłowy wiersz: ' + line.slice(0, 80));
    if (m.has(t)) throw Error('Powtórzony timestamp');
    m.set(t, v);
  }
  if (hours().some(l => !m.has(l.t))) throw Error('CSV musi obejmować wszystkie godziny wybranego roku (ISO UTC, kWh).');
  return m;
}
function parsePVGIS(obj) {
  const rows = obj?.outputs?.hourly; if (!Array.isArray(rows)) throw Error('Nie znaleziono outputs.hourly. Pobierz hourly PV power JSON.');
  const kw = Number(obj?.inputs?.pv_module?.peak_power); if (!Number.isFinite(kw) || kw <= 0) throw Error('Brak poprawnej mocy nominalnej PVGIS w kWp.');
  const map = new Map();
  for (const x of rows) { const mt = String(x.time).match(/^(\d{4})(\d{2})(\d{2}):(\d{2})(\d{2})$/); if (!mt) continue; const t = Date.UTC(+mt[1], +mt[2] - 1, +mt[3], +mt[4]), p = Number(x.P); if (!Number.isFinite(p) || p < 0) throw Error('Niepoprawne P w pliku'); if (map.has(t)) throw Error('Powtórzona godzina PVGIS'); map.set(t, p / 1000 / kw); }
  if (hours().some(l => !map.has(l.t))) throw Error('Plik PVGIS musi obejmować poprzedni i wybrany rok (granica UTC). Użyj przycisku pobierania.');
  return map;
}
function openPVGIS() { const p = new URLSearchParams({ lat: c.lat, lon: c.lon, startyear: c.year - 1, endyear: c.year, pvcalculation: 1, peakpower: 1, loss: c.loss, angle: c.tilt, aspect: c.azimuth, outputformat: 'json', browser: 1 }); window.open('https://re.jrc.ec.europa.eu/api/v5_3/seriescalc?' + p, '_blank', 'noopener'); }

/* ---------- Pliki ---------- */
function download(name, data, type) { const url = URL.createObjectURL(new Blob([data], { type })), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); }
function exportCSV() {
  if (!last) return;
  const keys = ['t', 'd', 'h', 'z', 'house', 'demand', 'pv', 'potential', 'direct', 'chargePV', 'chargeGrid', 'discharge', 'grid', 'unmet', 'spill', 'soc', 'socPct', 'loss', 'cost', 'renewable'];
  const out = keys.join(';') + '\n' + last.r.rows.map(r => keys.map(k => k === 't' ? new Date(r.t).toISOString() : typeof r[k] === 'number' ? r[k].toFixed(5) : r[k]).join(';')).join('\n');
  download('studio-off-grid-bilans-' + c.year + '.csv', '\ufeff' + out, 'text/csv;charset=utf-8');
}
function saveProject() { download('studio-off-grid-projekt.json', JSON.stringify({ version: 2, config: c, source, weatherSignature, weather: source === 'weather' ? [...weatherMap] : null, pvgis: source === 'pvgis' ? [...pvMap] : null, pvMeta, load: loadMap ? [...loadMap] : null, loadYear }), 'application/json'); }
async function importProjectFile(file) {
  const obj = JSON.parse(await file.text());
  if (![1, 2].includes(obj.version) || !obj.config) throw Error('Nieobsługiwany format projektu');
  c = cleanConfig(obj.config); source = 'demo'; weatherMap = pvMap = loadMap = forecastData = null; weatherSignature = String(obj.weatherSignature ?? '');
  if (obj.source === 'weather' && Array.isArray(obj.weather)) { weatherMap = new Map(obj.weather); source = 'weather'; }
  if (obj.source === 'pvgis' && Array.isArray(obj.pvgis)) { pvMap = new Map(obj.pvgis); source = 'pvgis'; pvMeta = String(obj.pvMeta ?? ''); }
  if (Array.isArray(obj.load)) { loadMap = new Map(obj.load); loadYear = obj.loadYear; if (hours().some(l => !Number.isFinite(loadMap.get(l.t)) || loadMap.get(l.t) < 0)) { loadMap = null; loadYear = null; } }
}

/* ---------- Panel zaawansowany ---------- */
function openDrawer(tab) {
  renderAdvanced(); if (tab) showTab(tab);
  $('drawerBack').hidden = false; requestAnimationFrame(() => { $('drawerBack').classList.add('on'); $('drawer').classList.add('on'); }); $('drawer').setAttribute('aria-hidden', 'false'); $('closeAdv').focus();
}
function closeDrawer() { $('drawerBack').classList.remove('on'); $('drawer').classList.remove('on'); $('drawer').setAttribute('aria-hidden', 'true'); setTimeout(() => { $('drawerBack').hidden = true; }, 350); }
function showTab(id) { document.querySelectorAll('#dtabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === id)); document.querySelectorAll('.dsec').forEach(s => s.hidden = s.id !== id); }
