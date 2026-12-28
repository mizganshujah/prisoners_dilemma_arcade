import type { CoopFn, Move } from './types.ts';
import { points } from './match.ts';
import type { Rng } from './rng.ts';

/**
 * A tabular Q-learning agent that plays one very long iterated game.
 * State = (my last move, their last move), plus a "start" state.
 * Q[s][a] estimates the total discounted future payoff of action a in state s:
 *     Q[s][a] += alpha * (reward + gamma * max_a' Q[s'][a'] - Q[s][a])
 * gamma ("how much the future matters") decides whether it learns to cooperate.
 */
export const Q_STATES = ['start', 'CC', 'CD', 'DC', 'DD'] as const;
const stateOf = (my: Move[], opp: Move[]) => (my.length ? Q_STATES.indexOf((my[my.length - 1] + opp[opp.length - 1]) as any) : 0);

export interface QResult {
  Q: number[][]; // [state][0 = cooperate, 1 = defect]
  curve: number[]; // average reward per window
  coopCurve: number[]; // share of cooperation per window
}

export function trainQ(opponent: CoopFn, rounds: number, rng: Rng, opts: { gamma: number; alpha?: number; window?: number }): QResult {
  const alpha = opts.alpha ?? 0.1;
  const win = opts.window ?? Math.max(1, Math.floor(rounds / 50));
  const Q = Q_STATES.map(() => [0, 0]);
  const my: Move[] = [], opp: Move[] = [];
  const curve: number[] = [], coopCurve: number[] = [];
  let sum = 0, coop = 0;
  for (let t = 0; t < rounds; t++) {
    const eps = Math.max(0.02, 1 - t / (rounds * 0.6)); // explore a lot early, then exploit
    const s = stateOf(my, opp);
    const a = rng() < eps ? (rng() < 0.5 ? 0 : 1) : Q[s][0] >= Q[s][1] ? 0 : 1;
    const mine: Move = a === 0 ? 'C' : 'D';
    const theirs: Move = rng() < opponent(opp, my) ? 'C' : 'D';
    my.push(mine);
    opp.push(theirs);
    const r = points(mine, theirs);
    const s2 = stateOf(my, opp);
    Q[s][a] += alpha * (r + opts.gamma * Math.max(...Q[s2]) - Q[s][a]);
    sum += r;
    coop += a === 0 ? 1 : 0;
    if ((t + 1) % win === 0) {
      curve.push(sum / win);
      coopCurve.push(coop / win);
      sum = coop = 0;
    }
  }
  return { Q, curve, coopCurve };
}
