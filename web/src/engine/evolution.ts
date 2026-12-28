import type { Entrant } from './match.ts';
import { tournament } from './match.ts';
import type { Rng } from './rng.ts';

/**
 * Axelrod's ecological simulation. Each generation, a species' share grows in
 * proportion to its average score against the current population mix:
 *     share_i(next) = share_i * fitness_i / averageFitness
 * Optional mutation sends a small fraction to random species each generation.
 */
export function evolve(
  entrants: Entrant[],
  start: number[],
  generations: number,
  rng: Rng,
  opts: { rounds?: number; noise?: number; mutation?: number; repeats?: number } = {},
): number[][] {
  const { h2h } = tournament(entrants, opts.rounds ?? 100, rng, opts.noise ?? 0, opts.repeats ?? 3);
  const n = entrants.length;
  const mu = opts.mutation ?? 0;
  let x = normalize(start.slice());
  const history = [x.slice()];
  for (let g = 0; g < generations; g++) {
    const f = x.map((_, i) => x.reduce((s, xj, j) => s + xj * h2h[i][j], 0));
    const avg = x.reduce((s, xi, i) => s + xi * f[i], 0);
    x = normalize(x.map((xi, i) => (xi * f[i]) / avg));
    if (mu > 0) x = normalize(x.map((xi) => (1 - mu) * xi + mu / n));
    history.push(x.slice());
  }
  return history;
}

export function normalize(v: number[]): number[] {
  const s = v.reduce((a, b) => a + b, 0);
  return s > 0 ? v.map((x) => x / s) : v.map(() => 1 / v.length);
}
