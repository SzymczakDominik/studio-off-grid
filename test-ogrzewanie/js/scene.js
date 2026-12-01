/* Scena symulacji: bryłowy (izometryczny) rysunek na canvasie, jasna paleta dopasowana do reszty aplikacji.
   Układ i sposób rysowania brył oparty na wersji 0.4; kolory zostały rozjaśnione (dzień pastelowy, noc zmierzchowa).
   API: Scene.mount(canvas), Scene.resize(), Scene.paint(state), Scene.composite(now) → czy trwa animacja strumieni. */
'use strict';
const Scene = (() => {
  const W = 820, HT = 350;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mixA = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const rgb = a => 'rgb(' + a.map(Math.round).join(',') + ')';
  const mix = (a, b, t) => rgb(mixA(a, b, t));
  const seed = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return s - Math.floor(s); };
  let canvas = null, cx = null, back = null, bx = null, light = 1, paths = [], S = null;
  /* T(noc, dzień): kolor zależny od jasności nieba */
  const T = (night, day) => mix(night, day, light);

  /* Układ sceny (współrzędne płótna 820×350): lewa strona — panele i sieć, środek — falownik nad magazynem, prawa — dom i bufor.
     Etykiety HTML (index.html) leżą zawsze pod lub nad bryłą, a trasy przepływów omijają bryły i etykiety. */
  const POS = { pv: [30, 205], inverter: [300, 200], house: [520, 215], grid: [175, 300], battery: [300, 305], heat: [705, 275] };
  const ROUTES = {
    pv: ['#f2a516', [[178, 183], [228, 187], [252, 162], [300, 162]]],
    house: ['#12b5c6', [[377, 158], [430, 156], [470, 204], [520, 204]]],
    heat: ['#e0584a', [[372, 196], [455, 226], [610, 270], [696, 248]]],
    heatMats: ['#e0584a', [[372, 196], [420, 236], [490, 246], [548, 228]]],
    grid: ['#7c83f0', [[228, 298], [262, 298], [266, 204], [312, 192]]],
    battery: ['#35b86a', [[350, 203], [350, 222], [349, 236], [349, 256]]]
  };

  /* ---------- Prymitywy ---------- */
  function polygon(g, pts, color, edge, width = 1) { g.beginPath(); for (const [x, y] of pts) g.lineTo(x, y); g.closePath(); g.fillStyle = color; g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = width; g.stroke(); } }
  function line(g, pts, color, width = 1) { g.beginPath(); for (const [x, y] of pts) g.lineTo(x, y); g.strokeStyle = color; g.lineWidth = width; g.stroke(); }
  function circle(g, x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill(); }
  function rectangle(g, x, y, w, h, r, color, edge) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = color; g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = 1; g.stroke(); } }
  function gradient(g, x1, y1, x2, y2, stops) { const f = g.createLinearGradient(x1, y1, x2, y2); for (const [p, c] of stops) f.addColorStop(p, c); return f; }
  function glow(g, x, y, r, color) { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, color); f.addColorStop(1, 'rgba(255,255,255,0)'); circle(g, x, y, r, f); }
  function shape(g, x, y, rx, ry, color) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = color; g.fill(); }

  function trees(g, x, y, size, tint) {
    line(g, [[x, y], [x, y - size * .78]], tint, Math.max(1, size * .07));
    for (let i = 0; i < 3; i++) { const top = y - size + i * size * .21, w = size * (.13 + .04 * i); polygon(g, [[x, top], [x + w, top + size * .5], [x - w, top + size * .5]], tint); }
  }
  function ridge(g, color, y, amp, phase) {
    const pts = Array.from({ length: 83 }, (_, i) => { const x = i * 10; return [x, y + amp * (Math.sin(x * .014 + phase) * .42 + Math.sin(x * .006 + phase * 2) * .60 + Math.sin(x * .029 + phase) * .10)]; });
    polygon(g, [...pts, [820, 350], [0, 350]], color);
    return pts;
  }

  /* ---------- Niebo i krajobraz ---------- */
  const stars = Array.from({ length: 90 }, (_, i) => ({ x: seed(i * 3) * 820, y: 8 + seed(i * 3 + 1) * 125, r: .35 + seed(i * 3 + 2) * .95, o: .3 + seed(i) * .6 }));
  const clouds = Array.from({ length: 9 }, (_, i) => ({ x: seed(210 + i) * 850 - 20, y: 24 + seed(380 + i) * 80, w: 30 + seed(560 + i) * 46, h: 5 + seed(670 + i) * 4 }));
  function sky(h, sr, ss) {
    const edge = Math.min(h - sr, ss - h), night = 24 - (ss - sr);
    return {
      light: smooth(-1, 2.3, edge), twilight: Math.exp(-Math.pow((edge - .05) / 1.52, 2)),
      sun: edge > -.65, df: (h - sr) / Math.max(.5, ss - sr),
      moon: edge < .35, nf: h > ss ? (h - ss) / night : (h + 24 - ss) / night
    };
  }
  function landscape(g, k, s) {
    g.fillStyle = gradient(g, 0, 0, 0, 230, [[0, T([62, 78, 136], [96, 184, 230])], [.5, T([112, 126, 178], [156, 216, 238])], [.78, T([172, 168, 208], [210, 238, 240])], [1, T([206, 196, 212], [242, 249, 240])]]);
    g.fillRect(0, 0, W, HT);
    g.fillStyle = gradient(g, 0, 49, 0, 208, [[0, 'rgba(255,255,255,0)'], [.36, 'rgba(206,130,190,' + k.twilight * .2 + ')'], [.7, 'rgba(255,170,110,' + k.twilight * .5 + ')'], [1, 'rgba(255,255,255,0)']]);
    g.fillRect(0, 49, W, 160);
    for (const st of stars) circle(g, st.x, st.y, st.r, 'rgba(240,248,255,' + st.o * (1 - k.light) * (1 - k.twilight * .75) * (.86 + .14 * Math.sin(s.hour * 6 + st.x * .083)) + ')');
    if (k.sun) {
      const x = 86 + k.df * 648, y = 147 - Math.sin(clamp(k.df, 0, 1) * Math.PI) * 113, a = 1 - smooth(144, 168, y);
      g.save(); g.globalAlpha = a * (1 - s.cloud * .35);
      glow(g, x, y, 150, 'rgba(255,196,110,' + (.26 + .3 * k.twilight) + ')');
      glow(g, x, y, 46, 'rgba(255,226,150,.75)');
      circle(g, x, y, 12.5, '#fff6dc'); g.restore();
    }
    if (k.moon) {
      const x = 100 + clamp(k.nf, 0, 1) * 620, y = 148 - Math.sin(clamp(k.nf, 0, 1) * Math.PI) * 102;
      g.save(); g.globalAlpha = (1 - smooth(142, 168, y)) * (1 - k.light * .7);
      glow(g, x, y, 50, 'rgba(190,210,255,.5)');
      g.beginPath(); g.arc(x, y, 11, -1.0, 2.1, false); g.arc(x - 5.3, y - 3.6, 10.4, 1.3, -.7, true); g.closePath(); g.fillStyle = '#f4f8ff'; g.fill(); g.restore();
    }
    const n = Math.ceil(clouds.length * (.3 + .7 * s.cloud));
    for (let i = 0; i < n; i++) {
      const c = clouds[i], x = (((c.x + s.hour * 9) % 920) + 920) % 920 - 50, a = (.34 + .4 * s.cloud) * (.3 + .7 * k.light);
      const col = mix([196, 200, 236], [255, 255, 255], k.light);
      g.save(); g.globalAlpha = a;
      shape(g, x, c.y, c.w, c.h, col); shape(g, x - c.w * .35, c.y + 2, c.w * .55, c.h * .9, col); shape(g, x + c.w * .38, c.y + 3, c.w * .6, c.h * .8, col);
      g.restore();
    }
    ridge(g, T([84, 96, 140], [156, 204, 200]), 146, 29, 1.4);
    ridge(g, T([70, 86, 128], [124, 184, 172]), 163, 29, 3.2);
    const hill = ridge(g, T([58, 78, 112], [98, 164, 140]), 184, 20, 5.2);
    for (let i = 3; i < 80; i += 2) { const [x, y] = hill[i]; trees(g, x + (seed(i) - .5) * 12, y + 7, 8 + seed(i + 20) * 20, T([48, 68, 100], [72, 132, 108])); }
    ridge(g, T([52, 72, 106], [88, 154, 126]), 211, 14, 7);
    g.fillStyle = gradient(g, 0, 205, 0, HT, [[0, 'rgba(255,255,255,0)'], [.35, T([72, 90, 126], [160, 208, 176])], [1, T([58, 74, 112], [208, 234, 216])]]);
    g.fillRect(0, 205, W, HT - 205);
    for (let i = 0; i < 200; i++) { const x = seed(i + 710) * 820, y = 214 + seed(i + 950) * 132; line(g, [[x, y], [x + 1 + seed(i + 1250) * 4, y - .9]], 'rgba(' + (light > .5 ? '255,255,255' : '170,184,230') + ',' + (.1 + seed(i) * .16) + ')', .8); }
  }

  /* ---------- Bryły (jeden rzut dla wszystkich wierzchołków) ---------- */
  const projector = (x, y) => (u, v, z = 0) => [x + u + .65 * v, y - .36 * v - z];
  const EDGE = () => T([140, 156, 196], [88, 124, 136]) ;
  function face(g, p, pts, color, edge, width = 1) { polygon(g, pts.map(q => p(...q)), color, edge, width); }
  function detail(g, p, pts, color, width = 1) { line(g, pts.map(q => p(...q)), color, width); }
  function prism(g, p, [x0, x1, d0, d1, z0, z1], [front, side, top], edge) {
    face(g, p, [[x0, d0, z0], [x1, d0, z0], [x1, d0, z1], [x0, d0, z1]], front, edge);
    face(g, p, [[x1, d0, z0], [x1, d1, z0], [x1, d1, z1], [x1, d0, z1]], side, edge);
    face(g, p, [[x0, d0, z1], [x1, d0, z1], [x1, d1, z1], [x0, d1, z1]], top, edge);
  }
  function footing(g, p, width, depth, margin = 6, height = 4) {
    const [x, y] = p(width / 2, depth / 2, -height);
    shape(g, x + 5, y + 5, (width + .65 * depth) / 2 + margin + 12, 13, 'rgba(34,70,84,.2)');
    prism(g, p, [-margin, width + margin, -margin, depth + margin, -height, 0], [T([78, 92, 124], [206, 220, 220]), T([60, 74, 106], [176, 194, 196]), T([112, 126, 156], [232, 242, 240])], 'rgba(80,110,122,.35)');
  }
  function panels(g, x, y, act) {
    const p = projector(x, y), width = 143, depth = 51, tilt = v => 17 + v * .64;
    for (const u of [12, 131]) for (const v of [7, 44]) {
      prism(g, p, [u - 4, u + 4, v - 4, v + 4, -3, 0], [T([78, 92, 124], [186, 200, 202]), T([60, 74, 106], [150, 168, 172]), T([112, 126, 156], [214, 226, 226])]);
      detail(g, p, [[u, v, 0], [u, v, tilt(v)]], T([150, 164, 196], [150, 170, 176]), 2.8);
    }
    face(g, p, [[0, 0, tilt(0)], [width, 0, tilt(0)], [width, depth, tilt(depth)], [0, depth, tilt(depth)]], '#17435c', mix([225, 240, 246], [255, 214, 140], act), 1.8);
    for (let col = 0; col < 7; col++) for (let row = 0; row < 3; row++) {
      const u = 3 + col * 20, v = 2 + row * 16;
      const tile = gradient(g, x, y - 90, x + 80, y - 12, [[0, mix([46, 98, 138], [74, 156, 176], act)], [.57, '#23597a'], [1, '#12395c']]);
      face(g, p, [[u, v, tilt(v)], [u + 18, v, tilt(v)], [u + 18, v + 14, tilt(v + 14)], [u, v + 14, tilt(v + 14)]], tile, 'rgba(170,222,230,.75)', .6);
      detail(g, p, [[u + 13, v + 2, tilt(v + 2)], [u + 13, v + 12, tilt(v + 12)]], 'rgba(214,240,244,.4)', .55);
    }
    detail(g, p, [[0, 0, tilt(0) - 3], [width, 0, tilt(0) - 3], [width, depth, tilt(depth) - 3]], T([150, 166, 200], [208, 224, 228]), 2);
    circle(g, ...p(width, 7, tilt(7) - 2), 2.4, '#ffd88a');
  }
  function house(g, x, y, lit) {
    const p = projector(x, y), w = 94, d = 60, h = 50;
    trees(g, x + w + d * .65 + 20, y - 13, 39, T([48, 68, 100], [78, 140, 112]));
    footing(g, p, w, d, 7, 5);
    const siding = T([100, 112, 142], [250, 245, 234]), flank = T([76, 88, 118], [226, 218, 204]);
    face(g, p, [[0, 0, 0], [w, 0, 0], [w, 0, h], [w / 2, 0, h + 29], [0, 0, h]], siding, EDGE());
    face(g, p, [[w, 0, 0], [w, d, 0], [w, d, h], [w, 0, h]], flank, EDGE());
    for (let z = 9; z < 49; z += 8) detail(g, p, [[0, 0, z], [w, 0, z], [w, d, z]], 'rgba(120,130,130,.16)', .8);
    const over = 6;
    face(g, p, [[-over, -6, h - 4], [w / 2, -6, h + 30], [w / 2, d + 7, h + 30], [-over, d + 7, h - 4]], T([66, 84, 124], [124, 162, 190]), EDGE());
    const rf = gradient(g, x + 25, y - 112, x + 115, y - 44, [[0, T([84, 102, 142], [150, 188, 210])], [1, T([50, 66, 104], [88, 128, 156])]]);
    face(g, p, [[w / 2, -6, h + 30], [w + over, -6, h - 4], [w + over, d + 7, h - 4], [w / 2, d + 7, h + 30]], rf, EDGE());
    for (let i = 1; i <= 7; i++) { const u = w / 2 + (w / 2 + over) * i / 8, z = h + 30 - 34 * i / 8; detail(g, p, [[u, -6, z], [u, d + 7, z]], 'rgba(255,255,255,.34)', .8); }
    detail(g, p, [[-over, -6, h - 4], [w / 2, -6, h + 30], [w + over, -6, h - 4]], T([170, 184, 216], [236, 244, 246]), 1.7);
    prism(g, p, [66, 77, 28, 39, 58, 94], [T([110, 82, 78], [196, 128, 108]), T([86, 64, 66], [166, 104, 90]), T([130, 100, 96], [214, 150, 128])], EDGE());
    face(g, p, [[64, 26, 94], [79, 26, 94], [79, 41, 94], [64, 41, 94]], T([70, 84, 114], [120, 146, 160]), EDGE());
    face(g, p, [[44, 0, 0], [61, 0, 0], [61, 0, 31], [44, 0, 31]], T([44, 58, 90], [92, 126, 140]), EDGE());
    detail(g, p, [[57, 0, 13], [57, 0, 16]], '#f2f6f2', 1);
    const win = (u, v, side) => {
      const m = side ? (a, z) => [u, v + a, z] : (a, z) => [u + a, v, z];
      if (lit > 0) glow(g, ...p(...m(8, 25)), 22, 'rgba(255,196,100,' + lit * .5 + ')');
      face(g, p, [m(0, 17), m(17, 17), m(17, 35), m(0, 35)], mix(T([64, 82, 112], [178, 218, 230]).match(/\d+/g).map(Number), [255, 222, 150], lit), '#ffffff', 1.3);
      face(g, p, [m(-2, 16), m(19, 16), m(19, 14), m(-2, 14)], T([84, 98, 128], [236, 232, 220]), 'rgba(90,110,110,.25)', .6);
      detail(g, p, [m(8.5, 17), m(8.5, 35)], 'rgba(255,255,255,.85)', .9);
      detail(g, p, [m(0, 26), m(17, 26)], 'rgba(255,255,255,.85)', .9);
    };
    win(13, 0, false); win(69, 0, false); win(w, 22, true);
    face(g, p, [[39, -11, -3], [64, -11, -3], [64, 0, -3], [39, 0, -3]], T([96, 108, 134], [206, 214, 206]), 'rgba(90,110,110,.3)');
  }
  function inverter(g, x, y, on) {
    const p = projector(x, y), w = 67, d = 24;
    footing(g, p, w, d, 5, 4);
    prism(g, p, [8, w - 8, 3, d - 3, 0, 9], [T([84, 100, 128], [196, 212, 216]), T([66, 80, 108], [168, 188, 194]), T([110, 124, 152], [226, 236, 238])]);
    if (on) glow(g, x + w / 2, y - 42, 60, 'rgba(60,220,236,.28)');
    prism(g, p, [0, w, 0, d, 9, 80], [gradient(g, x, y - 80, x, y - 9, [[0, T([100, 116, 146], [250, 253, 253])], [1, T([70, 86, 116], [208, 226, 232])]]), T([56, 70, 100], [180, 204, 212]), T([124, 138, 168], [255, 255, 255])], EDGE());
    rectangle(g, x + 8, y - 69, w - 16, 37, 5, T([24, 40, 66], [30, 66, 82]), T([90, 150, 170], [120, 190, 204]));
    line(g, Array.from({ length: 42 }, (_, i) => [x + 14 + i * .94, y - 51 - Math.sin(i / 41 * 2 * Math.PI) * 7]), on ? '#8ef6ff' : 'rgba(150,185,195,.8)', 1.9);
    for (let i = 0; i < 3; i++) circle(g, x + 23 + i * 10, y - 22, 1.7, on ? '#8cf0b8' : 'rgba(160,180,186,.9)');
  }
  function battery(g, x, y, soc, has) {
    const p = projector(x, y), w = 77, d = 34;
    g.save(); g.globalAlpha = has ? 1 : .42;
    footing(g, p, w, d, 5, 4);
    prism(g, p, [6, w - 6, 3, d - 3, 0, 4], [T([60, 84, 90], [176, 198, 196]), T([48, 70, 80], [150, 174, 176]), T([90, 112, 118], [214, 230, 226])]);
    prism(g, p, [0, w, 0, d, 4, 45], [gradient(g, x, y - 45, x, y - 4, [[0, T([84, 112, 114], [248, 252, 249])], [1, T([54, 80, 88], [200, 224, 216])]]), T([46, 70, 80], [176, 204, 198]), T([104, 130, 132], [255, 255, 255])], EDGE());
    rectangle(g, x + 10, y - 36, 54, 19, 4, T([26, 44, 56], [34, 64, 66]), T([100, 160, 140], [130, 196, 168]));
    rectangle(g, x + 64, y - 30, 3, 7, 1, '#8fcfae');
    rectangle(g, x + 14, y - 32, 46, 11, 3, T([40, 66, 66], [46, 84, 80]));
    if (soc > 0) rectangle(g, x + 14, y - 32, 46 * clamp(soc / 100, 0, 1), 11, 2, soc < 15 ? '#f08a7a' : soc < 40 ? '#f4c06a' : '#8be6a6');
    for (let i = 1; i < 5; i++) line(g, [[x + 14 + i * 9.2, y - 32], [x + 14 + i * 9.2, y - 21]], 'rgba(20,44,50,.5)', .8);
    for (let i = 0; i < 6; i++) detail(g, p, [[w, 9 + i * 3, 14], [w, 9 + i * 3, 21]], 'rgba(110,140,134,.55)', .75);
    g.restore();
  }
  /* zbiornik bufora ciepła: pionowy walec w izolacji, szybka poziomu z gradientem ciepła */
  function heatTank(g, x, y, pct, flow, mats) {
    g.save();
    shape(g, x + 22, y + 3, 34, 9, 'rgba(34,70,84,.22)');
    const body = gradient(g, x, 0, x + 44, 0, [[0, T([84, 100, 128], [214, 226, 228])], [.45, T([116, 132, 160], [252, 254, 254])], [1, T([60, 76, 106], [178, 198, 204])]]);
    g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x, y - 74); g.ellipse(x + 22, y - 74, 22, 7, 0, Math.PI, 0, false); g.lineTo(x + 44, y - 8); g.ellipse(x + 22, y - 8, 22, 7, 0, 0, Math.PI, false); g.closePath();
    g.fillStyle = body; g.fill(); g.strokeStyle = EDGE(); g.lineWidth = 1.2; g.stroke();
    for (const zz of [22, 44, 62]) { g.beginPath(); g.ellipse(x + 22, y - zz, 22, 6.2, 0, 0, Math.PI); g.strokeStyle = 'rgba(88,124,136,.28)'; g.lineWidth = .9; g.stroke(); }
    shape(g, x + 22, y - 74, 22, 7, T([120, 136, 164], [255, 255, 255])); g.strokeStyle = EDGE(); g.beginPath(); g.ellipse(x + 22, y - 74, 22, 7, 0, 0, Math.PI * 2); g.stroke();
    rectangle(g, x + 15, y - 66, 14, 52, 5, T([26, 42, 62], [38, 66, 78]), T([100, 150, 160], [130, 186, 196]));
    const hh = 48 * clamp(pct / 100, 0, 1);
    if (hh > .5) { g.save(); g.beginPath(); g.roundRect(x + 17, y - 64, 10, 48, 4); g.clip(); const f = gradient(g, 0, y - 16, 0, y - 64, [[0, '#f0a63b'], [1, '#e0584a']]); g.fillStyle = f; g.fillRect(x + 17, y - 16 - hh, 10, hh); g.restore(); }
    /* grzałka / przyłącze elektryczne z lewej strony, do którego dochodzi trasa przepływu */
    rectangle(g, x - 10, y - 36, 11, 15, 3, T([66, 82, 112], [206, 216, 218]), EDGE());
    circle(g, x - 4.5, y - 28.5, 2, flow > .02 ? '#ffb070' : T([120, 136, 160], [150, 168, 172]));
    /* króciec z góry */
    rectangle(g, x + 19, y - 86, 6, 10, 2, T([84, 100, 128], [182, 198, 202]), EDGE());
    rectangle(g, x + 3, y - 4, 4, 9, 1, T([60, 76, 106], [140, 158, 164])); rectangle(g, x + 37, y - 4, 4, 9, 1, T([60, 76, 106], [140, 158, 164]));
    if (flow > .02) glow(g, x + 22, y - 40, 44, 'rgba(240,120,70,' + (.12 + .2 * smooth(0, 1.5, flow)) + ')');
    g.restore();
  }
  /* maty grzewcze bez bufora: czerwona poświata pod domem, jasność = ile ciepła zgromadziły mury */
  function matsGlow(g, pct, flow) {
    const a = .12 + .5 * clamp(pct / 100, 0, 1) + (flow > .02 ? .12 : 0), [hx, hy] = POS.house;
    g.save(); shape(g, hx + 66, hy + 8, 88, 15, 'rgba(240,110,70,' + a.toFixed(2) + ')');
    for (let i = 0; i < 6; i++) line(g, [[hx + 18 + i * 20, hy + 7], [hx + 26 + i * 20, hy + 11], [hx + 34 + i * 20, hy + 7]], 'rgba(224,88,74,' + (.35 + .4 * clamp(pct / 100, 0, 1)).toFixed(2) + ')', 1.4);
    g.restore();
  }
  function pylon(g, x, y, off) {
    const p = projector(x, y), steel = off ? T([130, 144, 168], [172, 188, 192]) : T([176, 190, 220], [100, 128, 140]);
    const corner = (i, w, z) => [25 + (i % 2 ? 1 : -1) * w, 16 + (i > 1 ? 1 : -1) * w * .61, z];
    for (let i = 0; i < 4; i++) {
      const [a, b] = corner(i, 23, 0);
      prism(g, p, [a - 4, a + 4, b - 4, b + 4, -3, 0], [T([78, 92, 124], [170, 186, 188]), T([60, 74, 106], [146, 164, 168]), T([112, 126, 156], [208, 220, 220])]);
      detail(g, p, [corner(i, 23, 0), corner(i, 6, 83)], steel, 1.6);
    }
    for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) for (let i = 0; i < 4; i++) {
      const z = i * 20, top = z + 20, lw = 23 - 17 * z / 83, tw = 23 - 17 * top / 83;
      detail(g, p, [corner(a, lw, z), corner(b, lw, z), corner(a, tw, top), corner(b, tw, top), corner(a, lw, z)], steel, .95);
    }
    for (const [z, w] of [[75, 32], [61, 28], [47, 24]]) detail(g, p, [[25 - w, 16, z - 6], [25 - w, 16, z], [25 + w, 16, z], [25 + w, 16, z - 6]], steel, 1.5);
  }

  /* ---------- Strumienie energii ---------- */
  function bez(points, t) { const q = 1 - t, v = [q * q * q, 3 * q * q * t, 3 * q * t * t, t * t * t]; return points.reduce(([x, y], p, i) => [x + p[0] * v[i], y + p[1] * v[i]], [0, 0]); }
  function curves(g) {
    for (const { id, amount, reverse } of paths) {
      const [color, pts] = ROUTES[id], active = amount > 1e-6, str = smooth(0, .12, amount);
      if (id === 'grid' && S.off) continue;
      g.save(); g.globalAlpha = active ? .45 + .55 * str : 1;
      g.beginPath(); g.moveTo(...pts[0]); g.bezierCurveTo(...pts[1], ...pts[2], ...pts[3]);
      g.strokeStyle = active ? color : 'rgba(86,118,128,.38)'; g.lineWidth = active ? 2.6 : 1.5;
      if (active) { g.shadowBlur = 9; g.shadowColor = color; } else g.setLineDash([3, 5]);
      g.stroke(); g.shadowBlur = 0; g.setLineDash([]);
      if (active) {
        const [a, b, c, d] = pts, mid = ax => (a[ax] + 3 * b[ax] + 3 * c[ax] + d[ax]) / 8, sl = ax => -a[ax] - b[ax] + c[ax] + d[ax];
        g.save(); g.translate(mid(0), mid(1)); g.rotate(Math.atan2(sl(1), sl(0)) + (reverse ? Math.PI : 0));
        circle(g, 0, 0, 9, 'rgba(255,255,255,.94)'); g.strokeStyle = color; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 9, 0, 6.3); g.stroke();
        line(g, [[-2, -3.5], [2, 0], [-2, 3.5]], color, 2); g.restore();
      }
      for (const [x, y] of [pts[0], pts[3]]) { circle(g, x, y, active ? 4.2 : 2.6, active ? color : 'rgba(110,140,150,.55)'); if (active) circle(g, x, y, 1.6, '#fff'); }
      g.restore();
    }
  }
  function particles(g, now) {
    for (const { id, amount, reverse } of paths) {
      if (amount <= 1e-6 || (id === 'grid' && S.off)) continue;
      const [color, pts] = ROUTES[id];
      g.save(); g.globalAlpha = smooth(0, .16, amount);
      for (let i = 0; i < 3; i++) {
        const ph = (now / 2450 + i / 3) % 1, [x, y] = bez(pts, reverse ? 1 - ph : ph);
        glow(g, x, y, 12, color + '99'); circle(g, x, y, 3, color); circle(g, x, y, 1.4, '#fff');
      }
      g.restore();
    }
  }

  /* ---------- API ---------- */
  function mount(cv) {
    canvas = cv; cx = cv.getContext('2d');
    if (!back) { back = document.createElement('canvas'); bx = back.getContext('2d'); }
  }
  function resize() {
    if (!canvas) return false;
    const b = canvas.getBoundingClientRect(), ratio = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(b.width * ratio), h = Math.round(b.height * ratio);
    if (!w || !h) return false;
    if (canvas.width !== w || canvas.height !== h || back.width !== w || back.height !== h) { canvas.width = back.width = w; canvas.height = back.height = h; return true; }
    return false;
  }
  /* s: {hour, sr, ss, cloud, pv, kwp, house, lit, toHouse, grid, net, soc, off, hasBat} */
  function paint(s) {
    S = s; if (!canvas || !back.width) return;
    const k = sky(s.hour, s.sr, s.ss); light = k.light;
    paths = [{ id: 'pv', amount: s.pv }, { id: 'house', amount: s.toHouse }, { id: 'grid', amount: s.grid }, { id: 'battery', amount: Math.abs(s.net), reverse: s.net < 0 }];
    if (s.heat) paths.push({ id: s.heat.mats ? 'heatMats' : 'heat', amount: s.heat.flow });
    bx.setTransform(back.width / W, 0, 0, back.height / HT, 0, 0);
    landscape(bx, k, s);
    panels(bx, ...POS.pv, smooth(0, Math.max(.12, s.kwp * .55), s.pv));
    inverter(bx, ...POS.inverter, paths.some(x => x.amount > .015));
    house(bx, ...POS.house, s.lit * (1 - smooth(.56, .95, light)));
    pylon(bx, ...POS.grid, s.off);
    battery(bx, ...POS.battery, s.soc, s.hasBat);
    if (s.heat && !s.heat.mats) heatTank(bx, ...POS.heat, s.heat.pct, s.heat.flow, false);
    if (s.heat && s.heat.mats) matsGlow(bx, s.heat.pct, s.heat.flow);
    curves(bx);
    return k;
  }
  function composite(now, animate = true) {
    if (!canvas || !back.width) return false;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(back, 0, 0);
    const act = paths.some(x => x.amount > 1e-6);
    if (animate && act) { cx.setTransform(canvas.width / W, 0, 0, canvas.height / HT, 0, 0); particles(cx, now); }
    return act;
  }
  return { mount, resize, paint, composite, W, H: HT };
})();
