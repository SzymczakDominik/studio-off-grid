/* Models share an axonometric view, a common footprint and one set of glass materials. */
'use strict';

const InstallationArt = (() => {
  const gradients = {
    porcelain: ['#ffffff', '#edf8f8', '#b8d9dd'],
    glass: ['#d3ffff', '#78bec6', '#438995'],
    edge: ['#e2ffff', '#bedfe2', '#89bcc5'],
    roof: ['#72969f', '#507780', '#315562'],
    cell: ['#3e899b', '#28627d', '#183d55'],
    window: ['#c2f1ee', '#74afba', '#477d8d'],
    mint: ['#ddfff0', '#91dec8', '#62b2a5'],
    sun: ['#fffce4', '#ffe6a7', '#f8c66d']
  };
  const grad = key => 'url(#inst-' + key + ')';
  const symbol = (id, body) => '<g id="inst-' + id + '">' + body + '</g>';
  const models = {
    house: `
      <path d="M4 66 64 47 118 66 57 87Z" fill="${grad('edge')}"/>
      <path d="M4 63 65 44 118 63 57 83Z" fill="#e3f1ed" stroke="#faffff"/>
      <path d="M16 39 52 50 52 75 16 64Z" fill="${grad('porcelain')}"/>
      <path d="M52 50 80 23 103 36 103 60 52 76Z" fill="${grad('glass')}"/>
      <path d="M52 50 80 23 104 36 104 40 80 27 52 54Z" fill="#85adb3"/>
      <path d="M59 51 75 46 75 64 59 69Z M81 44 98 39 98 57 81 62Z" fill="${grad('window')}" stroke="#efffff" stroke-width="1.5"/>
      <path d="M67 49v17m22-24v18" stroke="#efffff" stroke-width="1.3"/>
      <path d="m22 44 21 7v16l-21-7z" fill="${grad('window')}" stroke="#f9ffff" stroke-width="1.4"/>
      <path d="M29 46v17m7-15v17" stroke="#e3f7f7" stroke-width="1.3"/>
      <path d="m43 49 7 2.2v22l-7-2.2z" fill="#bfa783"/>
      <path d="m45 51 0 19m2-18v19m2-18v19" stroke="#e8d3b2" stroke-width=".65"/>
      <path d="m96 40-9 15m5-14-8 12m-16-4-6 11" stroke="#e4ffff" stroke-width="1" opacity=".48"/>
      <path d="m13 36 39 12 29-26-39-12Z" fill="${grad('roof')}" stroke="#eafeff"/>
      <path d="m13 36 39 12v4L13 40Z" fill="#486b76"/>
      <path d="m52 48 29-26 26 12v4L81 26 52 52Z" fill="#efffff" stroke="#8fb0b7" stroke-width=".8"/>
      <g transform="matrix(1 .305 -.98 .89 42 14)">
        <rect width="33" height="22" rx="1.3" fill="${grad('cell')}" stroke="#a5e0e2" stroke-width=".9"/>
        <path d="M11 0v22m11-22v22M0 11h33" stroke="#b8e3e6" stroke-width=".9"/>
        <path d="M0 5.5h33M0 16.5h33M5.5 0v22m11-22v22m11-22v22" stroke="#8bc7d3" stroke-width=".36"/>
      </g>
      <path d="m16 64 36 11 51-16v2L52 78 16 66Z" fill="#94b6b8"/>
      <path d="m71 73 10-3 9 3-10 3zm12 4 10-3 8 2-10 4z" fill="#b1cece"/>`,
    grid: `
      <path d="m20 69 39-13 40 13-39 14Z" fill="${grad('edge')}"/>
      <path d="m20 66 39-13 40 13-39 14Z" fill="#e7f5f4" stroke="#fff"/>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="m62 9-17 59m17-59 11 52m-11-52 17 57M45 68l15-14 19 12M51 47l19-10-14-12m18 28L53 39l12-12" stroke="#568390" stroke-width="2.1"/>
        <path d="m37 21 24-9 24 9-24 6zM32 34l29-10 28 9-28 8Z" fill="#cee9e9" stroke="#517b86" stroke-width="1.5"/>
        <path d="m37 21 24-3 24 3m-53 13 29-4 28 3M60 28v5m-24-11v4m48-4v4m-52 9v4m28 2v5m28-12v4" stroke="#538894" stroke-width="2"/>
      </g>`,
    battery: `
      <path d="m22 67 48-15 30 12-47 16Z" fill="${grad('edge')}"/>
      <path d="m22 64 48-15 30 12-47 16Z" fill="#eaf7f5" stroke="#fff"/>
      <path d="m38 27 31-10 15 6-31 11Z" fill="white" stroke="#aaccce"/>
      <path d="m38 27 15 7v36l-15-7Z" fill="${grad('glass')}" stroke="#a0c7ca"/>
      <path d="m53 34 31-11v37L53 70Z" fill="${grad('porcelain')}" stroke="#98bbbf"/>
      <path d="m59 39 18-6v6l-18 6Z" fill="#436a75"/>
      <path d="m62 40 9-3" stroke="#95f4d3" stroke-width="1.6"/>
      <g stroke="#b2cdcc" stroke-width="1.2"><path d="m58 52 21-7m-21 12 21-7m-21 12 21-7"/></g>`,
    pv: `
      <path d="m9 64 65-19 34 17-64 21Z" fill="${grad('edge')}"/>
      <path d="M29 53v10m51-24v12" stroke="#6c94a0" stroke-width="4"/>
      <g transform="matrix(1 -.30 .45 .80 15 37)">
        <rect width="68" height="37" rx="2" fill="${grad('cell')}" stroke="#83bfc8" stroke-width="2.5"/>
        <path d="M22.7 0v37M45.3 0v37M0 18.5h68" stroke="#bfe5e9" stroke-width="1.5"/>
        <path d="M11.3 0v37m22.7-37v37m22.7-37v37M0 9.25h68M0 27.75h68" stroke="#8dc1d1" stroke-width=".65"/>
      </g>`,
    inverter: `
      <path d="m23 65 44-14 29 10-44 16Z" fill="${grad('edge')}"/>
      <path d="m34 26 39-12 14 6-39 13Z" fill="#fff" stroke="#b1ccd0"/>
      <path d="m34 26 14 7v35l-14-6Z" fill="${grad('glass')}" stroke="#9bbfc4"/>
      <path d="m48 33 39-13v36L48 68Z" fill="${grad('porcelain')}" stroke="#a1bfc4"/>
      <path d="m55 36 24-8v12l-24 8Z" fill="#315c6a"/>
      <path d="m58 41 3-1q2-8 5-2t5-2l5-2" fill="none" stroke="#96f4df" stroke-width="1.3"/>
      <path d="m56 53 19-6m-19 10 19-6" stroke="#a0bec1" stroke-width="1.5"/>`
  };
  function icon(name) {
    return `<svg class="inst-model" viewBox="0 0 120 89" aria-hidden="true"><use href="#inst-${name}"/></svg>`;
  }
  function install() {
    const ns = 'http://www.w3.org/2000/svg';
    const defs = document.createElementNS(ns, 'svg');
    defs.setAttribute('class', 'installation-defs');
    defs.setAttribute('aria-hidden', 'true');
    defs.innerHTML = '<defs>' + Object.entries(gradients).map(([name, colors]) =>
      `<linearGradient id="inst-${name}" x2="85%" y2="100%"><stop stop-color="${colors[0]}"/><stop offset=".55" stop-color="${colors[1]}"/><stop offset="1" stop-color="${colors[2]}"/></linearGradient>`
    ).join('') + Object.entries(models).map(([name, body]) => symbol(name, body)).join('') + '</defs>';
    document.body.prepend(defs);
  }
  const use = (name, x, y, scale) => `<use href="#inst-${name}" transform="translate(${x} ${y}) scale(${scale})"/>`;
  function grove(x, y, scale) {
    return `<g transform="translate(${x} ${y}) scale(${scale})">
      <ellipse cy="1" cx="2" rx="10" ry="2.8" fill="#87acaa" opacity=".26"/>
      <path d="M0-16V1" stroke="#70908b" stroke-width="2"/>
      <path d="M0-37Q14-25 9-13Q6-8 0-8Q-12-10-10-18Q-9-29 0-37" fill="url(#inst-mint)"/>
      <path d="M0-35Q-4-21 0-9Q-10-10-10-18Q-9-29 0-35" fill="#80ada3" opacity=".56"/>
    </g>`;
  }
  function scene(mode) {
    const hybrid = mode === 'hybrid';
    const route = hybrid ? 'M58 100l30 10 44-14' : 'M108 102l35 11 41-13';
    const route2 = hybrid ? 'M168 104l26 8 14-4' : '';
    return `<svg class="inst-scene" viewBox="0 0 280 134" aria-hidden="true">
      <defs><pattern id="terrain-${mode}" width="56" height="18" patternUnits="userSpaceOnUse"><path d="m0 0 56 18m0-18L0 18" fill="none" stroke="#86b6bc" opacity=".22" stroke-width=".7"/></pattern></defs>
      <circle cx="${hybrid ? 211 : 204}" cy="27" r="22" fill="${hybrid ? '#fff' : '#fff3cc'}" opacity=".48"/>
      <circle cx="${hybrid ? 211 : 204}" cy="27" r="12" fill="${hybrid ? '#fffefa' : grad('sun')}"/>
      <path d="M0 74Q27 70 52 59T108 59T163 56T223 56T280 49V98H0Z" fill="#a9cbcd" opacity=".28"/>
      <path d="M0 81q42-20 80-13t77-4 81 2 42-4v44H0Z" fill="#bcd8d4" opacity=".62"/>
      <path d="M0 84q62-7 118-4t162-6v60H0Z" fill="#e6f3ee"/>
      <path d="M0 84q62-7 118-4t162-6v60H0Z" fill="url(#terrain-${mode})"/>
      ${grove(259, 87, .85)}${grove(246, 82, .57)}${grove(13, 84, .5)}
      <path d="${route}" stroke="white" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="${route}" stroke="#238d98" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path class="inst-pulse" d="${route}" stroke="#b6fff3" stroke-width="2.7" fill="none" stroke-linecap="round" stroke-dasharray="3 18"/>
      ${route2 ? `<path d="${route2}" stroke="white" stroke-width="5" fill="none" stroke-linecap="round"/><path d="${route2}" stroke="#238d98" stroke-width="2.5" fill="none" stroke-linecap="round"/><path class="inst-pulse" d="${route2}" stroke="#b6fff3" stroke-width="2.7" fill="none" stroke-linecap="round" stroke-dasharray="3 18"/>` : ''}
      ${hybrid ? use('grid', 0, 18, .98) + use('house', 78, 16, 1.02) + use('battery', 196, 52, .84) : use('house', 22, 16, 1.16) + use('battery', 152, 38, .96)}
    </svg>`;
  }
  install();
  return { icon, scene };
})();
