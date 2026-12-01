/* Uruchomienie aplikacji i obsługa zdarzeń. */
'use strict';

function handleNumberInput(el) {
  const k = el.dataset.key; if (!k) return false;
  if (el.type === 'checkbox') {
    if (k === 'autoCost' && !el.checked && last) { for (const f2 of ['pvCost', 'batCost', 'otherCost', 'replaceCost']) c[f2] = Math.round(last.e[f2]); if (c.replaceYear === 0 && last.e.replaceYear) c.replaceYear = last.e.replaceYear; }
    c[k] = el.checked;
    if (k === 'autoCost' && !el.checked) c.costRef = costRefNow(c);
  }
  else if (el.type === 'number') {
    if (el.value === '' && k.endsWith('User')) { c[k] = null; schedule(); return true; }
    if (el.value === '' || !Number.isFinite(el.valueAsNumber)) return true;
    let v = clamp(el.valueAsNumber, +el.min, +el.max); if (el.step === '1') v = Math.round(v); c[k] = v;
  } else c[k] = el.value;
  if (['pvCost', 'batCost', 'otherCost', 'replaceCost'].includes(k)) c.costRef = costRefNow(c);
  if (k === 'tariff') tariffVisibility();
  schedule(); return true;
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-profile],[data-mode],[data-phases],[data-panel],[data-inv],[data-bat],[data-pc],[data-bc],[data-fix],[data-goto],#applyBest,.hcell,[data-day],[data-resetcustom],[data-newcustom],[data-remove],[data-editcustom]');
  if (!t) return;
  const d = t.dataset;
  if (d.profile) return applyProfile(d.profile);
  if (d.mode) return setMode(d.mode);
  if (d.phases) { c.housePhases = +d.phases; return schedule(); }
  if (d.panel) { c.panelId = d.panel; c.customPanel = null; c.series = 0; return schedule(); }
  if (d.inv) { c.invId = d.inv; c.customInv = null; c.series = 0; return schedule(); }
  if (d.bat) { const b = byId(catalog.batteries, d.bat); c.batId = d.bat; c.customBat = null; c.batCount = b.kind === 'none' ? 0 : (c.batCount || (b.kind === 'HV' ? 4 : 1)); return schedule(); }
  if (d.pc) { c.panels = clamp(c.panels + +d.pc, 0, 200); if (c.series > c.panels) c.series = 0; return schedule(); }
  if (d.bc) { c.batCount = clamp(c.batCount + +d.bc, 0, 24); return schedule(); }
  if (d.fix) { const it = last && last.comp.items.find(x => x.id === d.fix); const fx = it && fixesFor(it); if (fx) { fx.run(); if (!fx.noCalc) calculate(); } return; }
  if (d.goto) { document.getElementById(d.goto).scrollIntoView({ behavior: 'smooth' }); return; }
  if (t.id === 'applyBest') return applyCell(map.best.n, map.best.b);
  if (t.classList.contains('hcell')) { if (t.classList.contains('bad')) return toast('Ta kombinacja jest niezgodna technicznie z wybranym falownikiem (✖). Wybierz inną komórkę.'); return applyCell(+d.n, +d.b); }
  if (d.day) { setSimDay(pickDay(d.day)); document.querySelectorAll('[data-day]').forEach(b => b.classList.toggle('on', b === t)); return; }
  if (d.newcustom) {
    const spec = CUSTOM_SPECS[d.newcustom]; let base = { ...spec.get(c) };
    if (d.newcustom === 'bat' && base.kind === 'none') base = { ...catalog.batteries.find(x => x.kind !== 'none') };
    base.id = 'custom'; base.name = customName(d.newcustom, base); c[spec.key] = base; c.series = 0;
    if (d.newcustom === 'bat' && !c.batCount) c.batCount = 1;
    renderCustom(true); schedule(); focusCustom(d.newcustom); return;
  }
  if (d.editcustom) { focusCustom(d.editcustom); return; }
  if (d.resetcustom) { c[CUSTOM_SPECS[d.resetcustom].key] = null; c.series = 0; renderCustom(true); return schedule(); }
  if (d.remove !== undefined && d.remove !== '') { c.devices.splice(+d.remove, 1); c.annualTarget = 0; renderDevices(); return schedule(); }
});

