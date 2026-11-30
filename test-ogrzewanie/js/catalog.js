/* Katalog klas urządzeń, profile domów i ustawienia domyślne.
   UWAGA: parametry to TYPOWE wartości klas sprzętu (nie konkretne produkty). Przed zakupem wpisz wartości
   z kart katalogowych (tryb ekspert → „Własne parametry”). Ceny: orientacyjne, brutto, edytowalne. */
'use strict';

/* ---------- Odbiorniki (katalog) ---------- */
const presets = {
  fridge: { key: 'fridge', name: 'Lodówka (moc średnia)', w: 45, hours: 24, start: 0, days: 'all', season: 'all', surge: 4 },
  cook: { key: 'cook', name: 'Gotowanie (płyta indukcyjna)', w: 1500, hours: 1, start: 18, days: 'all', season: 'all', surge: 1 },
  lights: { key: 'lights', name: 'Oświetlenie i multimedia', w: 250, hours: 5, start: 17, days: 'all', season: 'all', surge: 1 },
  water: { key: 'water', name: 'Bojler elektryczny', w: 2000, hours: 1.5, start: 13, days: 'all', season: 'all', surge: 1 },
  wash: { key: 'wash', name: 'Pralka (moc średnia)', w: 700, hours: 1.5, start: 12, days: 'weekend', season: 'all', surge: 2 },
  dish: { key: 'dish', name: 'Zmywarka', w: 900, hours: 1.5, start: 20, days: 'all', season: 'all', surge: 1.5 },
  heat: { key: 'heat', name: 'Pompa ciepła', w: 1500, hours: 10, start: 6, days: 'all', season: 'winter', surge: 1.5 },
  ev: { key: 'ev', name: 'Ładowarka samochodu elektrycznego', w: 3700, hours: 2, start: 22, days: 'work', season: 'all', surge: 1 },
  ac: { key: 'ac', name: 'Klimatyzacja', w: 800, hours: 6, start: 12, days: 'all', season: 'summer', surge: 2.5 },
  pump: { key: 'pump', name: 'Pompa wody / hydrofor', w: 600, hours: 1, start: 7, days: 'all', season: 'all', surge: 3 },
  heater: { key: 'heater', name: 'Grzejnik elektryczny / konwektor', w: 2000, hours: 24, start: 0, days: 'all', season: 'heating', tOn: 12, surge: 1 },
  floor: { key: 'floor', name: 'Elektryczne ogrzewanie podłogowe (maty)', w: 1500, hours: 24, start: 0, days: 'all', season: 'heating', tOn: 12, surge: 1 },
  eboiler: { key: 'eboiler', name: 'Ogrzewanie elektryczne domu (piec/kocioł) — zamiast węgla', w: 6000, hours: 24, start: 0, days: 'all', season: 'heating', tOn: 12, surge: 1.5 },
  freezer: { key: 'freezer', name: 'Zamrażarka', w: 40, hours: 24, start: 0, days: 'all', season: 'all', surge: 4 }
};

/* Dodatki wybierane „jednym kliknięciem” w kroku 1 */
const addons = [
  { key: 'heat', icon: '♨', title: 'Pompa ciepła', hint: 'ogrzewanie zimą ≈ +2 700 kWh/rok' },
  { key: 'ev', icon: '⚡', title: 'Auto elektryczne', hint: 'ładowanie w domu ≈ +1 900 kWh/rok' },
  { key: 'water', icon: '◍', title: 'Bojler elektryczny', hint: 'ciepła woda ≈ +1 100 kWh/rok' },
  { key: 'ac', icon: '❄', title: 'Klimatyzacja', hint: 'latem ≈ +880 kWh/rok' },
  { key: 'pump', icon: '≋', title: 'Pompa wody', hint: 'studnia / hydrofor, krótkie, duże piki' },
  { key: 'dish', icon: '◫', title: 'Zmywarka', hint: '≈ +490 kWh/rok' }
];

