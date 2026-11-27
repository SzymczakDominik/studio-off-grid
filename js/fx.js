/* Efekty wizualne: animowane tło hero, licznik, pierścienie, wejście sekcji. Bez zależności. */
'use strict';
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Cząsteczki „energii” w hero */
function startHeroFx() {
  const cv = document.getElementById('heroFx'); if (!cv) return;
  const ctx = cv.getContext('2d'); let W = 0, H = 0, dpr = 1, raf = 0, visible = true, t0 = performance.now();
  const motes = [];
  function size() { const r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function spawn(init) { return { x: Math.random() * W, y: init ? Math.random() * H : H + 10, r: .6 + Math.random() * 2.2, v: 10 + Math.random() * 34, a: .15 + Math.random() * .55, ph: Math.random() * 6.28, hue: Math.random() < .75 ? 186 : 42 }; }
  function init() { size(); motes.length = 0; const n = Math.round(Math.min(90, W / 14)); for (let i = 0; i < n; i++) motes.push(spawn(true)); }
  function draw(now) {
    const dt = Math.min(.05, (now - t0) / 1000); t0 = now;
    ctx.clearRect(0, 0, W, H);
    /* poziome smugi mocy */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const y = H * (.18 + i * .16) + Math.sin(now / 1800 + i) * 10, x = ((now / (30 + i * 9)) + i * 260) % (W + 400) - 200;
      const g = ctx.createLinearGradient(x, y, x + 260, y); g.addColorStop(0, 'rgba(38,215,229,0)'); g.addColorStop(.5, 'rgba(38,215,229,.22)'); g.addColorStop(1, 'rgba(38,215,229,0)');
      ctx.fillStyle = g; ctx.fillRect(x, y, 260, 1.5);
    }
    for (const m of motes) {
      m.y -= m.v * dt; m.x += Math.sin(now / 1400 + m.ph) * 8 * dt;
      if (m.y < -10) Object.assign(m, spawn(false));
      const tw = .55 + .45 * Math.sin(now / 600 + m.ph);
      ctx.beginPath(); ctx.fillStyle = `hsla(${m.hue},90%,70%,${m.a * tw})`; ctx.arc(m.x, m.y, m.r, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }
  function loop(now) { if (visible) draw(now); raf = requestAnimationFrame(loop); }
  init(); window.addEventListener('resize', init);
  if (REDUCED) { draw(performance.now()); return; }
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(cv);
  raf = requestAnimationFrame(loop);
}

/* Animowany licznik: zmienia tekst elementu do wartości `to` z formatowaniem `fmt` */
const _cu = new WeakMap();
function countTo(el, to, fmt = v => Math.round(v).toLocaleString('pl-PL'), dur = 900) {
  if (!el) return;
  const from = _cu.has(el) ? _cu.get(el).v : 0;
  if (REDUCED || !isFinite(to)) { el.textContent = fmt(to); _cu.set(el, { v: to }); return; }
  const st = performance.now(); const prev = _cu.get(el); if (prev && prev.raf) cancelAnimationFrame(prev.raf);
  const state = { v: from, raf: 0 }; _cu.set(el, state);
  const step = now => {
    const k = Math.min(1, (now - st) / dur), e = 1 - Math.pow(1 - k, 3);
    state.v = from + (to - from) * e; el.textContent = fmt(state.v);
    if (k < 1) state.raf = requestAnimationFrame(step); else { state.v = to; el.textContent = fmt(to); }
  };
  state.raf = requestAnimationFrame(step);
}

/* Pierścień postępu SVG (0–1) */
function ringSVG(frac, color = '#26d7e5', track = 'rgba(255,255,255,.18)', w = 7, size = 54) {
  const r = (size - w) / 2, C = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac));
  return `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${track}" stroke-width="${w}"/><circle class="rfill" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - f)}" transform="rotate(-90 ${size / 2} ${size / 2})" style="transition:stroke-dashoffset 1s cubic-bezier(.2,.8,.2,1)"/></svg>`;
}

/* Wejście sekcji przy przewijaniu */
function setupReveal() {
  const els = document.querySelectorAll('.step > .card, .step > .sec-head, .step > .two, .step > .kpis, .step > .verdict, .s2-grid, .sim-sec > *');
  els.forEach(e => e.classList.add('reveal'));
  if (!('IntersectionObserver' in window) || REDUCED) { els.forEach(e => e.classList.add('in')); return; }
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: .05 });
  els.forEach(e => io.observe(e));
  setTimeout(() => els.forEach(e => e.classList.add('in')), 2500); /* zabezpieczenie */
}

/* Ikony SVG (proste, jednolite) */
const ICON = {
  panel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 8l2-4h14l2 4v9l-2 3H5l-2-3z"/><path d="M3 12h18M9 4l-1 16M15 4l1 16"/></svg>',
  inv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 9c1.5-2 2.5-2 4 0s2.500 2 4 0M8 15c1.500-2 2.500-2 4 0s2.500 2 4 0"/></svg>',
  bat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M11 9l-2 3h4l-2 3"/></svg>',
  flat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 21V6l8-3 8 3v15M9 21v-5h6v5M8 10h2M14 10h2"/></svg>',
  house: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 11l9-8 9 8M5 9.500V21h14V9.500M10 21v-6h4v6"/></svg>',
  heatpump: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 11l9-8 9 8M5 9.500V21h14V9.500"/><path d="M9 18c0-2 1.500-2.500 1.500-4.500M13 18c0-2 1.500-2.500 1.500-4.500"/></svg>',
  heatev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 11l9-8 9 8M5 9.500V14M19 9.500V14"/><path d="M3 21h18M5 21v-3l1.500-3h7L15 18v3M7 18h6"/><path d="M17 15l-1.500 3h2L17 21" /></svg>',
  cabin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M2 12l10-8 10 8M5 11v10h14V11"/><path d="M8 7l4-3.200L16 7" opacity="0"/><circle cx="12" cy="15" r="2.200"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M12 2v20M7 22l5-20 5 20M5 9h14M6.500 15h11"/></svg>',
  offgrid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900l2.100 2.100M17 17l2.100 2.100M4.900 19.100L7 17M17 7l2.100-2.100"/></svg>'
};
function hydrateIcons(root = document) { root.querySelectorAll('[data-ico]').forEach(el => { if (!el.innerHTML) el.innerHTML = ICON[el.dataset.ico] || ''; }); }
