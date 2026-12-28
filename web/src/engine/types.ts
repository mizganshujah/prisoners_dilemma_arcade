export type Move = 'C' | 'D';

/** Probability that a strategy cooperates, given both histories so far. */
export type CoopFn = (my: Move[], opp: Move[]) => number;

export interface Traits {
  nice: boolean; // never the first to defect
  retaliating: boolean; // punishes defection
  forgiving: boolean; // returns to cooperation after punishing
  clear: boolean; // easy for opponents to read
}

export interface StrategyDef {
  id: string;
  name: string;
  color: string;
  p: CoopFn;
  traits: Traits;
}

export interface Payoff {
  T: number; // temptation: you defect, they cooperate
  R: number; // reward: both cooperate
  P: number; // punishment: both defect
  S: number; // sucker: you cooperate, they defect
}