/* ---------- Profile domów (punkt startu) ---------- */
const profiles = {
  flat: { id: 'flat', title: 'Mieszkanie / mały dom', who: '1–2 osoby', baseW: 60, keys: ['fridge', 'cook', 'lights', 'wash'], phases: 1, photo: null },
  house: { id: 'house', title: 'Dom rodzinny', who: '3–5 osób', baseW: 105, keys: ['fridge', 'cook', 'lights', 'water', 'wash'], phases: 1, photo: 'monter' },
  heatpump: { id: 'heatpump', title: 'Dom z pompą ciepła', who: 'ogrzewanie elektryczne', baseW: 105, keys: ['fridge', 'cook', 'lights', 'water', 'wash', 'dish', 'heat'], phases: 3, photo: null },
  heatev: { id: 'heatev', title: 'Pompa ciepła + auto elektryczne', who: 'maksymalna elektryfikacja', baseW: 120, keys: ['fridge', 'cook', 'lights', 'water', 'wash', 'dish', 'heat', 'ev'], phases: 3, photo: null },
  cabin: { id: 'cabin', title: 'Domek / działka bez sieci', who: 'sezonowo lub całorocznie', baseW: 25, keys: ['fridge', 'lights', 'pump'], phases: 1, photo: 'domek' }
};

