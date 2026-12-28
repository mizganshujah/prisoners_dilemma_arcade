import { playMatch } from './match.ts';
import { titForTat, alwaysDefect } from './strategies.ts';
import { makeRng } from './rng.ts';

/**
 * Network reciprocity (Nowak & May, 1992). Settlers (Tit for Tat) and Raiders
 * (Always Defect) live on a wrap-around grid. Each generation every cell plays
 * an iterated match with its 8 neighbours, then copies the strategy of the
 * best-scoring cell in its neighbourhood (itself included).
 */
export type Cell = 0 | 1; // 0 = raider, 1 = settler

export function pairPayoffs(rounds: number) {
  const rng = makeRng(1);
  const tt = playMatch(titForTat, titForTat, rounds, rng).scoreA;
  const td = playMatch(titForTat, alwaysDefect, rounds, rng);
  const dd = playMatch(alwaysDefect, alwaysDefect, rounds, rng).scoreA;
  // pay[me][them]
  return [
    [dd, td.scoreB],
    [td.scoreA, tt],
  ];
}

export function stepGrid(grid: Cell[], size: number, pay: number[][]): Cell[] {
  const idx = (x: number, y: number) => ((y + size) % size) * size + ((x + size) % size);
  const score = new Array(grid.length).fill(0);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const me = grid[idx(x, y)];
      let s = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx || dy) s += pay[me][grid[idx(x + dx, y + dy)]];
        }
      }
      score[idx(x, y)] = s;
    }
  }
  const next = grid.slice();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let best = idx(x, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const j = idx(x + dx, y + dy);
          if (score[j] > score[best]) best = j;
        }
      }
      next[idx(x, y)] = grid[best];
    }
  }
  return next;
}

export const share = (grid: Cell[]) => grid.reduce<number>((s, c) => s + c, 0) / grid.length;
