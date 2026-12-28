// Hand-drawn SVG scenes, one per setting. Light comes from the low sun/moon on the left.
let uid = 0;

const sky = (id: string, top: string, mid: string, low: string) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".6" stop-color="${mid}"/><stop offset="1" stop-color="${low}"/></linearGradient>`;

const stars = (n: number, h: number, seed: number) => {
  let s = seed, out = '';
  for (let i = 0; i < n; i++) {
    s = (s * 9301 + 49297) % 233280;
    const x = (s / 233280) * 600;
    s = (s * 9301 + 49297) % 233280;
    const y = (s / 233280) * h;
    out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i % 5 ? 0.9 : 1.6}" fill="#fff" opacity="${i % 3 ? 0.5 : 0.85}"/>`;
  }
  return out;
};

const grid = (horizon: number, color: string, w = 600, h = 380) => {
  let out = '';
  const cx = w / 2;
  for (let i = -12; i <= 12; i++) out += `<line x1="${cx + i * (w / 27)}" y1="${horizon}" x2="${cx + i * (w / 4.3)}" y2="${h}" stroke="${color}" stroke-width="1" opacity=".55"/>`;
  for (let k = 1; k <= 9; k++) {
    const y = horizon + (h - horizon) * (k / 9) ** 1.9;
    out += `<line x1="0" y1="${y.toFixed(1)}" x2="${w}" y2="${y.toFixed(1)}" stroke="${color}" stroke-width="1" opacity=".5"/>`;
  }
  return out;
};

export function hero(): string {
  const p = 'h' + uid++;
  return `<svg class="scene" viewBox="0 0 1200 520" preserveAspectRatio="xMidYMax slice" role="img" aria-label="A retro sunset over a glowing grid, with two silhouettes facing each other">
  <defs>${sky(p + 's', '#120c22', '#2a1240', '#7a2152')}
    <linearGradient id="${p}sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe29a"/><stop offset=".55" stop-color="#ff8a5b"/><stop offset="1" stop-color="#ff3d8b"/></linearGradient>
    <clipPath id="${p}c"><rect x="0" y="0" width="1200" height="352"/></clipPath></defs>
  <rect width="1200" height="520" fill="url(#${p}s)"/>
  ${stars(70, 260, 7).replace(/cx="([\d.]+)"/g, (_, x) => `cx="${(+x * 2).toFixed(1)}"`)}
  <g clip-path="url(#${p}c)">
    <circle cx="830" cy="300" r="150" fill="url(#${p}sun)"/>
    ${[0, 1, 2, 3, 4].map((i) => `<rect x="660" y="${262 + i * 18}" width="340" height="${3 + i * 1.6}" fill="#2a1240"/>`).join('')}
  </g>
  <path d="M0 352 L140 290 L230 320 L360 250 L470 318 L560 352Z" fill="#1d0f33"/>
  <path d="M640 352 L760 300 L840 330 L960 270 L1080 322 L1200 300 L1200 352Z" fill="#1d0f33"/>
  <rect y="352" width="1200" height="168" fill="#0e0b16"/>
  ${grid(352, '#ff4fbf', 1200, 520)}
  <g transform="translate(730 300)" fill="#07050d">
    <circle cx="0" cy="0" r="13"/><path d="M-16 16 Q0 8 16 16 L20 62 L-20 62Z"/><rect x="-14" y="60" width="11" height="40"/><rect x="3" y="60" width="11" height="40"/>
  </g>
  <g transform="translate(930 300)" fill="#07050d">
    <circle cx="0" cy="0" r="13"/><path d="M-16 16 Q0 8 16 16 L20 62 L-20 62Z"/><rect x="-14" y="60" width="11" height="40"/><rect x="3" y="60" width="11" height="40"/>
  </g>
  <path d="M752 330 Q830 300 908 330" stroke="#ffd7a1" stroke-width="2" fill="none" stroke-dasharray="4 6" opacity=".8"/>
</svg>`;
}

type Scene = (p: string) => string;