/* ---------- Katalog komponentów (typowe klasy) ---------- */
/* Panele: wp, voc, vmp, isc, imp [V/A przy STC], tcVoc/tcVmp/tcP [%/°C], wymiary [m], cena [zł] */
const catalog = {
  panels: [
    { id: 'p415', name: 'Standard 415 Wp', note: 'typowy panel monokrystaliczny, 108 ogniw', wp: 415, voc: 37.6, vmp: 31.5, isc: 14.0, imp: 13.2, tcVoc: -0.26, tcVmp: -0.34, tcP: -0.35, w: 1.72, h: 1.13, price: 430 },
    { id: 'p450', name: 'Mocny 450 Wp (N-type)', note: 'nowoczesny, niższy spadek mocy w upale', wp: 450, voc: 41.2, vmp: 34.4, isc: 13.9, imp: 13.1, tcVoc: -0.25, tcVmp: -0.30, tcP: -0.29, w: 1.76, h: 1.13, price: 520 },
    { id: 'p550', name: 'Duży format 550 Wp', note: 'wysokie napięcie — ogranicza długość łańcucha', wp: 550, voc: 49.6, vmp: 41.7, isc: 14.0, imp: 13.2, tcVoc: -0.27, tcVmp: -0.34, tcP: -0.35, w: 2.28, h: 1.13, price: 560 },
    { id: 'p600', name: 'Wielki format 600 Wp', note: 'bardzo wysokie napięcie — łatwo przekroczyć limit', wp: 600, voc: 53.5, vmp: 44.8, isc: 14.2, imp: 13.4, tcVoc: -0.26, tcVmp: -0.33, tcP: -0.34, w: 2.38, h: 1.13, price: 650 }
  ],
  /* Falowniki: acKw, surgeKw (chwilowo ~10 s), epsKw (moc przy braku sieci), phases, mppt (liczba wejść), strPerMppt,
     vdcMax, mpptMin/mpptMax (okno MPPT), startV, impMax/iscMax [A na wejście MPPT], maxPvKw (max moc PV DC),
     bat: 'LV'|'HV'|'none', vbMin/vbMax [V], batChargeKw/batDischargeKw, maxMods, gridTie (współpraca z siecią), standbyW, eff [%] */
  inverters: [
    { id: 'h3', name: 'Hybryda 3 kW · 1-faz.', note: 'mały dom, bateria 48 V', type: 'hybrid', phases: 1, acKw: 3, surgeKw: 4.5, epsKw: 3, mppt: 1, strPerMppt: 2, vdcMax: 500, mpptMin: 100, mpptMax: 430, startV: 90, impMax: 16, iscMax: 20, maxPvKw: 4.5, bat: 'LV', vbMin: 42, vbMax: 58, batChargeKw: 3, batDischargeKw: 3, maxMods: 4, gridTie: true, standbyW: 20, eff: 96.5, price: 5200 },
    { id: 'h5', name: 'Hybryda 5 kW · 1-faz.', note: 'uniwersalny, bateria 48 V', type: 'hybrid', phases: 1, acKw: 5, surgeKw: 7.5, epsKw: 5, mppt: 2, strPerMppt: 1, vdcMax: 550, mpptMin: 120, mpptMax: 450, startV: 100, impMax: 16, iscMax: 20, maxPvKw: 7.5, bat: 'LV', vbMin: 42, vbMax: 58, batChargeKw: 5.1, batDischargeKw: 5.1, maxMods: 8, gridTie: true, standbyW: 25, eff: 97, price: 6800 },
    { id: 'h5eco', name: 'Hybryda 5 kW · ekonomiczna', note: 'tańsza, ale zasilanie awaryjne tylko 3 kW', type: 'hybrid', phases: 1, acKw: 5, surgeKw: 6, epsKw: 3, mppt: 2, strPerMppt: 1, vdcMax: 500, mpptMin: 125, mpptMax: 425, startV: 100, impMax: 13, iscMax: 16, maxPvKw: 6.5, bat: 'LV', vbMin: 42, vbMax: 58, batChargeKw: 3, batDischargeKw: 3, maxMods: 4, gridTie: true, standbyW: 30, eff: 96, price: 5900 },
    { id: 'h8hv', name: 'Hybryda 8 kW · 3-faz. · HV', note: 'duży dom, bateria wysokonapięciowa', type: 'hybrid', phases: 3, acKw: 8, surgeKw: 12, epsKw: 8, mppt: 2, strPerMppt: 2, vdcMax: 1000, mpptMin: 160, mpptMax: 850, startV: 150, impMax: 16, iscMax: 22, maxPvKw: 12, bat: 'HV', vbMin: 160, vbMax: 600, batChargeKw: 8, batDischargeKw: 8, maxMods: 6, gridTie: true, standbyW: 35, eff: 97.6, price: 9800 },
    { id: 'h12hv', name: 'Hybryda 12 kW · 3-faz. · HV', note: 'bardzo duży dom / EV / pompa ciepła', type: 'hybrid', phases: 3, acKw: 12, surgeKw: 18, epsKw: 12, mppt: 2, strPerMppt: 2, vdcMax: 1000, mpptMin: 160, mpptMax: 850, startV: 150, impMax: 25, iscMax: 32, maxPvKw: 18, bat: 'HV', vbMin: 160, vbMax: 600, batChargeKw: 12, batDischargeKw: 12, maxMods: 6, gridTie: true, standbyW: 40, eff: 97.8, price: 13500 },
    { id: 'off5', name: 'Off-grid 5 kW · 48 V', note: 'bez sieci, duża przeciążalność', type: 'offgrid', phases: 1, acKw: 5, surgeKw: 10, epsKw: 5, mppt: 1, strPerMppt: 2, vdcMax: 500, mpptMin: 60, mpptMax: 450, startV: 80, impMax: 18, iscMax: 22, maxPvKw: 6, bat: 'LV', vbMin: 42, vbMax: 58, batChargeKw: 5.1, batDischargeKw: 5, maxMods: 8, gridTie: false, standbyW: 40, eff: 93, price: 4200 },
    { id: 'off8', name: 'Off-grid 8 kW · 48 V', note: 'bez sieci, większy dom lub warsztat', type: 'offgrid', phases: 1, acKw: 8, surgeKw: 16, epsKw: 8, mppt: 2, strPerMppt: 1, vdcMax: 500, mpptMin: 90, mpptMax: 450, startV: 100, impMax: 18, iscMax: 22, maxPvKw: 11, bat: 'LV', vbMin: 42, vbMax: 58, batChargeKw: 6.1, batDischargeKw: 8, maxMods: 12, gridTie: false, standbyW: 55, eff: 93, price: 7400 },
    { id: 'ong6', name: 'On-grid 6 kW (bez magazynu)', note: 'najtańszy; nie obsługuje baterii', type: 'ongrid', phases: 1, acKw: 6, surgeKw: 6, epsKw: 0, mppt: 2, strPerMppt: 1, vdcMax: 600, mpptMin: 90, mpptMax: 520, startV: 80, impMax: 16, iscMax: 20, maxPvKw: 9, bat: 'none', vbMin: 0, vbMax: 0, batChargeKw: 0, batDischargeKw: 0, maxMods: 0, gridTie: true, standbyW: 8, eff: 98, price: 4300 }
  ],
  /* Baterie: kind LV (moduły równolegle) | HV (moduły szeregowo), kwh/moduł, vNom/vMin/vMax na moduł, chargeA/dischargeA na moduł (LV)
     lub na stos (HV), etaC/etaD [%] */
  batteries: [
    { id: 'none', name: 'Bez magazynu', note: 'sama fotowoltaika', kind: 'none', kwh: 0, vNom: 0, vMin: 0, vMax: 0, chargeA: 0, dischargeA: 0, etaC: 96, etaD: 96, price: 0 },
    { id: 'lv5', name: 'Moduł LV 5,12 kWh', note: '51,2 V · LiFePO4 · łączone równolegle', kind: 'LV', kwh: 5.12, vNom: 51.2, vMin: 44.8, vMax: 57.6, chargeA: 50, dischargeA: 100, etaC: 96, etaD: 96, price: 6800 },
    { id: 'lv10', name: 'Moduł LV 10,24 kWh', note: '51,2 V · LiFePO4 · większy, mniej połączeń', kind: 'LV', kwh: 10.24, vNom: 51.2, vMin: 44.8, vMax: 57.6, chargeA: 100, dischargeA: 200, etaC: 96, etaD: 96, price: 12500 },
    { id: 'hv4', name: 'Moduł HV 3,84 kWh', note: '76,8 V/moduł · łączone w szereg (stos)', kind: 'HV', kwh: 3.84, vNom: 76.8, vMin: 67.2, vMax: 86.4, chargeA: 25, dischargeA: 25, etaC: 97, etaD: 97, price: 5600 }
  ],
  /* Koszty montażu i pozostałe (orientacyjnie, zł brutto) */
  install: { base: 3500, perPanel: 180, perBatModule: 600, offgridExtra: 1800 }
};

