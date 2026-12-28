import { esc } from './dom.ts';

export interface Series {
  name: string;
  color: string;
}

/**
 * Stacked area chart of population shares over generations, drawn at the SVG's real width.
 * `upTo` limits how many generations are drawn (for animated reveals).
 */
export function stackedArea(svg: SVGSVGElement, series: Series[], history: number[][], opts: { upTo?: number; marks?: { g: number; text: string }[] } = {}) {
  const draw = () => {
    const W = svg.clientWidth || 600;
    const H = Math.max(220, Math.min(360, W * 0.5));
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('height', String(H));
    const padL = 36, padB = 26, padT = 10, padR = 8;
    const gens = history.length - 1;
    const upTo = Math.min(opts.upTo ?? gens, gens);
    const x = (g: number) => padL + (g / Math.max(1, gens)) * (W - padL - padR);
    const y = (v: number) => padT + (1 - v) * (H - padT - padB);
    let out = '';
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      out += `<line x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}" stroke="#2f2650" stroke-width="1"/>`;
      out += `<text x="${padL - 6}" y="${y(t) + 4}" text-anchor="end">${t * 100}%</text>`;
    }
    const step = gens > 100 ? 25 : gens > 40 ? 10 : 5;
    for (let g = 0; g <= gens; g += step) out += `<text x="${x(g)}" y="${H - 6}" text-anchor="middle">${g}</text>`;
    const base = new Array(upTo + 1).fill(0);
    series.forEach((s, i) => {
      const top = base.map((b, g) => b + history[g][i]);
      let d = `M${x(0)},${y(base[0])}`;
      for (let g = 0; g <= upTo; g++) d += `L${x(g)},${y(top[g])}`;
      for (let g = upTo; g >= 0; g--) d += `L${x(g)},${y(base[g])}`;
      out += `<path d="${d}Z" fill="${s.color}" opacity="0.92"><title>${esc(s.name)}</title></path>`;
      top.forEach((v, g) => (base[g] = v));
    });
    for (const m of opts.marks ?? []) {
      if (m.g > upTo) continue;
      out += `<line x1="${x(m.g)}" x2="${x(m.g)}" y1="${padT}" y2="${H - padB}" stroke="#f3eefc" stroke-dasharray="3 4" opacity="0.7"/>`;
      const right = x(m.g) > W * 0.65;
      out += `<text x="${x(m.g) + (right ? -6 : 6)}" y="${padT + 14}" text-anchor="${right ? 'end' : 'start'}" style="fill:#f3eefc;font-weight:600">${esc(m.text)}</text>`;
    }
    svg.innerHTML = out;
  };
  draw();
  const ro = new ResizeObserver(draw);
  ro.observe(svg);
  return () => ro.disconnect();
}

export const legend = (series: Series[], shares?: number[]) =>
  `<div class="legend">${series
    .map((s, i) => `<span><i style="background:${s.color}"></i>${esc(s.name)}${shares ? ` <span class="muted">${Math.round(shares[i] * 100)}%</span>` : ''}</span>`)
    .join('')}</div>`;

/** Horizontal bars: rows of a % width. */
export const bars = (rows: { name: string; value: number; color: string; me?: boolean; label?: string }[], max?: number) => {
  const m = max ?? Math.max(...rows.map((r) => r.value), 1e-9);
  return `<div class="bars">${rows
    .map(
      (r) =>
        `<div class="bar ${r.me ? 'me' : ''}"><span>${esc(r.name)}</span><span class="track"><span class="fill" style="display:block;width:${Math.max(1, (r.value / m) * 100)}%;background:${r.color}"></span></span><span class="v">${esc(r.label ?? r.value.toFixed(2))}</span></div>`,
    )
    .join('')}</div>`;
};

/** Simple line chart for one or more series of y values. */
export function lineChart(svg: SVGSVGElement, lines: { color: string; values: number[]; name: string }[], opts: { yLabel?: (v: number) => string; xLabel?: (i: number) => string; best?: number; yMin?: number; yMax?: number } = {}) {
  const draw = () => {
    const W = svg.clientWidth || 600;
    const H = Math.max(200, Math.min(300, W * 0.45));
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('height', String(H));
    const all = lines.flatMap((l) => l.values);
    const lo = opts.yMin ?? Math.min(...all), hi = opts.yMax ?? Math.max(...all);
    const span = hi - lo || 1;
    const n = Math.max(...lines.map((l) => l.values.length));
    const padL = 48, padB = 26, padT = 12, padR = 10;
    const x = (i: number) => padL + (i / Math.max(1, n - 1)) * (W - padL - padR);
    const y = (v: number) => padT + (1 - (v - lo) / span) * (H - padT - padB);
    const fy = opts.yLabel ?? ((v: number) => v.toFixed(2));
    let out = '';
    for (const t of [0, 0.5, 1]) {
      const v = lo + t * span;
      out += `<line x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}" stroke="#2f2650"/><text x="${padL - 6}" y="${y(v) + 4}" text-anchor="end">${esc(fy(v))}</text>`;
    }
    const fx = opts.xLabel ?? ((i: number) => String(i));
    const every = Math.ceil(n / 7);
    for (let i = 0; i < n; i += every) out += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(fx(i))}</text>`;
    if (opts.best !== undefined) out += `<line x1="${x(opts.best)}" x2="${x(opts.best)}" y1="${padT}" y2="${H - padB}" stroke="#ffb454" stroke-dasharray="4 4"/>`;
    for (const l of lines) {
      out += `<path d="${l.values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('')}" fill="none" stroke="${l.color}" stroke-width="2.5" stroke-linejoin="round"><title>${esc(l.name)}</title></path>`;
    }
    svg.innerHTML = out;
  };
  draw();
  const ro = new ResizeObserver(draw);
  ro.observe(svg);
  return () => ro.disconnect();
}
