// A ship that carries rocks instead of silk sinks at the dock.
// Little animated scenes that play after each decision, so every choice lands with some weight.
import type { Move } from '../engine/types.ts';
import { points } from '../engine/match.ts';

const G = '#4be38a', R = '#ff5b57', INK = '#c9f5d3', DIM = '#24402d';

function caseSvg(x: number, filled: boolean, cls: string) {
  // a briefcase that slides in and pops open to show goods or nothing
  return `<g class="${cls}"><rect x="${x}" y="52" width="56" height="34" rx="3" fill="#1b2a20" stroke="${INK}" stroke-width="2"/>
    <rect x="${x + 20}" y="45" width="16" height="8" rx="2" fill="none" stroke="${INK}" stroke-width="2"/>
    <rect class="oc-open" x="${x}" y="52" width="56" height="10" rx="2" fill="${INK}"/>
    <g class="oc-pop">${filled ? `<rect x="${x + 8}" y="40" width="10" height="10" fill="${G}"/><rect x="${x + 22}" y="34" width="12" height="16" fill="${G}"/><rect x="${x + 38}" y="40" width="10" height="10" fill="${G}"/>` : `<text x="${x + 28}" y="44" text-anchor="middle" font-size="16" fill="${R}" font-family="VT323">empty</text>`}</g></g>`;
}

function ship(x: number, flip: boolean, rocks: boolean, sink: boolean, cls: string) {
  const s = flip ? -1 : 1;
  return `<g class="${cls}"><g class="${sink ? 'oc-sink' : ''}"><g transform="translate(${x} 70) scale(${s} 1)">
    <path d="M-26 0 L26 0 L18 12 L-18 12Z" fill="#1b2a20" stroke="${INK}" stroke-width="2"/>
    <rect x="-1" y="-34" width="3" height="34" fill="${INK}"/><path d="M2 -32 L22 -4 L2 -4Z" fill="${INK}" opacity=".8"/>
    <rect x="-20" y="-10" width="16" height="10" fill="${rocks ? '#6b7a70' : G}"/></g></g></g>`;
}

export function outcome(kind: 'exchange' | 'ledger' | 'static', you: Move, them: Move, theyAre = 'They') {
  let art = '';
  let say = '';
  if (kind === 'exchange') {
    art = `<svg viewBox="0 0 200 100" aria-hidden="true"><rect x="0" y="86" width="200" height="2" fill="${DIM}"/>${caseSvg(22, them === 'C', 'oc-slide-l')}${caseSvg(122, you === 'C', 'oc-slide-r')}
      <text x="50" y="98" text-anchor="middle" font-size="11" fill="${INK}" font-family="VT323">you get</text><text x="150" y="98" text-anchor="middle" font-size="11" fill="${INK}" font-family="VT323">they get</text></svg>`;
    say = you === 'C' && them === 'C' ? 'A fair trade. You both walk away richer.' : you === 'C' ? `${theyAre} took your goods and left you an empty case.` : them === 'C' ? 'You took their goods and gave them nothing.' : 'Two empty cases. Nobody gained a thing.';
  } else if (kind === 'ledger') {
    art = `<svg viewBox="0 0 200 100" aria-hidden="true"><path class="oc-wave" d="M0 84 q10 -6 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" stroke="#2c5a3d" stroke-width="2" fill="none" stroke-dasharray="200"/>
      ${ship(55, false, them === 'D', them === 'D', 'oc-sail-l')}${ship(145, true, you === 'D', you === 'D', 'oc-sail-r')}
      ${them === 'D' ? `<g class="oc-fade"><rect x="34" y="18" width="42" height="14" fill="${R}"/><text x="55" y="29" text-anchor="middle" font-size="12" fill="#0b130e" font-family="VT323">ROCKS</text></g>` : `<g class="oc-fade"><rect x="34" y="18" width="42" height="14" fill="${G}"/><text x="55" y="29" text-anchor="middle" font-size="12" fill="#0b130e" font-family="VT323">SILK</text></g>`}</svg>`;
    say = you === 'C' && them === 'C' ? 'Honest silk both ways. Trust grows.' : you === 'C' ? `${theyAre} sent you a crate of rocks.` : them === 'C' ? 'Your rocks reached their dock. Will they remember?' : 'Rocks for rocks. Both ships go down, and nobody profits.';
  } else {
    art = `<svg viewBox="0 0 200 100" aria-hidden="true"><rect x="0" y="86" width="200" height="14" fill="#1b2a20"/>
      <path d="M20 86 L32 40 L44 86" stroke="${INK}" stroke-width="3" fill="none"/><path d="M156 86 L168 40 L180 86" stroke="${INK}" stroke-width="3" fill="none"/>
      <path class="oc-wave" d="M40 38 q10 -8 20 0 t20 0 t20 0 t20 0 t20 0 t20 0" stroke="${them === 'C' ? G : R}" stroke-width="2.5" fill="none" stroke-dasharray="200"/>
      ${them === 'D' ? `<circle class="oc-boom" cx="32" cy="70" r="16" fill="${R}"/>` : ''}${you === 'D' ? `<circle class="oc-boom" cx="168" cy="70" r="16" fill="${R}"/>` : ''}</svg>`;
    say = you === 'C' && them === 'C' ? 'A quiet night on both shores.' : you === 'C' ? 'Shells land on your outpost.' : them === 'C' ? 'You shelled a quiet outpost.' : 'Both outposts burn tonight.';
  }
  const mine = points(you, them), theirs = points(them, you);
  return `<div class="outcome" role="status">${art}<div><div class="say ${you === 'C' && them === 'D' ? 'bad' : them === 'C' && you === 'C' ? 'good' : ''}">${say}</div><div class="pts">You +${mine} · them +${theirs}</div></div></div>`;
}
