// Every strategy is one function: given both histories, return the probability of cooperating.
// The #region markers let the Codex show this exact code to players.
import type { CoopFn, Move, StrategyDef } from './types.ts';

const last = (h: Move[]): Move | undefined => h[h.length - 1];

// #region always-cooperate
export const alwaysCooperate: CoopFn = () => 1;
// #endregion

// #region always-defect
export const alwaysDefect: CoopFn = () => 0;
// #endregion

// #region tit-for-tat
export const titForTat: CoopFn = (my, opp) => {
  if (opp.length === 0) return 1; // open with cooperation
  return last(opp) === 'C' ? 1 : 0; // then copy their last move
};
// #endregion

// #region tit-for-two-tats
export const titForTwoTats: CoopFn = (my, opp) => {
  const n = opp.length;
  const twoInARow = n >= 2 && opp[n - 1] === 'D' && opp[n - 2] === 'D';
  return twoInARow ? 0 : 1; // only punish a pattern, never a single slip
};
// #endregion

// #region grim-trigger
export const grimTrigger: CoopFn = (my, opp) => {
  return opp.includes('D') ? 0 : 1; // one betrayal ends the friendship forever
};
// #endregion

// #region pavlov
export const pavlov: CoopFn = (my, opp) => {
  if (my.length === 0) return 1;
  // Win-stay, lose-shift: if we made the same move, last round went
  // "well enough" (R or P → we both matched), so cooperate; otherwise defect.
  return last(my) === last(opp) ? 1 : 0;
};
// #endregion

// #region generous-tit-for-tat
// Forgiveness that can't be exploited, from Nowak & Sigmund (1992):
// g = min(1 - (T - R) / (R - S), (R - P) / (T - P)) = min(1/3, 1/2) = 1/3
export const GENEROSITY = 1 / 3;
export const generousTitForTat: CoopFn = (my, opp) => {
  if (opp.length === 0) return 1;
  return last(opp) === 'C' ? 1 : GENEROSITY; // forgive a defection a third of the time
};
// #endregion

// #region joss
export const joss: CoopFn = (my, opp) => {
  if (opp.length === 0) return 0.9;
  return last(opp) === 'C' ? 0.9 : 0; // Tit for Tat that sneaks in a defection 10% of the time
};
// #endregion

// #region random
export const random: CoopFn = () => 0.5;
// #endregion

// #region suspicious-tit-for-tat
export const suspiciousTitForTat: CoopFn = (my, opp) => {
  if (opp.length === 0) return 0; // open with a defection to test you
  return last(opp) === 'C' ? 1 : 0;
};
// #endregion

// #region tester
export const tester: CoopFn = (my, opp) => {
  if (my.length === 0) return 0; // probe: defect first
  const firstD = opp.indexOf('D');
  if (firstD >= 0) {
    // They fought back: apologise once, then play Tit for Tat
    if (firstD === opp.length - 1) return 1;
    return last(opp) === 'C' ? 1 : 0;
  }
  // They never retaliated: exploit them every other round
  return my.length % 2 === 1 ? 1 : 0;
};
// #endregion

const T = (nice: boolean, retaliating: boolean, forgiving: boolean, clear: boolean) => ({ nice, retaliating, forgiving, clear });

export const STRATEGIES: StrategyDef[] = [
  { id: 'always-cooperate', name: 'Always Cooperate', color: '#7cf0c5', p: alwaysCooperate, traits: T(true, false, true, true) },
  { id: 'always-defect', name: 'Always Defect', color: '#ff4d6d', p: alwaysDefect, traits: T(false, true, false, true) },
  { id: 'tit-for-tat', name: 'Tit for Tat', color: '#4cc9ff', p: titForTat, traits: T(true, true, true, true) },
  { id: 'tit-for-two-tats', name: 'Tit for Two Tats', color: '#8f9bff', p: titForTwoTats, traits: T(true, true, true, true) },
  { id: 'grim-trigger', name: 'Grim Trigger', color: '#c22c4f', p: grimTrigger, traits: T(true, true, false, true) },
  { id: 'pavlov', name: 'Pavlov', color: '#ffb454', p: pavlov, traits: T(true, true, true, false) },
  { id: 'generous-tit-for-tat', name: 'Generous Tit for Tat', color: '#2fe0a0', p: generousTitForTat, traits: T(true, true, true, true) },
  { id: 'joss', name: 'Joss', color: '#ff5fcf', p: joss, traits: T(false, true, false, false) },
  { id: 'random', name: 'Random', color: '#9a93b5', p: random, traits: T(false, false, false, false) },
  { id: 'suspicious-tit-for-tat', name: 'Suspicious Tit for Tat', color: '#5d7cff', p: suspiciousTitForTat, traits: T(false, true, true, true) },
  { id: 'tester', name: 'Tester', color: '#ffd166', p: tester, traits: T(false, true, true, false) },
];

export const byId = (id: string): StrategyDef => {
  const s = STRATEGIES.find((x) => x.id === id);
  if (!s) throw new Error('unknown strategy ' + id);
  return s;
};

/** Could this strategy have produced exactly these moves against these moves? */
export function fitsEvidence(p: CoopFn, theirMoves: Move[], yourMoves: Move[]): boolean {
  for (let t = 0; t < theirMoves.length; t++) {
    const prob = p(theirMoves.slice(0, t), yourMoves.slice(0, t));
    if (theirMoves[t] === 'C' && prob === 0) return false;
    if (theirMoves[t] === 'D' && prob === 1) return false;
  }
  return true;
}

// #region custom-bot
export interface BotDesign {
  first: number; // chance of cooperating on the first move
  afterC: number; // chance of cooperating after they cooperated
  afterD: number; // chance of cooperating after they defected
  grudge: number; // 0 = off; otherwise defect forever after this many betrayals
}
export const designBot = (d: BotDesign): CoopFn => (my, opp) => {
  if (opp.length === 0) return d.first;
  if (d.grudge > 0 && opp.filter((m) => m === 'D').length >= d.grudge) return 0;
  return last(opp) === 'C' ? d.afterC : d.afterD;
};
// #endregion