document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'annualKwh') { const v = +el.value; if (v >= 100) { c.annualTarget = v; $('annualRange').value = clamp(v, 800, 16000); schedule(); } return; }
  if (el.id === 'annualRange') { c.annualTarget = +el.value; $('annualKwh').value = el.value; schedule(); return; }
  if (el.dataset.key) { handleNumberInput(el); return; }
  if (el.dataset.d) {
    const d = c.devices[+el.dataset.i]; if (!d) return; const k = el.dataset.d;
    if (el.type === 'number') { if (el.value === '') return; d[k] = clamp(el.valueAsNumber, +el.min, +el.max); if (k === 'start') d[k] = Math.round(d[k]); } else d[k] = el.value;
    c.annualTarget = 0; if (k === 'season') renderDevices(); schedule(); return;
  }
  if (el.dataset.custom) {
    const spec = CUSTOM_SPECS[el.dataset.custom], base = c[spec.key] || spec.get(c), p = el.dataset.p; let v;
    if (el.dataset.sel) v = el.value === 'true' ? true : el.value === 'false' ? false : el.value; else { v = el.valueAsNumber; if (!Number.isFinite(v)) return; }
    const nx = { ...base, [p]: v, id: 'custom' }; nx.name = customName(el.dataset.custom, nx); c[spec.key] = nx; c.series = 0;
    const sm = document.querySelector('#cb-' + el.dataset.custom + ' summary .cn'); if (sm) sm.textContent = nx.name;
    schedule();
  }
});
function focusCustom(t) { setTimeout(() => { const el = document.getElementById('cb-' + t); if (!el) return; el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); const fi = el.querySelector('input'); if (fi) fi.focus({ preventScroll: true }); }, 80); }
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.key && el.type === 'number') { el.value = c[el.dataset.key]; }
  if (el.dataset.d && el.type === 'number') el.value = c.devices[+el.dataset.i][el.dataset.d];
  if (el.id === 'layoutSel') { c.series = +el.value; schedule(); }
  if (el.id === 'panelsIn') { const v = Math.round(el.valueAsNumber); if (Number.isFinite(v)) { c.panels = clamp(v, 0, 200); if (c.series > c.panels) c.series = 0; schedule(); } }
  if (el.id === 'citySel') { const ct = cities.find(x => x.id === el.value); if (ct) { c.city = ct.id; c.lat = ct.lat; c.lon = ct.lon; schedule(); fetchWeather(false); } }
  if (el.id === 'presetSel') { if (presets[el.value] && c.devices.length < 100) { c.devices.push(copy(presets[el.value])); c.annualTarget = 0; renderDevices(); schedule(); } el.value = ''; }
  if (el.id === 'annualKwh' || el.id === 'annualRange') syncStep1();
});

