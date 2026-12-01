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
    <button type="button" class="mode" data-mode="hybrid" aria-pressed="false"><span class="m-art">${InstallationArt.scene('hybrid')}</span><span class="m-t"><b>Hybryda — z siecią</b><span class="m-sub">Zostajesz przy sieci. Instalacja obniża rachunek.</span><ul class="m-list"><li>${ICON.ok}Sieć dobiera brakującą energię</li><li>${ICON.ok}Nadwyżek nie odsprzedajesz (zero-export)</li><li>${ICON.ok}Magazyn zmniejsza pobór z sieci</li></ul></span></button>
    <button type="button" class="mode" data-mode="off" aria-pressed="false"><span class="m-art">${InstallationArt.scene('off')}</span><span class="m-t"><b>Pełny off-grid — bez sieci</b><span class="m-sub">Dom zasilasz sam, przez cały rok.</span><ul class="m-list"><li>${ICON.ok}Liczy się zima i moc chwilowa</li><li>${ICON.ok}Instalacja musi udźwignąć wszystko</li><li>${ICON.ok}Sieć nie jest zapasem</li></ul></span></button>`;
  $('citySel').innerHTML = [...cities].sort((a, b) => a.name.localeCompare(b.name, 'pl')).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
  $('tariffSimple').innerHTML = schema.tariffFields.map(sp => fieldHTML(sp, 's')).join('');
  $('yearField').innerHTML = fieldHTML(schema.weatherFields.find(sp => sp[0] === 'year'), 's');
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
  const { comp } = last;
  const inv = getInv(c), panel = getPanel(c), pack = batteryPack(c, inv, getBat(c));
  const { arr } = comp;
  const level = name => groupLevel(comp, name);
  const status = { ok: ['✓', 'zgodne'], warn: ['!', 'uwaga'], err: ['×', 'błąd'] };
  const mark = group => {
    const lv = level(group), [sign, word] = status[lv];
    return `<span class="wire-status ws-${lv}" role="img" aria-label="${word}" title="${word}">${sign}</span>`;
  };
  const icon = InstallationArt.icon;
  const activeInputs = inv.mppt > 0 ? arr.mppts : [];
  const panelCount = new Intl.PluralRules('pl');
  const panelNoun = { one: 'panel', few: 'panele', many: 'paneli', other: 'panelu' };
  let assigned = 0;
  const inputs = activeInputs.map((input, i) => {
    const lengths = input.strings;
    if (!lengths.length) {
      return `<div class="wire-row idle"><div class="wire-channel"><strong>MPPT ${i + 1}</strong><small>Wolne wejście</small></div></div>`;
    }
    const rows = lengths.map(len => {
      assigned++;
      return `<div class="wire-string"><b>Łańcuch ${assigned}</b><small>${f(len)} ${panelNoun[panelCount.select(len)]}</small></div>`;
    }).join('');
    const voltages = lengths.map(n => stringVolts(panel, n, c.tMin).vocCold);
    const low = Math.min(...voltages), high = Math.max(...voltages);
    const voltage = low === high ? f(high) : f(low) + '–' + f(high);
    return `<div class="wire-row">
      <div class="wire-pv">${icon('pv')}<div>${rows}</div>${mark('Panele')}</div>
      <div class="wire-link" aria-hidden="true"></div>
      <div class="wire-channel"><strong>MPPT ${i + 1}</strong><small>Voc zimą · ${voltage} V</small><small>Isc · ${dec(lengths.length * panel.isc)} A</small></div>
    </div>`;
  }).join('');
  const missing = arr.strings.length - assigned;
  const issue = missing ? `<p class="wire-issue"><b>!</b> Łańcuchy bez przypisanego wejścia: ${f(missing)}</p>` : '';
  const kind = { offgrid: 'Off-grid', ongrid: 'Sieciowy', hybrid: 'Hybrydowy' }[inv.type] || 'Hybrydowy';
  const device = (model, title, detail, connected, group) =>
    `<div class="wire-device ${connected ? 'connected' : 'disconnected'}">${icon(model)}
      ${connected && group ? mark(group) : ''}<b>${title}</b><small>${detail}</small></div>`;
  const grid = c.mode !== 'off';
  const outputs = [
    device('battery', 'Magazyn', pack.n ? dec(pack.kwh) + ' kWh · ' + esc(pack.kind) : 'Brak magazynu', pack.n > 0, 'Magazyn'),
    device('house', 'Dom', f(c.housePhases) + (c.housePhases === 1 ? ' faza' : ' fazy'), true, 'Dom'),
    device('grid', 'Sieć', grid ? 'Przyłączona' : 'Odłączona', grid)
  ];
  $('wiring').innerHTML = issue + `<div class="wire-board">
    <div class="wire-inputs">${inputs}</div>
    <div class="wire-hub">${icon('inverter')}<div><strong>Falownik <em>${esc(String(inv.acKw).replace('.', ','))} kW</em></strong><small>${kind} · ${inv.phases}-fazowy</small></div>${mark('Falownik')}</div>
    <div class="wire-outputs">${outputs.join('')}</div>
  </div>`;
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
      ${(() => { const hsm = typeof HeatUI !== 'undefined' ? HeatUI.summary() : null; return hsm ? `<div class="rail-kpi"><span>Oszczędność / rok z ogrzewaniem</span><b>${money(hsm.annual)}</b></div><div class="rail-kpi"><span>Zwrot z ogrzewaniem</span><b>${hsm.pb === null ? '—' : dec(hsm.pb) + ' lat'}</b></div>` : ''; })()}
    </div>
    <div class="rail-sets">${dec(m.kwp)} kWp · ${dec(last.e.capacity)} kWh · ${f(fin.invest)} zł<br>${esc(getInv(c).name)}</div>
    <div class="rail-links"><a class="btn tiny" href="#s3">Zobacz wynik →</a><a class="btn tiny ghost" href="#s4">Co poprawić →</a></div>`;
}
