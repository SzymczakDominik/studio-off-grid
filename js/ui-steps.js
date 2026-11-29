/* Kroki 1–2: dom i taryfa, wybór sprzętu, panel zgodności z poprawkami jednym kliknięciem, schemat połączeń. */
'use strict';

/* ================= Krok 1 ================= */
const profileKwhCache = {};
function profileKwh(p) {
  const key = p.id + '|' + c.year;
  if (profileKwhCache[key] === undefined) profileKwhCache[key] = generateLoad({ baseW: p.baseW, devices: profileDevices(p), loadScale: 1 }, hours(), null).reduce((a, x) => a + x, 0);
  return profileKwhCache[key];
}
const PROFILE_ICON = { flat: 'flat', house: 'house', heatpump: 'heatpump', heatev: 'heatev', cabin: 'cabin' };

function renderStep1() {
  $('profiles').innerHTML = Object.values(profiles).map(p => `<button type="button" class="profile" data-profile="${p.id}" aria-pressed="false"><span class="pic">${ICON[PROFILE_ICON[p.id]]}</span><b>${p.title}</b><small>${p.who}</small><em>ok. ${f(Math.round(profileKwh(p) / 50) * 50)} kWh/rok</em></button>`).join('');
  $('modes').innerHTML = `
    <button type="button" class="mode" data-mode="hybrid" aria-pressed="false"><span class="m-art"><svg viewBox="0 0 240 96" aria-hidden="true"><defs><linearGradient id="mg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26d7e5" stop-opacity=".22"/><stop offset="1" stop-color="#26d7e5" stop-opacity="0"/></linearGradient></defs><rect width="240" height="96" fill="url(#mg1)"/><path d="M0 82H240" stroke="#26d7e5" stroke-opacity=".35"/><g fill="none" stroke="#26d7e5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M52 22 42 82M52 22 62 82M45 62H59M48 44H56M34 34H70M40 28H64"/><path class="flowl" d="M70 38C104 46 126 44 154 54" stroke-dasharray="4 6"/><path d="M148 54l30-24 30 24M154 54v28h48V54M170 82V66h12v16"/><path d="M150 36l5 7-8 0 5 7" stroke="#7ad07a"/></g></svg></span><span class="m-t"><b>Hybryda — z siecią</b><span class="m-sub">Zostajesz przy sieci. Instalacja obniża rachunek.</span><ul class="m-list"><li>${ICON.ok}Sieć dobiera brakującą energię</li><li>${ICON.ok}Nadwyżek nie odsprzedajesz (zero-export)</li><li>${ICON.ok}Magazyn zmniejsza pobór z sieci</li></ul></span></button>
    <button type="button" class="mode" data-mode="off" aria-pressed="false"><span class="m-art"><svg viewBox="0 0 240 96" aria-hidden="true"><defs><linearGradient id="mg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd76a" stop-opacity=".22"/><stop offset="1" stop-color="#26d7e5" stop-opacity="0"/></linearGradient></defs><rect width="240" height="96" fill="url(#mg2)"/><path d="M0 82H240" stroke="#26d7e5" stroke-opacity=".35"/><g fill="none" stroke="#26d7e5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><g opacity=".4" stroke="#9fb3b6"><path d="M30 30 22 82M30 30 38 82M24 64H36M27 48H33M14 38H46"/></g><path d="M12 24 48 84" stroke="#e0584a" stroke-width="3"/><path d="M92 52l30-22 30 22M98 52v30h48V52M118 82V66h12v16"/><path d="M104 40l16-12 22 14-4 7-24-6z" fill="#26d7e5" fill-opacity=".25"/><path class="flowl" d="M150 70H178" stroke-dasharray="4 6"/><rect x="180" y="58" width="38" height="24" rx="5" stroke="#7ad07a"/><path d="M218 66v8" stroke="#7ad07a"/><path d="M196 62l-5 8h8l-5 8" stroke="#7ad07a"/><circle cx="208" cy="22" r="8" stroke="#ffd76a"/><path d="M208 6v4M208 34v4M192 22h4M220 22h4M197 11l3 3M219 33l3 3M219 11l-3 3M197 33l3-3" stroke="#ffd76a"/></g></svg></span><span class="m-t"><b>Pełny off-grid — bez sieci</b><span class="m-sub">Dom zasilasz sam, przez cały rok.</span><ul class="m-list"><li>${ICON.ok}Liczy się zima i moc chwilowa</li><li>${ICON.ok}Instalacja musi udźwignąć wszystko</li><li>${ICON.ok}Sieć nie jest zapasem</li></ul></span></button>`;
  $('citySel').innerHTML = [...cities].sort((a, b) => a.name.localeCompare(b.name, 'pl')).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
  $('tariffSimple').innerHTML = ['tariff', 'flat', 'cheap', 'peak', 'mid', 'fixed'].map(k => fieldHTML(schema.tariffFields.find(s => s[0] === k), 's')).join('');
  tariffVisibility();
}
function syncStep1() {
  document.querySelectorAll('[data-profile]').forEach(b => { const on = b.dataset.profile === c.profile; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  document.querySelectorAll('[data-mode]').forEach(b => { const on = b.dataset.mode === c.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  document.querySelectorAll('#phasesSeg [data-phases]').forEach(b => b.classList.toggle('on', +b.dataset.phases === c.housePhases));
  if (document.activeElement !== $('citySel')) $('citySel').value = c.city;
  const annual = last ? last.r.house : rawAnnual();
  if (document.activeElement !== $('annualKwh')) $('annualKwh').value = Math.round(annual);
  if (document.activeElement !== $('annualRange')) $('annualRange').value = clamp(Math.round(annual / 100) * 100, 800, 16000);
  const perMonth = annual / 12, bill = last ? last.r.base / 12 : 0;
  $('usageSub').textContent = loadMap ? 'Używasz wgranego profilu godzinowego z licznika (CSV) — suwak nie zmienia zużycia.' : `Czyli średnio ${dec(annual / 365)} kWh na dobę.`;
  const typical = 2800;
  $('usageSide').innerHTML = `<div class="us-row"><span>Miesięcznie</span><b>${f(perMonth)} kWh</b></div><div class="us-row"><span>Rachunek za prąd (bez instalacji)</span><b>${money(bill)}/mies.</b></div><div class="bar" aria-hidden="true"><span style="width:${clamp(annual / (typical * 3) * 100, 4, 100)}%"></span></div><div class="us-row" style="font-size:12.5px;color:var(--muted)"><span>Typowe gospodarstwo domowe w Polsce: ok. ${f(typical)} kWh/rok</span></div>`;
  const real = source !== 'demo';
  $('dataSrc').className = 'datasrc' + (real ? ' real' : '');
  $('dataSrc').innerHTML = `<span class="dot"></span><span>${real ? 'Dane: ' + sourceName() : 'Dane: demonstracyjne (syntetyczna pogoda)'}</span>`;
  $('useDemo').disabled = !real;
  tariffVisibility();
}

function applyProfile(id) {
  const p = profiles[id]; if (!p) return;
  c.profile = id; c.devices = profileDevices(p); c.baseW = p.baseW; c.annualTarget = 0; c.loadScale = 1; c.housePhases = p.phases; loadMap = null; loadYear = null;
  if (id === 'cabin' && c.mode !== 'off') { c.mode = 'off'; ensureInverterForMode(); toast('Domek bez sieci: przełączyłem tryb na pełny off-grid i dobrałem pasujący falownik.'); }
  if (id !== 'cabin' && c.mode === 'off' && false) c.mode = 'hybrid';
  c.series = 0; syncStep1(); schedule();
}
function setMode(m) {
  if (c.mode === m) return;
  c.mode = m; c.series = 0;
  const changed = ensureInverterForMode();
  toast(m === 'off' ? 'Tryb off-grid: sieć odłączona. ' + (changed || 'Sprawdź w kroku 2, czy falownik i magazyn udźwigną dom.') : 'Tryb hybrydowy: sieć jako zapas. ' + (changed || ''));
  schedule();
}
/* gdy falownik nie pasuje do trybu — podmień na pierwszy pasujący (z informacją) */
function ensureInverterForMode() {
  const inv = getInv(c); const bad = c.mode === 'off' ? (inv.type === 'ongrid' || inv.epsKw <= 0) : !inv.gridTie;
  if (!bad) return '';
  const pick = pickInverterFor(c); if (!pick) return '';
  c.invId = pick.id; c.customInv = null; Object.assign(c, harmonizedBattery({ ...c }, true));
  return `Zmieniłem falownik na „${pick.name}”, bo poprzedni nie działa w tym trybie.`;
}
function pickInverterFor(cc, preferId) {
  const ok = catalog.inverters.filter(i => (cc.mode === 'off' ? (i.epsKw > 0 && i.type !== 'ongrid') : i.gridTie && i.type !== 'ongrid') && (cc.housePhases === 3 ? true : i.phases === 1));
  const sameBat = ok.filter(i => i.bat === getBat(cc).kind);
  const pool = (sameBat.length ? sameBat : ok);
  const peak = last ? last.r.peakLoad : 3;
  return pool.find(i => i.id === preferId) || pool.find(i => (cc.mode === 'off' ? i.epsKw : i.acKw) >= peak * 0.9) || pool[pool.length - 1] || null;
}
/* dopasuj magazyn do falownika (typ, liczba modułów) — zwraca zmiany do scalenia z konfiguracją */
function harmonizedBattery(cc, keepKwh) {
  const inv = getInv(cc), cur = getBat(cc), curKwh = cur.kwh * (cc.batCount || 0);
  if (inv.bat === 'none') return { batId: 'none', batCount: 0, customBat: null };
  let bat = cur;
  if (cur.kind !== inv.bat) bat = catalog.batteries.find(b => b.kind === inv.bat);
  let n = cc.batCount > 0 ? cc.batCount : 1;
  if (bat !== cur && keepKwh && curKwh > 0) n = Math.max(1, Math.round(curKwh / bat.kwh));
  if (bat.kind === 'HV') { const nMin = Math.ceil(inv.vbMin / bat.vMin), nMax = Math.floor(inv.vbMax / bat.vMax); n = clamp(n < nMin ? nMin + 1 : n, nMin, Math.max(nMin, nMax)); }
  else n = clamp(n, 1, inv.maxMods || 8);
  return { batId: bat.id, batCount: n, customBat: bat === cur ? cc.customBat : null };
}

/* ================= Krok 2 ================= */
function fitFor(patch) {
  const cc = { ...c, ...patch };
  const comp = checkCompat(cc, last ? last.ctx : {});
  const errs = comp.items.filter(i => i.level === 'err'), warns = comp.items.filter(i => i.level === 'warn');
  return { level: errs.length ? 'err' : warns.length ? 'warn' : 'ok', text: errs.length ? errs[0].title : warns.length ? warns[0].title : 'Pasuje do reszty zestawu', n: errs.length + warns.length };
}
const fitIcon = { ok: ICON.ok, warn: ICON.warn, err: ICON.bad };
const fitHTML = ft => `<span class="fit ${ft.level}">${fitIcon[ft.level]} ${esc(ft.text)}</span>`;
const spec = t => `<span>${t}</span>`;

/* Na liście w kroku Sprzęt pokazujemy po trzy przykłady (reszta katalogu zostaje dla starych zapisów i optymalizacji);
   dodatkowo aktualnie wybrany element z katalogu, żeby zapis z innym zestawem się nie „gubił”. */
function uiList(kind) {
  const ex = { panels: () => ['p415', 'p450', 'p550'], inverters: () => (c.mode === 'off' ? ['off5', 'off8', 'h5'] : ['h3', 'h5', 'h8hv']), batteries: () => ['lv5', 'lv10', 'hv4'] }[kind]();
  const cur = { panels: c.panelId, inverters: c.invId, batteries: c.batId }[kind];
  return catalog[kind].filter(x => ex.includes(x.id) || x.id === cur || (kind === 'batteries' && x.kind === 'none'));
}
function renderStep2() {
  const p = getPanel(c), inv = getInv(c), bat = getBat(c);
  $('panelOpts').innerHTML = uiList('panels').map(x => `<button type="button" class="opt ${c.panelId === x.id && !c.customPanel ? 'on' : ''}" data-panel="${x.id}"><span class="tick" aria-hidden="true">✓</span><b>${x.name}</b><span class="note">${x.note}</span><span class="specs">${spec(x.wp + ' Wp')}${spec('Voc ' + x.voc + ' V')}${spec('Isc ' + x.isc + ' A')}${spec(dec(x.w * x.h) + ' m²')}${spec(f(x.price) + ' zł')}</span>${fitHTML(fitFor({ panelId: x.id, customPanel: null, series: 0 }))}</button>`).join('') + (c.customPanel ? `<button type="button" class="opt on custom" data-editcustom="panel"><span class="tick">✓</span><b>${esc(c.customPanel.name)}</b><span class="note">Twoje parametry — kliknij, aby edytować.</span><span class="specs">${spec(c.customPanel.wp + ' Wp')}${spec('Voc ' + c.customPanel.voc + ' V')}${spec('Isc ' + c.customPanel.isc + ' A')}${spec(f(c.customPanel.price) + ' zł')}</span></button>` : '') + (c.customPanel ? `` : `<button type="button" class="opt new-custom" data-newcustom="panel"><b>＋ Własny panel</b><span class="note">Wpisz parametry panelu z karty katalogowej — zaczniesz od bieżącego wyboru.</span></button>`);
  $('invOpts').innerHTML = uiList('inverters').map(x => `<button type="button" class="opt ${c.invId === x.id && !c.customInv ? 'on' : ''}" data-inv="${x.id}"><span class="tick" aria-hidden="true">✓</span><b>${x.name}</b><span class="note">${x.note}</span><span class="specs">${spec(x.acKw + ' kW')}${spec(x.phases + '-faz.')}${spec(x.bat === 'none' ? 'bez baterii' : 'bat. ' + x.bat)}${spec('MPPT ' + x.mppt + '×' + x.strPerMppt)}${x.gridTie ? '' : spec('bez sieci')}${spec(f(x.price) + ' zł')}</span>${fitHTML(fitFor({ invId: x.id, customInv: null, series: 0 }))}</button>`).join('') + (c.customInv ? `<button type="button" class="opt on custom" data-editcustom="inv"><span class="tick">✓</span><b>${esc(c.customInv.name)}</b><span class="note">Twoje parametry — kliknij, aby edytować.</span><span class="specs">${spec(c.customInv.acKw + ' kW')}${spec(c.customInv.phases + '-faz.')}${spec('MPPT ' + c.customInv.mppt + '×' + c.customInv.strPerMppt)}${spec(f(c.customInv.price) + ' zł')}</span></button>` : '') + (c.customInv ? `` : `<button type="button" class="opt new-custom" data-newcustom="inv"><b>＋ Własny falownik</b><span class="note">Wpisz parametry swojego falownika z karty katalogowej.</span></button>`);
  $('batOpts').innerHTML = uiList('batteries').map(x => `<button type="button" class="opt ${c.batId === x.id && !c.customBat ? 'on' : ''}" data-bat="${x.id}"><span class="tick" aria-hidden="true">✓</span><b>${x.name}</b><span class="note">${x.note}</span>${x.kind === 'none' ? '' : `<span class="specs">${spec(x.kind)}${spec(x.vNom + ' V')}${spec(x.etaC + '% spr.')}${spec(f(x.price) + ' zł')}</span>`}${fitHTML(fitFor({ batId: x.id, customBat: null, batCount: x.kind === 'none' ? 0 : (c.batCount || (x.kind === 'HV' ? 4 : 1)) }))}</button>`).join('') + (c.customBat ? `<button type="button" class="opt on custom" data-editcustom="bat"><span class="tick">✓</span><b>${esc(c.customBat.name)}</b><span class="note">Twoje parametry — kliknij, aby edytować.</span><span class="specs">${spec(c.customBat.kind)}${spec(c.customBat.vNom + ' V')}${spec(f(c.customBat.price) + ' zł')}</span></button>` : '') + (c.customBat ? `` : `<button type="button" class="opt new-custom" data-newcustom="bat"><b>＋ Własny magazyn</b><span class="note">Wpisz parametry swojego magazynu energii z karty katalogowej.</span></button>`);

  const kwp = c.panels * p.wp / 1000;
  $('panelCount').innerHTML = `<button type="button" data-pc="-1" aria-label="Mniej paneli">−</button><output><input type="number" id="panelsIn" min="0" max="200" value="${c.panels}" aria-label="Liczba paneli" style="width:54px;border:0;background:transparent;text-align:center;font:inherit;font-weight:800"><small>${dec(kwp)} kWp · ${dec(c.panels * p.w * p.h)} m²</small></output><button type="button" data-pc="1" aria-label="Więcej paneli">+</button>`;
  const noBat = bat.kind === 'none';
  $('batCount').innerHTML = `<button type="button" data-bc="-1" aria-label="Mniej modułów" ${noBat ? 'disabled' : ''}>−</button><output>${noBat ? '0' : c.batCount}<small>${noBat ? 'bez magazynu' : (c.batCount === 1 ? 'moduł' : 'modułów')}</small></output><button type="button" data-bc="1" aria-label="Więcej modułów" ${noBat ? 'disabled' : ''}>+</button>`;

  const opts = layoutOptions(c), autoS = c.series > 0 ? autoSeries({ ...c, series: 0 }) : last ? last.comp.series : autoSeries(c);
  const autoOpt = opts.find(o => o.series === autoSeries(c)) || opts[0];
  $('layoutSel').innerHTML = `<option value="0">Automatycznie${autoOpt ? ' — ' + autoOpt.label : ''}</option>` + opts.map(o => `<option value="${o.series}" ${c.series === o.series ? 'selected' : ''}>${o.label}</option>`).join('');
  $('layoutSel').value = String(c.series);
  if (!opts.length) $('layoutInfo').textContent = 'Brak układu mieszczącego się w liczbie wejść falownika.'; else $('layoutInfo').textContent = 'Łańcuch = panele połączone szeregowo; napięcia się sumują.';

  const pk = batteryPack(c, inv, bat), e = last ? last.e : effective(c), use = last && e.capacity > 0 ? e.capacity * (c.socMax - c.socMin) / 100 : 0;
  $('packInfo').innerHTML = noBat ? '<span>Sama fotowoltaika: nadwyżki w słoneczne południa nie zostaną zmagazynowane.</span>' : `<span>Pojemność: <b>${dec(pk.kwh)} kWh</b></span><span>Użyteczna: <b>${dec(pk.kwh * (c.socMax - c.socMin) / 100)} kWh</b></span><span>Napięcie: <b>${f(pk.vMin)}–${f(pk.vMax)} V</b></span><span>Moc ład./rozł.: <b>${dec(Math.min(pk.chargeKw, inv.batChargeKw))} / ${dec(Math.min(pk.dischargeKw, inv.batDischargeKw))} kW</b></span><span>Cena: <b>${money(pk.n * bat.price)}</b></span>`;
  if (customSig() !== renderStep2._sig) { renderStep2._sig = customSig(); renderCustom(true); } else renderCustom();
  renderCompat(); renderWiring();
}

/* ---------- Poprawki jednym kliknięciem ---------- */
function pvErrors(cc) { return checkCompat(cc).items.filter(i => i.level === 'err' && i.group === 'Panele').length; }
function fixPV() {
  const n0 = c.panels; c.series = 0;
  if (pvErrors(c) === 0) { toast('Ustawiłem automatyczny układ łańcuchów.'); return; }
  for (let d = 1; d <= 30; d++) for (const n of [n0 - d, n0 + d]) { if (n < 1) continue; const cc = { ...c, panels: n, series: 0 }; if (pvErrors(cc) === 0) { c.panels = n; toast(`Zmieniłem liczbę paneli z ${n0} na ${n}, aby łańcuchy były poprawne.`); return; } }
  toast('Nie da się tego naprawić zmianą liczby paneli — wybierz inny typ panelu lub falownik o wyższym napięciu wejściowym.', 6000);
}
function fixesFor(it) {
  const inv = getInv(c);
  switch (it.id) {
    case 'batkind': case 'batvolt': case 'batmods': return { label: 'Dopasuj magazyn do falownika', run: () => { Object.assign(c, harmonizedBattery({ ...c }, true)); toast('Dopasowałem typ i liczbę modułów magazynu do falownika.'); } };
    case 'voc': case 'mpptmin': case 'isc': case 'strings': case 'start': case 'maxpv': case 'dcac': return { label: 'Dobierz układ paneli automatycznie', run: fixPV };
    case 'mode': { const p = pickInverterFor(c); return p ? { label: `Wybierz pasujący falownik (${p.name})`, run: () => { c.invId = p.id; c.customInv = null; c.series = 0; Object.assign(c, harmonizedBattery({ ...c }, true)); toast(`Wybrałem falownik: ${p.name}.`); } } : null; }
    case 'phases': { const p = catalog.inverters.find(i => i.phases === c.housePhases && (c.mode === 'off' ? i.epsKw > 0 && i.type !== 'ongrid' : i.gridTie && i.type !== 'ongrid') && i.bat !== 'none'); return p && p.id !== c.invId ? { label: `Wybierz falownik ${c.housePhases}-fazowy (${p.name})`, run: () => { c.invId = p.id; c.customInv = null; c.series = 0; Object.assign(c, harmonizedBattery({ ...c }, true)); toast(`Wybrałem falownik: ${p.name}.`); } } : null; }
    case 'nopv': return { label: 'Dodaj 8 paneli', run: () => { c.panels = 8; c.series = 0; } };
    case 'peak': case 'unmet': return { label: 'Pokaż mapę opłacalności', run: () => { document.getElementById('s4').scrollIntoView({ behavior: 'smooth' }); }, noCalc: true };
    default: return null;
  }
}

/* ---------- Panel zgodności ---------- */
function gaugeHTML(m, level) {
  const dc = m.dec ?? (Math.abs(m.cur) < 10 ? 1 : 0), fmtv = v => v.toLocaleString('pl-PL', { maximumFractionDigits: dc, minimumFractionDigits: 0 });
  let fill, lim; const col = { err: '#e0584a', warn: '#f0a63b', ok: '#34b67a', info: '#26b4c1' }[level] || '#34b67a';
  if (m.kind === 'max') { const sc = m.limit * 1.3; fill = clamp(m.cur / sc, 0, 1) * 100; lim = 100 / 1.3; } else { const sc = m.limit * 2; fill = clamp(m.cur / sc, 0, 1) * 100; lim = 50; }
  return `<div class="gauge" aria-hidden="true"><div class="fill" style="width:${fill}%;background:${col}"></div><div class="lim" style="left:${lim}%"></div></div><div class="gauge-cap"><span>${m.label}: <b>${fmtv(m.cur)} ${m.unit}</b></span><span>${m.kind === 'max' ? 'limit' : 'minimum'}: ${fmtv(m.limit)} ${m.unit}</span></div>`;
}
const LV_ICON = { err: ICON.bad, warn: ICON.warn, info: ICON.info, ok: ICON.ok };
function citemHTML(it, idx) {
  const fx = (it.level === 'err' || it.level === 'warn') ? fixesFor(it) : null;
  return `<div class="citem ${it.level}" style="animation-delay:${Math.min(idx, 8) * 35}ms"><span class="lv" aria-hidden="true">${LV_ICON[it.level]}</span><div><span class="grp">${it.group}</span><b>${esc(it.title)}</b><p>${esc(it.text)}</p>${it.fix ? `<span class="fixit">→ ${esc(it.fix)}</span>` : ''}${it.metric ? gaugeHTML(it.metric, it.level) : ''}${fx ? `<div class="row"><button class="btn tiny primary" type="button" data-fix="${it.id}">${esc(fx.label)}</button></div>` : ''}</div></div>`;
}
function renderCompat() {
  if (!last) return;
  const comp = last.comp, { counts, status } = comp;
  const head = { good: ['✔', 'Zestaw jest zgodny', 'Wszystkie kluczowe kontrole zakończone powodzeniem.'], warn: ['!', 'Zgodny, ale z uwagami', 'Nic nie blokuje montażu, ale warto zwrócić uwagę na poniższe.'], bad: ['✖', 'Wykryto niezgodności', 'Ten zestaw nie będzie działał poprawnie lub bezpiecznie. Popraw wskazane punkty.'] }[status];
  const nonOk = comp.items.filter(i => i.level !== 'ok'), oks = comp.items.filter(i => i.level === 'ok');
  $('compatCard').innerHTML = `<div class="compat-head"><span class="compat-badge ${status}" aria-hidden="true">${head[0]}</span><div><h3>${head[1]}</h3><p>${head[2]}</p></div></div>
    <div class="counts"><span class="e">${counts.err} ${counts.err === 1 ? 'błąd' : 'błędów'}</span><span class="w">${counts.warn} ${counts.warn === 1 ? 'uwaga' : 'uwag'}</span><span class="o">${counts.ok} poprawnych</span></div>
    <div aria-live="polite">${nonOk.map(citemHTML).join('') || '<p class="hint">Brak uwag — świetnie.</p>'}</div>
    ${oks.length ? `<details><summary>Pokaż ${oks.length} poprawnych kontroli</summary><div style="margin-top:8px">${oks.map(citemHTML).join('')}</div></details>` : ''}
    <p class="hint" style="margin-top:12px">Kontrola opiera się na typowych parametrach klas sprzętu i prostych regułach (napięcia przy −20 °C i w upale, prądy, moce). Nie zastępuje projektu elektrycznego ani karty katalogowej.</p>`;
}

/* ---------- Schemat połączeń ---------- */
function groupLevel(comp, group) { let w = 'ok'; for (const i of comp.items) if (i.group === group && LEVEL[i.level] > LEVEL[w] && i.level !== 'info') w = i.level; return w; }
function renderWiring() {
  if (!last) return;
  const comp = last.comp, inv = getInv(c), bat = getBat(c), p = getPanel(c), arr = comp.arr, col = l => ({ ok: '#34b67a', warn: '#f0a63b', err: '#e0584a' }[l] || '#34b67a');
  const lvPV = groupLevel(comp, 'Panele'), lvInv = groupLevel(comp, 'Falownik'), lvBat = groupLevel(comp, 'Magazyn'), lvDom = groupLevel(comp, 'Dom');
  const m = Math.max(1, inv.mppt), strings = [];
  arr.mppts.forEach((x, mi) => x.strings.forEach(len => strings.push({ len, mi })));
  const shown = strings.slice(0, 5), rowH = Math.min(58, 250 / Math.max(1, shown.length)), y0 = 20;
  let out = `<defs><marker id="wa" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#7a9499"/></marker></defs>`;
  const mpptY = i => 70 + i * (180 / Math.max(1, m)) + (90 / Math.max(1, m)) - 28;
  shown.forEach((s, i) => {
    const y = y0 + i * rowH + 12, n = Math.min(s.len, 7);
    out += `<g><rect x="6" y="${y - 8}" width="${Math.min(190, n * 24 + 14)}" height="34" rx="7" fill="#f4fbfc" stroke="${col(lvPV)}" stroke-width="1.6"/>`;
    for (let k = 0; k < n; k++) out += `<rect x="${12 + k * 24}" y="${y - 2}" width="20" height="22" rx="2.500" fill="#0d3a50" stroke="#26d7e5" stroke-width="1"/><path d="M${12 + k * 24} ${y + 9}h20M${12 + k * 24 + 10} ${y - 2}v22" stroke="#26d7e5" stroke-width=".5" opacity=".7"/>`;
    if (s.len > n) out += `<text x="${14 + n * 24}" y="${y + 14}" font-size="11" fill="#566b70">+${s.len - n}</text>`;
    out += `<text x="8" y="${y + 38}" font-size="10.500" fill="#566b70">łańcuch ${i + 1}: ${s.len} paneli</text></g>`;
    const my = mpptY(s.mi) + 28;
    out += `<path d="M${Math.min(196, n * 24 + 20)} ${y + 9} C 215 ${y + 9} 215 ${my} 250 ${my}" fill="none" stroke="#7a9499" stroke-width="1.8" marker-end="url(#wa)"/>`;
  });
  if (strings.length > shown.length) out += `<text x="8" y="${y0 + shown.length * rowH + 14}" font-size="11" fill="#566b70">… i ${strings.length - shown.length} kolejne</text>`;
  /* falownik */
  out += `<rect x="250" y="50" width="150" height="220" rx="16" fill="#0f2a30" stroke="${col(lvInv)}" stroke-width="3"/><text x="325" y="42" text-anchor="middle" font-size="12" font-weight="800" fill="#0d5963" letter-spacing="1.500">FALOWNIK ${inv.acKw} kW</text>`;
  for (let i = 0; i < m; i++) {
    const x = arr.mppts[i], used = x && x.strings.length, L = used ? x.strings[0] : 0, v = used ? stringVolts(p, L, c.tMin) : null;
    out += `<rect x="262" y="${mpptY(i)}" width="126" height="56" rx="8" fill="${used ? '#16424b' : '#12323a'}" stroke="${used ? col(lvPV) : '#2d5560'}" stroke-width="1.500" ${used ? '' : 'stroke-dasharray="4 3"'}/><text x="270" y="${mpptY(i) + 17}" font-size="11.500" font-weight="800" fill="#7ff0f8">MPPT ${i + 1}</text>`;
    out += used ? `<text x="270" y="${mpptY(i) + 33}" font-size="10.500" fill="#d3ecef">${x.strings.length}× łańcuch po ${L} paneli</text><text x="270" y="${mpptY(i) + 47}" font-size="10.500" fill="#d3ecef">${f(v.vocCold)} V zimą · ${dec(x.strings.length * p.isc)} A</text>` : `<text x="270" y="${mpptY(i) + 36}" font-size="10.500" fill="#7da0a6">wolne wejście</text>`;
  }
  out += `<text x="325" y="262" text-anchor="middle" font-size="10.500" fill="#9fc3c8">${inv.phases}-fazowy · ${inv.type === 'offgrid' ? 'off-grid' : inv.type === 'ongrid' ? 'sieciowy' : 'hybrydowy'}</text>`;
  /* magazyn */
  const hasBat = batteryPack(c, inv, bat).n > 0;
  out += `<g opacity="${hasBat ? 1 : .45}"><rect x="275" y="290" width="100" height="34" rx="8" fill="#f4fbfc" stroke="${hasBat ? col(lvBat) : '#9fb3b6'}" stroke-width="2.200"/><text x="325" y="311" text-anchor="middle" font-size="12" font-weight="800" fill="#151515">${hasBat ? dec(batteryPack(c, inv, bat).kwh) + ' kWh · ' + bat.kind : 'brak magazynu'}</text></g>`;
  out += `<path d="M325 272 V288" stroke="#7a9499" stroke-width="2" ${hasBat ? '' : 'stroke-dasharray="3 3"'}/>`;
  /* dom + sieć */
  out += `<path d="M400 120 H452" fill="none" stroke="#7a9499" stroke-width="1.800" marker-end="url(#wa)"/><rect x="452" y="88" width="62" height="64" rx="10" fill="#f4fbfc" stroke="${col(lvDom)}" stroke-width="2"/><path d="M462 124l21-17 21 17v20h-42z" fill="none" stroke="#151515" stroke-width="2" stroke-linejoin="round"/><text x="483" y="165" text-anchor="middle" font-size="11" font-weight="800" fill="#566b70">DOM</text>`;
  const off = c.mode === 'off';
  out += `<path d="M400 205 H452" fill="none" stroke="#7a9499" stroke-width="1.800" ${off ? 'stroke-dasharray="3 4"' : 'marker-end="url(#wa)"'}/><g opacity="${off ? .45 : 1}"><rect x="452" y="180" width="62" height="56" rx="10" fill="#f4fbfc" stroke="#9fb3b6" stroke-width="2"/><path d="M483 190v36M474 226l9-36 9 36M468 200h30M471 212h24" fill="none" stroke="#151515" stroke-width="1.800"/></g><text x="483" y="252" text-anchor="middle" font-size="11" font-weight="800" fill="#566b70">${off ? 'BRAK SIECI' : 'SIEĆ'}</text>`;
  $('wiring').innerHTML = out;
}

/* ---------- Panel boczny (podsumowanie na żywo) ---------- */
function renderRail() {
  if (!last) return;
  const { comp, m, r, fin, vd } = last, off = c.mode === 'off';
  const col = vd.tone === 'bad' ? '#e0584a' : vd.tone === 'warn' ? '#e09a2b' : vd.tone === 'ok' ? '#7aa83a' : '#198f9c';
  const cl = { good: ['✔', 'Zestaw zgodny'], warn: ['!', comp.counts.warn + ' uwag(i)'], bad: ['✖', comp.counts.err + ' błędów zgodności'] }[comp.status];
  $('railCard').innerHTML = `<div class="rail-top"><div class="rail-ring">${ringSVG(vd.score / 100, col, '#e2eef0', 8, 78)}<b>${vd.score}</b></div><div><h3>Ocena zestawu</h3><small>${esc(vd.head)}</small></div></div>
    <button type="button" class="rail-compat ${comp.status}" data-goto="s2"><span aria-hidden="true">${cl[0]}</span><span>${cl[1]}<small class="rc-sub">${comp.counts.ok} poprawnych kontroli<br>${comp.counts.warn} uwag · ${comp.counts.err} błędów</small></span></button>
    <div class="rail-kpis">
      <div class="rail-kpi"><span>Oszczędność / rok</span><b>${fin.valid ? money(m.saving) : '—'}</b></div>
      <div class="rail-kpi"><span>Własna energia</span><b>${pct(m.selfSuff)}</b></div>
      <div class="rail-kpi"><span>${off ? 'Pokrycie godzin' : 'Zwrot'}</span><b>${off ? pct(m.served) : fin.valid && fin.payback !== null ? dec(fin.payback) + ' lat' : '—'}</b></div>
    </div>
    <div class="rail-sets">${dec(m.kwp)} kWp · ${dec(last.e.capacity)} kWh · ${f(fin.invest)} zł<br>${esc(getInv(c).name)}</div>
    <div class="rail-links"><a class="btn tiny" href="#s3">Zobacz wynik →</a><a class="btn tiny ghost" href="#s4">Co poprawić →</a></div>`;
}
