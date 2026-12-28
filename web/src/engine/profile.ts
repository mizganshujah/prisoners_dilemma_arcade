import type { Move } from './types.ts';

/** Fit your recorded matches to a reactive strategy (first, afterC, afterD) and find the closest classic. */
export interface Profile {
  first: number;
  afterC: number;
  afterD: number;
  moves: number;
  closest: string;
}

const CLASSICS: Record<string, [number, number, number]> = {
  'always-cooperate': [1, 1, 1],
  'always-defect': [0, 0, 0],
  'tit-for-tat': [1, 1, 0],
  'generous-tit-for-tat': [1, 1, 1 / 3],
  'suspicious-tit-for-tat': [0, 1, 0],
  joss: [1, 0.9, 0],
  random: [0.5, 0.5, 0.5],
};

export function profileOf(matches: { m: string; t: string }[]): Profile | null {
  let firstC = 0, nC = 0, cAfterC = 0, nD = 0, cAfterD = 0, moves = 0;
  for (const { m, t } of matches) {
    if (!m.length) continue;
    if (m[0] === 'C') firstC++;
    for (let i = 1; i < m.length; i++) {
      const prev = t[i - 1] as Move;
      if (prev === 'C') {
        nC++;
        if (m[i] === 'C') cAfterC++;
      } else {
        nD++;
        if (m[i] === 'C') cAfterD++;
      }
    }
    moves += m.length;
  }
  if (moves < 10) return null;
  const first = firstC / matches.length;
  const afterC = nC ? cAfterC / nC : 1;
  const afterD = nD ? cAfterD / nD : 0;
  let closest = 'tit-for-tat', bestD = Infinity;
  for (const [id, v] of Object.entries(CLASSICS)) {
    // the opening matters less than the reactions
    const d = 0.3 * (v[0] - first) ** 2 + (v[1] - afterC) ** 2 + (v[2] - afterD) ** 2;
    if (d < bestD) [bestD, closest] = [d, id];
  }
  return { first, afterC, afterD, moves, closest };
}