const scenes: Record<string, Scene> = {
  // Midnight Exchange: a parking garage under a single lamp, two briefcases
  exchange: (p) => `<defs>${sky(p + 's', '#0d0a18', '#1a1230', '#2a1838')}<radialGradient id="${p}l" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#ffd27a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient></defs>
    <rect width="600" height="380" fill="url(#${p}s)"/>
    <rect y="40" width="600" height="18" fill="#251a3f"/><rect x="60" y="58" width="26" height="250" fill="#1c1433"/><rect x="514" y="58" width="26" height="250" fill="#1c1433"/>
    <path d="M300 70 L120 300 L480 300Z" fill="url(#${p}l)"/><rect x="290" y="58" width="20" height="10" fill="#ffe3a3"/>
    <rect y="300" width="600" height="80" fill="#140f22"/>${[0, 1, 2, 3].map((i) => `<rect x="${40 + i * 150}" y="336" width="80" height="5" fill="#ffd27a" opacity=".5"/>`).join('')}
    <g transform="translate(205 262)"><rect width="74" height="48" rx="6" fill="#35e0b0"/><rect y="38" width="74" height="10" rx="3" fill="#1f9b7b"/><rect x="26" y="-9" width="22" height="11" rx="4" fill="none" stroke="#35e0b0" stroke-width="4"/></g>
    <g transform="translate(322 262)"><rect width="74" height="48" rx="6" fill="#ff4d6d"/><rect y="38" width="74" height="10" rx="3" fill="#b8324e"/><rect x="26" y="-9" width="22" height="11" rx="4" fill="none" stroke="#ff4d6d" stroke-width="4"/></g>
    <text x="300" y="250" text-anchor="middle" font-family="Chakra Petch" font-size="30" fill="#ffd7a1">?</text>`,
  // Silk Ledger: caravan of merchant ships under a big moon
  ledger: (p) => `<defs>${sky(p + 's', '#0b1026', '#1a1640', '#3a1e4a')}<linearGradient id="${p}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2150"/><stop offset="1" stop-color="#0e0b16"/></linearGradient></defs>
    <rect width="600" height="380" fill="url(#${p}s)"/>${stars(40, 200, 3)}
    <circle cx="150" cy="120" r="62" fill="#ffe8c2"/><circle cx="172" cy="108" r="58" fill="#1a1640" opacity=".18"/>
    <rect y="250" width="600" height="130" fill="url(#${p}w)"/>
    ${[0, 1, 2].map((i) => `<rect x="${70 + i * 30}" y="${262 + i * 22}" width="${120 - i * 20}" height="3" fill="#ffe8c2" opacity=".35"/>`).join('')}
    ${[[300, 246, 1], [430, 270, 0.8], [520, 236, 0.6]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-60 0 L60 0 L44 22 L-44 22Z" fill="#120d22"/><path d="M-4 -96 L-4 0 L-56 0Z" fill="#ffb454"/><path d="M4 -84 L4 0 L48 0Z" fill="#ff8a5b"/><rect x="-3" y="-100" width="6" height="100" fill="#120d22"/><circle cx="44" cy="8" r="4" fill="#ffe8c2"/></g>`).join('')}`,
  // Grand Tournament: a stadium scoreboard of programs
  tournament: (p) => `<defs>${sky(p + 's', '#0d0a18', '#171030', '#24123a')}</defs>
    <rect width="600" height="380" fill="url(#${p}s)"/>
    <path d="M0 300 Q300 230 600 300 L600 380 L0 380Z" fill="#1a1230"/>${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M0 ${312 + i * 12} Q300 ${244 + i * 12} 600 ${312 + i * 12}" stroke="#2f2650" fill="none"/>`).join('')}
    <rect x="150" y="50" width="300" height="170" rx="10" fill="#07050d" stroke="#ffb454" stroke-width="3"/>
    ${[['TIT FOR TAT', 0.92, '#4cc9ff'], ['GENEROUS', 0.88, '#2fe0a0'], ['GRIM', 0.7, '#c22c4f'], ['ALWAYS D', 0.48, '#ff4d6d']].map(([n, w, c], i) => `<text x="170" y="${88 + i * 34}" font-family="Chakra Petch" font-size="15" fill="#f3eefc">${n}</text><rect x="290" y="${76 + i * 34}" width="${140 * +w}" height="14" rx="4" fill="${c}"/>`).join('')}
    <rect x="290" y="220" width="20" height="60" fill="#2f2650"/><rect x="40" y="110" width="8" height="140" fill="#2f2650"/><circle cx="44" cy="104" r="12" fill="#fff4c9" opacity=".9"/><rect x="552" y="110" width="8" height="140" fill="#2f2650"/><circle cx="556" cy="104" r="12" fill="#fff4c9" opacity=".9"/>`,
  // The Island: a roost of bats over a tropical island at dusk
  island: (p) => `<defs>${sky(p + 's', '#160d2a', '#5a1d4c', '#ff8a5b')}<linearGradient id="${p}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b1a4a"/><stop offset="1" stop-color="#0e0b16"/></linearGradient></defs>
    <rect width="600" height="380" fill="url(#${p}s)"/><circle cx="420" cy="250" r="70" fill="#ffd27a" opacity=".9"/>
    <rect y="262" width="600" height="118" fill="url(#${p}w)"/>
    <path d="M150 272 Q300 200 470 272Z" fill="#120d22"/><path d="M300 236 Q296 180 310 130" stroke="#120d22" stroke-width="8" fill="none"/>
    ${[[-60, -10], [-30, -40], [10, -48], [44, -24], [60, 6]].map(([dx, dy]) => `<path d="M310 130 Q${310 + dx / 2} ${130 + dy - 10} ${310 + dx} ${130 + dy + 20}" stroke="#120d22" stroke-width="7" fill="none" stroke-linecap="round"/>`).join('')}
    ${[[120, 90], [190, 60], [470, 80], [520, 130], [90, 150]].map(([x, y]) => `<path d="M${x - 14} ${y} q7 -9 14 0 q7 -9 14 0 q-7 4 -14 2 q-7 2 -14 -2Z" fill="#120d22"/>`).join('')}`,
  // The Frontier: a map of territories
  frontier: (p) => `<defs>${sky(p + 's', '#0d0a18', '#141028', '#1b1232')}</defs>
    <rect width="600" height="380" fill="url(#${p}s)"/>
    ${Array.from({ length: 10 * 6 }, (_, i) => {
      const x = i % 10, y = Math.floor(i / 10);
      const set = (x - 4.5) ** 2 + (y - 2.6) ** 2 < 4.2;
      return `<rect x="${52 + x * 50}" y="${42 + y * 50}" width="44" height="44" rx="6" fill="${set ? '#35e0b0' : '#3a1c2c'}" opacity="${set ? 0.95 : 0.9}"/>`;
    }).join('')}
    <path d="M290 160 l-28 -12 M330 160 l28 -12 M310 182 l0 26" stroke="#0e0b16" stroke-width="4" stroke-linecap="round"/>`,
  // The Static: two radio outposts across a frozen sea, signal garbled
  static: (p) => `<defs>${sky(p + 's', '#081424', '#14284a', '#2a3d6a')}</defs>
    <rect width="600" height="380" fill="url(#${p}s)"/>${stars(30, 160, 11)}
    <path d="M0 290 L600 290 L600 380 L0 380Z" fill="#d9e6ff" opacity=".9"/><path d="M0 290 L180 270 L300 290 L460 266 L600 290Z" fill="#eef4ff"/>
    ${[[110, 1], [490, -1]].map(([x]) => `<g transform="translate(${x} 0)"><path d="M-30 290 L0 130 L30 290" stroke="#1b2440" stroke-width="5" fill="none"/><path d="M-20 236 L20 236 M-12 190 L12 190" stroke="#1b2440" stroke-width="4"/><circle cx="0" cy="126" r="6" fill="#ff4d6d"/></g>`).join('')}
    <path d="M150 140 q20 -14 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" stroke="#56c8ff" stroke-width="3" fill="none"/>
    <path d="M270 132 l14 18 l10 -26 l12 22" stroke="#ffb454" stroke-width="4" fill="none" stroke-linejoin="round"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${200 + i * 36}" y="${170 + (i % 3) * 8}" width="${10 + (i % 2) * 14}" height="3" fill="#c9d8ff" opacity=".6"/>`).join('')}`,
  // The Long Game: a road to the horizon at dawn
  long: (p) => `<defs>${sky(p + 's', '#1b1040', '#ff7a6b', '#ffd27a')}</defs>
    <rect width="600" height="380" fill="url(#${p}s)"/><circle cx="300" cy="220" r="80" fill="#fff1c9"/>
    <rect y="220" width="600" height="160" fill="#140f22"/><path d="M270 220 L330 220 L520 380 L80 380Z" fill="#221a3d"/>
    ${[0, 1, 2, 3, 4].map((i) => `<rect x="${297 - i * 2}" y="${232 + i * i * 7}" width="${6 + i * 4}" height="${6 + i * 3}" fill="#ffb454"/>`).join('')}
    ${grid(220, '#ff4fbf')}`,
};

export function scene(name: keyof typeof scenes | string, label: string): string {
  const p = 's' + uid++;
  const body = (scenes[name] ?? scenes.long)(p);
  return `<svg viewBox="0 0 600 380" role="img" aria-label="${label}">${body}</svg>`;
}
