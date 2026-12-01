/* Studio Off-Grid — moduł ogrzewania (wersja testowa): ogrzewanie i CWU nadwyżką z PV zamiast węgla/drewna.
   Czysta logika, bez DOM. Działa w przeglądarce i w Node (testy). */
'use strict';
const Heating = (() => {
  const KWH_COAL = 6900, KWH_WOOD = 1500;   // kWh energii w paliwie: 1 t węgla (ok. 25 MJ/kg), 1 m³ przestrzennego drewna
  const TBASE = 15;                          // °C: poniżej tej średniej dobowej temperatury dom wymaga ogrzewania
  const CWU_DAY = 1.25;                      // kWh ciepła użytkowego CWU na osobę na dobę
  const DT = 25, CP = 1.163;                 // użyteczny zakres temperatur bufora (K), kWh/(m³·K)
  const LOSS_BUF_DAY = 1.5;                  // kWh/dobę strat na 1000 l bufora
  const LOSS_CWU_DAY = 0.4;                  // kWh/dobę strat zasobnika CWU
  const NOFIRE = 0.85;                       // jeśli prąd pokrył ≥85% doby, kocioł nie jest palony
  const CWU_PROFILE = (() => { const p = Array(24).fill(0); for (const h of [6, 7]) p[h] = .175; for (const h of [18, 19, 20, 21, 22]) p[h] = .09; for (let h = 9; h < 18; h++) p[h] += .2 / 9; const s = p.reduce((a, b) => a + b, 0); return p.map(x => x / s); })();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const DEFAULTS = { on: true, src: 'fuel', coalT: 5, coalPrice: 2000, woodM3: 0, woodPrice: 350, area: 150, std: 120, fuelType: 'coal', persons: 4, summerBurn: true, el: 'heater', useBuf: true, bufL: 1000, kw: 6, mats: true, massK: 7, overheat: 1.5, eta: 70, fuelGrowth: 6, newCost: 0, hasBuf: false, bufCost: null, installCost: 0, partial: 75, sell: 0 };
  const RANGES = { coalT: [0, 100], coalPrice: [0, 10000], woodM3: [0, 200], woodPrice: [0, 2000], area: [20, 1000], persons: [1, 12], bufL: [0, 10000], kw: [0.5, 100], massK: [1, 60], overheat: [0, 4], eta: [50, 85], fuelGrowth: [-10, 50], newCost: [0, 1e6], installCost: [0, 1e6], partial: [0, 100], sell: [0, 5] };
  /* koszty: bufor (szacunek 600 zł + 3 zł/l, chyba że wpisany lub już zainstalowany), sprzęt grzewczy, montaż */
  const bufLit = h => h.useBuf === false ? 0 : Math.max(0, h.bufL);
  function capex(h) {
    const bufAuto = Math.round(bufLit(h) > 0 ? 600 + 3 * bufLit(h) : 0), buf = (h.useBuf === false || h.hasBuf) ? 0 : (h.bufCost === null ? bufAuto : h.bufCost);
    return { buf, bufAuto, equip: h.newCost, install: h.installCost, total: buf + h.newCost + h.installCost };
  }
  function defaults() { return { ...DEFAULTS }; }
  function clean(o) {
    const v = defaults(); if (!o || typeof o !== 'object') return v;
    for (const [k, [a, b]] of Object.entries(RANGES)) if (typeof o[k] === 'number' && Number.isFinite(o[k])) v[k] = clamp(o[k], a, b);
    v.persons = Math.round(v.persons);
    v.useBuf = o.useBuf === undefined ? DEFAULTS.useBuf : !!o.useBuf; v.hasBuf = !!o.hasBuf; v.bufCost = typeof o.bufCost === 'number' && Number.isFinite(o.bufCost) ? clamp(o.bufCost, 0, 1e6) : null;
    v.on = o.on === undefined ? DEFAULTS.on : !!o.on; v.summerBurn = o.summerBurn === undefined ? DEFAULTS.summerBurn : !!o.summerBurn;
    if (o.src === 'fuel' || o.src === 'area') v.src = o.src;
    if ([200, 120, 70].includes(o.std)) v.std = o.std;
    if (o.fuelType === 'coal' || o.fuelType === 'wood') v.fuelType = o.fuelType;
    if (o.el === 'heater' || o.el === 'hp') v.el = o.el;
    v.mats = o.el === 'mats' ? true : o.mats === undefined ? DEFAULTS.mats : !!o.mats;
    return v;
  }
  /* COP: grzałka/maty = 1; pompa ciepła ≈ 2 przy −10 °C, ≈ 3 przy 0 °C, ≈ 3,7 przy 7 °C */
  const cop = (el, T) => el === 'hp' ? clamp(2 + .1 * (T + 10), 1.6, 4.5) : 1;
  /* ułamek zapotrzebowania doby uznany za zaoszczędzony opał: poniżej NOFIRE kocioł pali i liczymy partial·f;
     od NOFIRE do 100% rośnie płynnie do 1 (kocioł niepalony) — bez skoku na progu */
  const credit = (f, partial) => f <= 0 ? 0 : f < NOFIRE ? partial * f : partial * NOFIRE + (1 - partial * NOFIRE) * Math.min(1, (f - NOFIRE) / (1 - NOFIRE));
  const bufCap = h => bufLit(h) * CP * DT / 1000;

  /* rows: wiersze godzinowe z solve() (muszą mieć d, h, m, spill; opcjonalnie temp); outTempFn(l) zastępuje brakującą temperaturę */
  function simulate(rows, h, outTempFn) {
    const n = rows.length, T = new Float64Array(n);
    for (let i = 0; i < n; i++) T[i] = Number.isFinite(rows[i].temp) ? rows[i].temp : (outTempFn ? outTempFn(rows[i]) : 5);
    /* doby */
    const days = []; let cur = null;
    for (let i = 0; i < n; i++) { if (!cur || cur.d !== rows[i].d) { cur = { d: rows[i].d, m: rows[i].m, i0: i, i1: i, sum: 0, cnt: 0 }; days.push(cur); } cur.i1 = i; cur.sum += T[i]; cur.cnt++; }
    for (const dy of days) { dy.mean = dy.sum / dy.cnt; dy.heat = dy.mean < TBASE; dy.fuelDay = dy.heat || h.summerBurn; }
    /* zapotrzebowanie roczne */
    const cwuDay = h.persons * CWU_DAY, cwuYear = days.reduce((a, dy) => a + (dy.fuelDay ? cwuDay : 0), 0);
    const fuelKwhIn = h.coalT * KWH_COAL + h.woodM3 * KWH_WOOD, eta = h.eta / 100;
    let space, fuelKwh, fuelCost, pricePerKwh;
    if (h.src === 'fuel') {
      fuelKwh = fuelKwhIn; fuelCost = h.coalT * h.coalPrice + h.woodM3 * h.woodPrice;
      space = Math.max(0, fuelKwh * eta - cwuYear); pricePerKwh = fuelKwh > 0 ? fuelCost / fuelKwh : 0;
    } else {
      space = h.area * h.std; pricePerKwh = h.fuelType === 'coal' ? h.coalPrice / KWH_COAL : h.woodPrice / KWH_WOOD;
      fuelKwh = (space + cwuYear) / eta; fuelCost = fuelKwh * pricePerKwh;
    }
    const sumW = days.reduce((a, dy) => { if (!dy.heat) return a; for (let i = dy.i0; i <= dy.i1; i++) a += Math.max(0, TBASE - T[i]); return a; }, 0);
    /* symulacja godzinowa */
    const mats = !!h.mats, capM = mats ? Math.max(0, h.massK * h.overheat) : 0, cap = bufCap(h), cwuCap = 1.5 * cwuDay, lossB = LOSS_BUF_DAY * bufLit(h) / 1000 / 24, lossBld = .04, lossC = LOSS_CWU_DAY / 24;
    let buf = 0, bld = 0, tank = 0;
    const mon = Array.from({ length: 12 }, () => ({ space: 0, cwu: 0, dSpace: 0, dCwu: 0, elec: 0, saved: 0, demand: 0 }));
    const dayRes = [], dayMap = {};
    let elecTotal = 0;
    const FA = () => new Float32Array(n), HR = { buf: FA(), bld: FA(), tank: FA(), eC: FA(), eM: FA(), eS: FA(), dS: FA(), dC: FA(), sp: FA(), cw: FA(), spill: FA() };
    for (const dy of days) {
      let dem = 0, del = 0, dElec = 0, demS = 0, demC = 0, delS = 0, delC = 0;
      for (let i = dy.i0; i <= dy.i1; i++) {
        const row = rows[i], t = T[i], cp = cop(h.el, t);
        const sp = dy.heat && sumW > 0 ? space * Math.max(0, TBASE - t) / sumW : 0;
        const cw = dy.fuelDay ? cwuDay * CWU_PROFILE[row.h] : 0;
        bld *= 1 - lossBld; buf = Math.max(0, buf - Math.min(buf, lossB)); tank = Math.max(0, tank - Math.min(tank, lossC));
        /* kolejność: zasobnik CWU → maty (dom jako bufor, w sezonie) → bufor z wodą (cały rok, każda reszta nadwyżki) */
        let avail = Math.min(Math.max(0, row.spill || 0), h.kw), eC = 0, eM = 0, eB = 0;
        if (dy.fuelDay && cwuCap > 0) { const x = Math.min(avail, Math.max(0, cwuCap - tank) / cp); tank += x * cp; avail -= x; eC = x; }
        if (dy.heat && capM > 0) { const x = Math.min(avail, Math.max(0, capM - bld)); bld += x; avail -= x; eM = x; }
        if (cap > 0) { const x = Math.min(avail, Math.max(0, cap - buf) / cp); buf += x * cp; avail -= x; eB = x; }
        const e = eC + eM + eB;
        let dc = Math.min(cw, tank); tank -= dc; const dcb = Math.min(cw - dc, buf); buf -= dcb; dc += dcb;
        const dm = Math.min(sp, bld); bld -= dm; const dsb = Math.min(sp - dm, dy.heat ? buf : 0); buf -= dsb; const ds = dm + dsb;
        HR.buf[i] = buf; HR.bld[i] = bld; HR.tank[i] = tank; HR.eC[i] = eC; HR.eM[i] = eM; HR.eS[i] = eM + eB; HR.dS[i] = ds; HR.dC[i] = dc; HR.sp[i] = sp; HR.cw[i] = cw; HR.spill[i] = row.spill || 0;
        dem += sp + cw; del += ds + dc; dElec += e; demS += sp; demC += cw; delS += ds; delC += dc;
      }
      const f = dem > 1e-9 ? del / dem : 0, g = credit(f, h.partial / 100), savedUseful = g * dem;
      const M = mon[dy.m]; M.space += demS; M.cwu += demC; M.dSpace += delS; M.dCwu += delC; M.elec += dElec; M.saved += savedUseful; M.demand += dem;
      elecTotal += dElec; dayRes.push({ d: dy.d, dem, del, f, noFire: f >= NOFIRE && dem > 0 }); dayMap[dy.d] = { i0: dy.i0, f, dem, noFire: f >= NOFIRE && dem > 0, heat: dy.heat };
    }
    const demandTot = mon.reduce((a, x) => a + x.demand, 0), deliveredTot = mon.reduce((a, x) => a + x.dSpace + x.dCwu, 0), savedUsefulTot = mon.reduce((a, x) => a + x.saved, 0);
    const savedFuelKwh = eta > 0 ? savedUsefulTot / eta : 0, fuelSaving = savedFuelKwh * pricePerKwh, elecCost = elecTotal * h.sell;
    return {
      months: mon.map(x => ({ ...x, cover: x.demand > 1e-9 ? (x.dSpace + x.dCwu) / x.demand : null, coverCwu: x.cwu > 1e-9 ? x.dCwu / x.cwu : null, coverSpace: x.space > 1e-9 ? x.dSpace / x.space : null })),
      space, cwuYear, demand: demandTot, delivered: deliveredTot, cover: demandTot > 0 ? deliveredTot / demandTot : 0,
      elec: elecTotal, fuelKwh, fuelCost, pricePerKwh, savedFuelKwh, savedFuelPct: fuelKwh > 0 ? savedFuelKwh / fuelKwh : 0, fuelSaving, elecCost, net: fuelSaving - elecCost,
      noFireDays: dayRes.filter(x => x.noFire).length, heatDays: days.filter(x => x.heat).length, bufCap: cap, matsCap: capM, mats, hourly: HR, dayMap, avgCop: elecTotal > 0 ? deliveredTot / elecTotal : 0, warnFuelLow: h.src === 'fuel' && fuelKwh > 0 && fuelKwh * eta < cwuYear
    };
  }

  /* Finanse łączne: prąd (fin z finance()) + ogrzewanie; wzrost cen opału osobno od prądu. */
  function finance(e, fin, hs, h) {
    const invest = fin.invest + capex(h).total, elAnnual = fin.annual, out = { invest, values: [-invest], payback: null };
    let cum = -invest, raw = -invest;
    for (let y = 1; y <= e.horizon; y++) {
      const dg = Math.pow(1 - e.degrade / 100, y - 1);
      const cf = elAnnual * Math.pow(1 + e.priceGrowth / 100, y - 1) * dg + hs.fuelSaving * Math.pow(1 + h.fuelGrowth / 100, y - 1) * dg - hs.elecCost * Math.pow(1 + e.priceGrowth / 100, y - 1) - e.service - (e.replaceYear === y && e.capacity > 0 ? e.replaceCost : 0);
      const before = raw; raw += cf;
      if (out.payback === null && raw >= 0 && cf > 0) out.payback = y - 1 + clamp(-before / cf, 0, 1);
      cum += cf / Math.pow(1 + e.discount / 100, y); out.values.push(cum);
    }
    if (invest === 0) out.payback = 0;
    out.npv = cum; out.annual = elAnnual + hs.net; out.net = out.annual - e.service;
    return out;
  }
  return { defaults, clean, simulate, finance, capex, cop, bufCap, credit, KWH_COAL, KWH_WOOD, TBASE, CWU_DAY, NOFIRE };
})();
if (typeof module !== 'undefined') module.exports = Heating;