function bindStatic() {
  $('openAdv').onclick = () => openDrawer(); $('closeAdv').onclick = closeDrawer; $('drawerBack').onclick = closeDrawer;
  $('dtabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('drawer').classList.contains('on')) closeDrawer(); });
  $('addDevice').onclick = () => { if (c.devices.length >= 100) return; c.devices.push({ name: 'Nowe urządzenie', w: 100, hours: 2, start: 12, days: 'all', season: 'all', surge: 1 }); c.annualTarget = 0; renderDevices(); schedule(); };
  $('saveProject').onclick = saveProject; $('importProject').onclick = () => $('projectFile').click();
  $('projectFile').onchange = async e => { try { await importProjectFile(e.target.files[0]); renderStep1(); renderAdvanced(); calculate(); toast('Projekt wczytany.'); } catch (err) { toast('Błąd importu: ' + err.message, 6000); } finally { e.target.value = ''; } };
  $('print').onclick = () => window.print(); $('exportCSV').onclick = exportCSV;
  $('loadCSV').onclick = () => $('loadFile').click();
  $('loadFile').onchange = async e => { try { loadMap = parseLoad(await e.target.files[0].text()); loadYear = c.year; calculate(); toast('Wczytano profil godzinowy z CSV.'); } catch (err) { toast(err.message, 6000); } finally { e.target.value = ''; } };
  $('clearCSV').onclick = () => { loadMap = null; loadYear = null; calculate(); };
  $('useWeather').onclick = () => fetchWeather(false);
  $('useDemo').onclick = () => { source = 'demo'; weatherMap = pvMap = null; status('Włączono dane demonstracyjne.'); calculate(); };
  const forecastBtn = $('forecast'); if (forecastBtn) forecastBtn.onclick = () => fetchWeather(true);
  if ($('pvgisLink')) { $('pvgisLink').onclick = openPVGIS; $('pvgisImport').onclick = () => $('pvgisFile').click(); }
  if ($('pvgisFile')) $('pvgisFile').onchange = async e => { try { const obj = JSON.parse(await e.target.files[0].text()); pvMap = parsePVGIS(obj); source = 'pvgis'; weatherMap = null; weatherSignature = weatherSig(); pvMeta = JSON.stringify(obj.inputs ?? {}); status('PVGIS: pełny rok wczytany. Sprawdź zgodność lokalizacji i montażu z plikiem.'); calculate(); } catch (err) { status('Błąd PVGIS: ' + err.message, true); } finally { e.target.value = ''; } };
  $('prevDay').onclick = () => shiftDay(-1); $('nextDay').onclick = () => shiftDay(1);
  $('day').onchange = e => { if (e.target.value) setSimDay(e.target.value); };
  $('mapRun').onclick = () => { map.token++; map.running = false; map.cells = null; runMap(); };
  $('autoPick').onclick = autoPick;
}

/* podświetlanie kroków przy przewijaniu */
function setupScrollSpy() {
  const ids = ['s1', 's2', 's3', 's4'], secs = ids.map(i => $(i));
  let ticking = false;
  const upd = () => {
    ticking = false;
    let cur = -1; const y = 230;
    secs.forEach((s, i) => { if (s.getBoundingClientRect().top <= y) cur = i; });
    document.querySelectorAll('#stepper li').forEach((li, i) => { li.classList.toggle('on', i === cur); li.classList.toggle('done', i < cur); });
    document.querySelectorAll('.nav-steps a').forEach((a, i) => a.classList.toggle('on', i === cur));
    $('stepBar').style.width = (cur < 0 ? 0 : (cur + 1) / 4 * 100) + '%';
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
  upd();
}

/* dopasowanie wysokości symulacji do okna (rozkład: pasek sekcji przyklejony u góry) */
function fitSim() {
  const g = document.querySelector('.sim-grid'); if (!g) return;
  g.style.removeProperty('--simH'); if (window.innerWidth) return;
  const sw = document.querySelector('.stepper-wrap'), nav = document.getElementById('nav');
  const sticky = (nav ? nav.offsetHeight : 68) + (sw ? sw.offsetHeight : 90);
  const used = document.querySelector('.sim-top').offsetHeight + 10 + document.querySelector('.sim-toolbar').offsetHeight + 12 + 30 + 22;
  const h = Math.max(470, Math.min(880, window.innerHeight - sticky - used));
  g.style.setProperty('--simH', h + 'px');
  document.getElementById('sim').style.scrollMarginTop = (sticky + 6) + 'px';
  requestAnimationFrame(() => Sim.refit && Sim.refit());
}
window.addEventListener('resize', fitSim);

/* Karta zgodności: na szerokim ekranie stoi w panelu bocznym, pod oceną zestawu, przez cały czas;
   na wąskim (panel jako dolny pasek) wraca do kroku Sprzęt. */
function placeCompat() {
  const card = document.getElementById('compatCard'), rail = document.querySelector('.rail-in'), home = document.querySelector('.s2-right');
  if (!card || !rail || !home) return;
  const wide = matchMedia('(min-width:1241px)').matches;
  if (wide && card.parentNode !== rail) rail.appendChild(card);
  else if (!wide && card.parentNode !== home) home.appendChild(card);
  home.classList.toggle('solo', wide);
}
function init() {
  HeatUI.init(); Tour.init(); placeCompat(); matchMedia('(min-width:1241px)').addEventListener('change', placeCompat);
  hydrateIcons(); renderStep1(); renderMethod(); renderAdvanced(); bindStatic();
  Cloud.init(); Sim.init(); startHeroFx(); setupReveal(); setupScrollSpy();
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { map.visible = es[0].isIntersecting; if (map.visible && !map.cells && !map.running && last) runMap(); }, { threshold: .15 }).observe(document.querySelector('.map-card'));
  fitSim(); setTimeout(fitSim, 300); document.fonts && document.fonts.ready.then(fitSim);
  calculate();
  if (location.protocol !== 'file:' || navigator.onLine) fetchWeather(false);
}
window.addEventListener('DOMContentLoaded', init);