const cities = [
  { id: 'wawa', name: 'Warszawa', lat: 52.23, lon: 21.01 }, { id: 'krk', name: 'Kraków', lat: 50.06, lon: 19.94 },
  { id: 'lod', name: 'Łódź', lat: 51.76, lon: 19.46 }, { id: 'wro', name: 'Wrocław', lat: 51.11, lon: 17.04 },
  { id: 'poz', name: 'Poznań', lat: 52.41, lon: 16.93 }, { id: 'gda', name: 'Gdańsk', lat: 54.35, lon: 18.65 },
  { id: 'szc', name: 'Szczecin', lat: 53.43, lon: 14.55 }, { id: 'byd', name: 'Bydgoszcz', lat: 53.12, lon: 18.01 },
  { id: 'lub', name: 'Lublin', lat: 51.25, lon: 22.57 }, { id: 'bia', name: 'Białystok', lat: 53.13, lon: 23.16 },
  { id: 'kat', name: 'Katowice', lat: 50.26, lon: 19.02 }, { id: 'kie', name: 'Kielce', lat: 50.87, lon: 20.63 },
  { id: 'rze', name: 'Rzeszów', lat: 50.04, lon: 22.0 }, { id: 'ols', name: 'Olsztyn', lat: 53.78, lon: 20.49 },
  { id: 'opo', name: 'Opole', lat: 50.67, lon: 17.93 }, { id: 'zgo', name: 'Zielona Góra', lat: 51.94, lon: 15.51 },
  { id: 'gor', name: 'Gorzów Wielkopolski', lat: 52.74, lon: 15.24 }, { id: 'tor', name: 'Toruń', lat: 53.01, lon: 18.6 },
  { id: 'czs', name: 'Częstochowa', lat: 50.8, lon: 19.12 }, { id: 'rad', name: 'Radom', lat: 51.4, lon: 21.15 },
  { id: 'plo', name: 'Płock', lat: 52.55, lon: 19.7 }, { id: 'kal', name: 'Kalisz', lat: 51.76, lon: 18.09 },
  { id: 'kon', name: 'Konin', lat: 52.22, lon: 18.25 }, { id: 'leg', name: 'Legnica', lat: 51.21, lon: 16.16 },
  { id: 'wal', name: 'Wałbrzych', lat: 50.77, lon: 16.28 }, { id: 'jgo', name: 'Jelenia Góra', lat: 50.9, lon: 15.73 },
  { id: 'kos', name: 'Koszalin', lat: 54.19, lon: 16.17 }, { id: 'slu', name: 'Słupsk', lat: 54.46, lon: 17.03 },
  { id: 'gdy', name: 'Gdynia', lat: 54.52, lon: 18.53 }, { id: 'elb', name: 'Elbląg', lat: 54.16, lon: 19.4 },
  { id: 'ket', name: 'Ełk', lat: 53.82, lon: 22.36 }, { id: 'sup', name: 'Suwałki', lat: 54.1, lon: 22.93 },
  { id: 'lom', name: 'Łomża', lat: 53.18, lon: 22.07 }, { id: 'sie', name: 'Siedlce', lat: 52.17, lon: 22.29 },
  { id: 'zam', name: 'Zamość', lat: 50.72, lon: 23.25 }, { id: 'cha', name: 'Chełm', lat: 51.14, lon: 23.47 },
  { id: 'prz', name: 'Przemyśl', lat: 49.78, lon: 22.77 }, { id: 'tar', name: 'Tarnów', lat: 50.01, lon: 20.99 },
  { id: 'nsa', name: 'Nowy Sącz', lat: 49.62, lon: 20.69 }, { id: 'bbi', name: 'Bielsko-Biała', lat: 49.82, lon: 19.06 },
  { id: 'gli', name: 'Gliwice', lat: 50.29, lon: 18.67 }, { id: 'rcz', name: 'Rybnik', lat: 50.1, lon: 18.55 },
  { id: 'sos', name: 'Sosnowiec', lat: 50.29, lon: 19.1 }, { id: 'pil', name: 'Piła', lat: 53.15, lon: 16.74 },
  { id: 'les', name: 'Leszno', lat: 51.84, lon: 16.57 }, { id: 'pio', name: 'Piotrków Trybunalski', lat: 51.41, lon: 19.7 },
  { id: 'sko', name: 'Skierniewice', lat: 51.96, lon: 20.15 }, { id: 'zak', name: 'Zakopane', lat: 49.3, lon: 19.95 },
  { id: 'bie', name: 'Bieszczady (Ustrzyki Dolne)', lat: 49.43, lon: 22.59 }, { id: 'swi', name: 'Świnoujście', lat: 53.91, lon: 14.25 },
  { id: 'ust', name: 'Ustka', lat: 54.58, lon: 16.86 }, { id: 'mik', name: 'Mikołajki', lat: 53.8, lon: 21.57 }
];

