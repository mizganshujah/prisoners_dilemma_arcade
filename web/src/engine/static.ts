import { byId, designBot } from './strategies.ts';
import { evolve } from './evolution.ts';
import { makeRng } from './rng.ts';

/** The Static (chapter 6): an ecosystem where your forgiving reciprocator competes under noise. */
export const STATIC_FIELD = ['tit-for-tat', 'grim-trigger', 'always-defect', 'pavlov', 'always-cooperate', 'random'];
export const STATIC_NOISE = [0.05, 0.1];
export const STATIC_GENS = 120;

export function staticRun(generosity: number, noise: number) {
  const ents = [
    ...STATIC_FIELD.map((id) => ({ id, name: byId(id).name, p: byId(id).p })),
    { id: 'you', name: 'Your outpost', p: designBot({ first: 1, afterC: 1, afterD: generosity, grudge: 0 }) },
  ];
  const history = evolve(ents, ents.map(() => 1), STATIC_GENS, makeRng(5), { noise, repeats: 6 });
  const last = history[history.length - 1];
  const you = last[last.length - 1];
  const largest = last.every((v, i) => i === last.length - 1 || v <= you);
  return { ents, history, you, largest };
}
