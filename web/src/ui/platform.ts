// The home page scene: a first-person view down an empty subway platform at 23:58.
// Drawn in one-point perspective toward a vanishing point at the tunnel mouth.
const L0 = 440, R0 = 700, TOP = 240, BOT = 380; // the far opening
const ceil = (t: number) => ({ y: TOP * (1 - t), l: L0 * (1 - t), r: R0 + 500 * t }); // t: 0 far .. 1 near
const floorAt = (t: number) => ({ y: BOT + 320 * t, l: 520 - 260 * t, r: R0 + 500 * t });
const f = (n: number) => n.toFixed(1);

function lights() {
  let out = '';
  for (const t of [0.97, 0.62, 0.42, 0.29, 0.2, 0.135, 0.09, 0.06]) {
    const c = ceil(t);
    const w = (c.r - c.l) * 0.07, h = 2 + 12 * t;
    for (const at of [0.3, 0.62]) {
      const x = c.l + (c.r - c.l) * at;
      out += `<rect x="${f(x)}" y="${f(c.y + 6 * t)}" width="${f(w)}" height="${f(h)}" fill="#f2f6df"/>`;
    }
  }
  return `<g filter="url(#glow)">${out}</g><g>${out}</g>`;
}

function pillars() {
  let out = '';
  for (const t of [0.05, 0.12, 0.22, 0.38]) {
    const fl = floorAt(t), c = ceil(t);
    const x = fl.l + (fl.r - fl.l) * 0.42, w = (fl.r - fl.l) * 0.075;
    out += `<rect x="${f(x)}" y="${f(c.y)}" width="${f(w)}" height="${f(fl.y - c.y)}" fill="url(#pillar)"/>
      <rect x="${f(x + w * 0.72)}" y="${f(c.y)}" width="${f(w * 0.28)}" height="${f(fl.y - c.y)}" fill="#000" opacity=".35"/>
      <ellipse cx="${f(x + w / 2)}" cy="${f(fl.y)}" rx="${f(w * 0.9)}" ry="${f(3 + 8 * t)}" fill="#000" opacity=".35"/>`;
  }
  return out;
}

function wall() {
  let out = '';
  for (let h = 0.08; h < 1; h += 0.08) out += `<line x1="${R0}" y1="${f(TOP + (BOT - TOP) * h)}" x2="1200" y2="${f(700 * h)}" stroke="#000" stroke-opacity=".18"/>`;
  for (const t of [0.04, 0.09, 0.15, 0.23, 0.33, 0.46, 0.62, 0.82]) {
    const x = R0 + 500 * t;
    out += `<line x1="${f(x)}" y1="${f(TOP * (1 - t))}" x2="${f(x)}" y2="${f(BOT + 320 * t)}" stroke="#000" stroke-opacity=".14"/>`;
  }
  // posters between depths, 35%..70% of the wall height
  const posters: [number, number, string, string][] = [
    [0.07, 0.12, '#6d2a24', 'TRUST'],
    [0.17, 0.27, '#28434d', 'MEET ME'],
    [0.36, 0.52, '#4d4a24', 'TIT FOR TAT'],
    [0.66, 0.92, '#3b2422', 'DEFECT?'],
  ];
  for (const [a, b, col, txt] of posters) {
    const pt = (t: number, h: number) => {
      const top = TOP * (1 - t), bot = BOT + 320 * t;
      return [R0 + 500 * t, top + (bot - top) * h];
    };
    const p = [pt(a, 0.34), pt(b, 0.34), pt(b, 0.66), pt(a, 0.66)];
    out += `<polygon points="${p.map((q) => q.map(f).join(',')).join(' ')}" fill="${col}" stroke="#d9d6c0" stroke-opacity=".35"/>`;
    const [x1, y1] = pt((a + b) / 2, 0.5);
    const size = 4 + 34 * ((a + b) / 2);
    out += `<text x="${f(x1)}" y="${f(y1)}" text-anchor="middle" font-family="Orbitron" font-weight="700" font-size="${f(size * 0.7)}" fill="#e9e3c8" opacity=".8" transform="skewY(${f(-26 + 10 * a)})" transform-origin="${f(x1)} ${f(y1)}">${txt}</text>`;
  }
  return out;
}

function sign() {
  const t = 0.5, c = ceil(t);
  const w = 420, h = 40, x = c.l + (c.r - c.l) * 0.64 - w / 2;
  return `<line x1="${f(x + 20)}" y1="${f(c.y)}" x2="${f(x + 20)}" y2="${f(c.y + 30)}" stroke="#111" stroke-width="3"/><line x1="${f(x + w - 20)}" y1="${f(c.y)}" x2="${f(x + w - 20)}" y2="${f(c.y + 30)}" stroke="#111" stroke-width="3"/>
    <rect x="${f(x)}" y="${f(c.y + 30)}" width="${f(w)}" height="${h}" fill="#0c0d0c" stroke="#3a3c38"/>
    <text x="${f(x + 16)}" y="${f(c.y + 58)}" font-family="Orbitron" font-weight="700" font-size="17" fill="#ecece0" letter-spacing="1">LONG GAME AVENUE</text>
    <text x="${f(x + w - 16)}" y="${f(c.y + 58)}" text-anchor="end" font-family="Orbitron" font-size="14" fill="#b9e46c">7 STOPS →</text>`;
}