const byId = (list, id) => list.find(x => x.id === id) || list[0];

function profileDevices(p) { return p.keys.map(k => JSON.parse(JSON.stringify(presets[k]))); }

/* ---------- Ustawienia domyślne ---------- */
const defaults = {
  /* wybór sprzętu i układ */
  panelId: 'p450', panels: 12, series: 0, invId: 'h5', batId: 'lv5', batCount: 2, autoCost: true, costRef: null, otherCostUser: 0, replaceCostUser: 0, tMin: -20, roofM2: 0, housePhases: 1, profile: 'house', loadScale: 1, annualTarget: 0, city: 'krk', customPanel: null, customInv: null, customBat: null,
  /* pola silnika (nadpisywane z katalogu przez effective()) */
  watts: 450, inverter: 5, tilt: 35, azimuth: 0, loss: 14, tempCoef: -0.35, standby: 25, mode: 'hybrid', capacity: 10, socMin: 10, socMax: 95, charge: 3, discharge: 3, etaC: 95, etaD: 95, gridCharge: false, baseW: 105,
  devices: [presets.fridge, presets.cook, presets.lights, presets.water, presets.wash],
  tariff: 'G12w', flat: 1.15, cheap: 0.72, peak: 1.36, mid: 1.02, fixed: 35, nightStart: 22, nightEnd: 6, dayStart: 13, dayEnd: 15, morningStart: 7, morningEnd: 13, winterStart: 16, winterEnd: 21, summerStart: 19, summerEnd: 22,
  pvCost: 18000, batCost: 18000, otherCost: 4500, grant: 0, service: 250, priceGrowth: 3, degrade: 0.7, discount: 5, horizon: 20, replaceYear: 13, replaceCost: 8500, lat: 50.06, lon: 19.94, year: 2023, forecastSOC: 50,
  heat: Heating.defaults()
};
