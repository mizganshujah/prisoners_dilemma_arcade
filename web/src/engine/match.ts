import type { CoopFn, Move, Payoff } from './types.ts';
import type { Rng } from './rng.ts';

export const PAYOFF: Payoff = { T: 5, R: 3, P: 1, S: 0 };

export function points(a: Move, b: Move, pay: Payoff = PAYOFF): number {
  if (a === 'C') return b === 'C' ? pay.R : pay.S;
  return b === 'C' ? pay.T : pay.P;
}

export const flip = (m: Move): Move => (m === 'C' ? 'D' : 'C');

export interface MatchResult {
  a: Move[];
  b: Move[];
  scoreA: number;
  scoreB: number;
}

/** Play an iterated match. With noise, each move comes out wrong with that probability. */
export function playMatch(pa: CoopFn, pb: CoopFn, rounds: number, rng: Rng, noise = 0): MatchResult {
  const a: Move[] = [];
  const b: Move[] = [];
  let scoreA = 0;
  let scoreB = 0;
  for (let t = 0; t < rounds; t++) {
    let ma: Move = rng() < pa(a, b) ? 'C' : 'D';
    let mb: Move = rng() < pb(b, a) ? 'C' : 'D';
    if (noise > 0 && rng() < noise) ma = flip(ma);
    if (noise > 0 && rng() < noise) mb = flip(mb);
    a.push(ma);
    b.push(mb);
    scoreA += points(ma, mb);
    scoreB += points(mb, ma);
  }
  return { a, b, scoreA, scoreB };
}

export interface Entrant {
  id: string;
  name: string;
  p: CoopFn;
}

export interface Standing {
  id: string;
  name: string;
  avg: number; // points per round
}

/**
 * Round-robin tournament (Axelrod style). Each entrant also plays its own twin.
 * Returns standings and the head-to-head matrix of points per round.
 */
export function tournament(entrants: Entrant[], rounds: number, rng: Rng, noise = 0, repeats = 1) {
  const n = entrants.length;
  const h2h: number[][] = entrants.map(() => new Array(n).fill(0));
  for (let rep = 0; rep < repeats; rep++) {
    for (let i = 0; i < n; i++) {
      for (let j = i; j < n; j++) {
        const r = playMatch(entrants[i].p, entrants[j].p, rounds, rng, noise);
        if (i === j) {
          h2h[i][i] += (r.scoreA + r.scoreB) / 2 / rounds / repeats;
        } else {
          h2h[i][j] += r.scoreA / rounds / repeats;
          h2h[j][i] += r.scoreB / rounds / repeats;
        }
      }
    }
  }
  const standings: Standing[] = entrants.map((e, i) => ({
    id: e.id,
    name: e.name,
    avg: h2h[i].reduce((s, x) => s + x, 0) / n,
  }));
  const order = standings.map((_, i) => i).sort((x, y) => standings[y].avg - standings[x].avg);
  return { standings: order.map((i) => standings[i]), h2h };
}