export function platformScene(): string {
  const fl = (t: number) => floorAt(t);
  const edgeA = fl(1), edgeB = fl(0);
  return `<svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" role="img" aria-label="An empty subway platform late at night, fluorescent lights receding toward the tunnel where a train's headlights glow">
  <defs>
    <linearGradient id="ceilg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2c26"/><stop offset="1" stop-color="#14150f"/></linearGradient>
    <linearGradient id="wallg" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#8d907e"/><stop offset="1" stop-color="#2f3129"/></linearGradient>
    <linearGradient id="floorg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#57594d"/><stop offset="1" stop-color="#23241e"/></linearGradient>
    <linearGradient id="pillar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5d5f53"/><stop offset=".5" stop-color="#8a8c7b"/><stop offset="1" stop-color="#4b4d43"/></linearGradient>
    <radialGradient id="haze" cx=".47" cy=".44" r=".5"><stop offset="0" stop-color="#c9e39a" stop-opacity=".22"/><stop offset="1" stop-color="#c9e39a" stop-opacity="0"/></radialGradient>
    <radialGradient id="vig" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></radialGradient>
    <filter id="glow" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="6"/></filter>
  </defs>
  <rect width="1200" height="700" fill="#0d0e0b"/>
  <polygon points="0,0 1200,0 ${R0},${TOP} ${L0},${TOP}" fill="url(#ceilg)"/>
  <polygon points="1200,0 1200,700 ${R0},${BOT} ${R0},${TOP}" fill="url(#wallg)"/>
  ${wall()}
  <polygon points="0,0 ${L0},${TOP} ${L0},${BOT} 0,640" fill="#141511"/>
  <polygon points="0,640 ${L0},${BOT} 520,${BOT} ${f(edgeA.l)},700 0,700" fill="#0c0d0a"/>
  <line x1="40" y1="700" x2="468" y2="${BOT + 2}" stroke="#6b6c60" stroke-width="3"/>
  <line x1="190" y1="700" x2="498" y2="${BOT + 2}" stroke="#6b6c60" stroke-width="3"/>
  <polygon points="${f(edgeA.l)},700 1200,700 ${R0},${BOT} 520,${BOT}" fill="url(#floorg)"/>
  <polygon points="${f(edgeA.l)},700 ${f(edgeA.l + 90)},700 ${f(edgeB.l + 14)},${BOT} ${f(edgeB.l)},${BOT}" fill="#cfcdbd" opacity=".85"/>
  <line x1="${f(edgeA.l + 70)}" y1="700" x2="${f(edgeB.l + 11)}" y2="${BOT}" stroke="#111" stroke-width="10" stroke-dasharray="14 12" opacity=".7"/>
  <rect x="${L0}" y="${TOP}" width="${R0 - L0}" height="${BOT - TOP}" fill="#040504"/>
  <g class="train"><rect x="520" y="318" width="96" height="58" rx="14" fill="#29464c"/><rect x="532" y="328" width="72" height="18" rx="4" fill="#0a1214"/>
    <circle cx="538" cy="362" r="5" fill="#fffbe0" filter="url(#glow)"/><circle cx="598" cy="362" r="5" fill="#fffbe0" filter="url(#glow)"/><circle cx="538" cy="362" r="3" fill="#fff"/><circle cx="598" cy="362" r="3" fill="#fff"/></g>
  ${pillars()}
  <g class="flicker">${lights()}</g>
  ${sign()}
  <rect width="1200" height="700" fill="url(#haze)"/>
  <rect width="1200" height="700" fill="#6f8f2e" opacity=".1" style="mix-blend-mode:overlay"/>
  <rect width="1200" height="700" fill="url(#vig)"/>
</svg>`;
}

export const hand = `<svg viewBox="0 0 300 300" aria-hidden="true"><defs><linearGradient id="skin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b48a6c"/><stop offset="1" stop-color="#6e4e3b"/></linearGradient></defs>
  <path d="M40 300 C40 240 60 200 90 190 L230 180 C260 190 270 230 268 300Z" fill="url(#skin)"/>
  <rect x="212" y="120" width="42" height="26" rx="13" fill="url(#skin)"/><rect x="216" y="148" width="44" height="26" rx="13" fill="url(#skin)"/><rect x="214" y="176" width="42" height="26" rx="13" fill="url(#skin)"/>
  <path d="M70 230 C50 200 52 170 70 160 C86 152 96 170 100 196 L106 236Z" fill="url(#skin)"/>
  <rect x="0" y="0" width="300" height="300" fill="#3c4a20" opacity=".18" style="mix-blend-mode:multiply"/></svg>`;
