import { describe, it, expect } from 'vitest';
import { STRATEGIES, byId, fitsEvidence, designBot } from '../src/engine/strategies.ts';
import { playMatch, tournament } from '../src/engine/match.ts';
import { evolve } from '../src/engine/evolution.ts';
import { pairPayoffs, stepGrid, share, type Cell } from '../src/engine/spatial.ts';
import { makeRng } from '../src/engine/rng.ts';
import { trainQ } from '../src/engine/qlearn.ts';
import { staticRun } from '../src/engine/static.ts';
import { profileOf } from '../src/engine/profile.ts';
import { region } from '../src/views/codex.ts';
import { CODEX } from '../src/content/codex.ts';

const rng = () => makeRng(42);

describe('strategies', () => {
  it('every strategy has a codex entry and source region', () => {
    for (const s of STRATEGIES) {
      expect(CODEX[s.id], s.id).toBeTruthy();
    }
  });
  it('tit for tat copies the last move', () => {
    const m = playMatch(byId('tit-for-tat').p, byId('always-defect').p, 10, rng());
    expect(m.a.join('')).toBe('CDDDDDDDDD');
    expect(m.scoreA).toBe(9);
    expect(m.scoreB).toBe(14);
  });
  it('pavlov repairs after mutual defection', () => {
    expect(byId('pavlov').p(['D'], ['D'])).toBe(1);
    expect(byId('pavlov').p(['C'], ['D'])).toBe(0);
  });
  it('tester exploits a saint but behaves against a retaliator', () => {
    const saint = playMatch(byId('tester').p, byId('always-cooperate').p, 10, rng());
    expect(saint.a.join('')).toBe('DCDCDCDCDC');
    const tft = playMatch(byId('tester').p, byId('tit-for-tat').p, 10, rng());
    expect(tft.a.slice(2).every((m) => m === 'C')).toBe(true);
  });
  it('fitsEvidence rules out strategies contradicted by a move', () => {
    // they cooperated after you defected: impossible for grim trigger, possible for GTFT
    expect(fitsEvidence(byId('grim-trigger').p, ['C', 'C'], ['D', 'C'])).toBe(false);
    expect(fitsEvidence(byId('generous-tit-for-tat').p, ['C', 'C'], ['D', 'C'])).toBe(true);
  });
  it('designBot with afterD 0 behaves like tit for tat', () => {
    const bot = designBot({ first: 1, afterC: 1, afterD: 0, grudge: 0 });
    expect(bot([], [])).toBe(1);
    expect(bot(['C'], ['D'])).toBe(0);
    expect(designBot({ first: 1, afterC: 1, afterD: 1, grudge: 2 })(['C', 'C'], ['D', 'D'])).toBe(0);
  });
  it('codex region extraction returns real code', () => {
    expect(region('tit-for-tat')).toContain('titForTat');
    expect(region('custom-bot')).toContain('designBot');
  });
});

describe('tournament and evolution', () => {
  it('nice strategies top the classic field', () => {
    const { standings } = tournament(STRATEGIES.map((s) => ({ id: s.id, name: s.name, p: s.p })), 200, makeRng(1980));
    for (const s of standings.slice(0, 3)) expect(byId(s.id).traits.nice).toBe(true);
    expect(standings.at(-1)!.id).not.toBe('tit-for-tat');
  });
  it('tit for tat invades a world of cheats', () => {
    const ids = ['always-defect', 'tit-for-tat'];
    const h = evolve(ids.map((id) => ({ id, name: id, p: byId(id).p })), [95, 5], 30, makeRng(7));
    expect(h[30][1]).toBeGreaterThan(0.9);
  });
  it('exploiters boom then crash among saints', () => {
    const ids = ['always-cooperate', 'always-defect', 'tit-for-tat'];
    const h = evolve(ids.map((id) => ({ id, name: id, p: byId(id).p })), [70, 10, 20], 100, makeRng(7));
    expect(Math.max(...h.map((x) => x[1]))).toBeGreaterThan(0.5);
    expect(h[100][2]).toBeGreaterThan(0.9);
  });
});

describe('spatial', () => {
  const size = 15;
  const place = (cells: number[]) => Array.from({ length: size * size }, (_, i) => (cells.includes(i) ? 1 : 0)) as Cell[];
  const runGrid = (g: Cell[], rounds: number) => {
    const pay = pairPayoffs(rounds);
    for (let k = 0; k < 40; k++) g = stepGrid(g, size, pay);
    return share(g);
  };
  it('a lone settler dies, a pair spreads with long relationships', () => {
    expect(runGrid(place([112]), 8)).toBe(0);
    expect(runGrid(place([112, 113]), 8)).toBeGreaterThan(0.5);
  });
  it('level 3 needs a compact block', () => {
    expect(runGrid(place([112, 113, 127, 128]), 3)).toBeGreaterThan(0.5);
    expect(runGrid(place([110, 111, 112, 113]), 3)).toBe(0);
  });
});

describe('noise puzzle and learner', () => {
  it('plain tit for tat fails but moderate forgiveness wins both storms', () => {
    expect(staticRun(0, 0.05).largest).toBe(false);
    expect(staticRun(0.2, 0.05).largest && staticRun(0.2, 0.1).largest).toBe(true);
    expect(staticRun(0.5, 0.1).largest).toBe(false);
  });
  it('q-learner cooperates with tit for tat only if it values the future', () => {
    const far = trainQ(byId('tit-for-tat').p, 20000, makeRng(3), { gamma: 0.9 });
    const near = trainQ(byId('tit-for-tat').p, 20000, makeRng(3), { gamma: 0 });
    expect(far.coopCurve.at(-1)!).toBeGreaterThan(0.9);
    expect(near.coopCurve.at(-1)!).toBeLessThan(0.1);
  });
  it('profile finds tit for tat from tit-for-tat play', () => {
    const p = profileOf([{ m: 'CCDCC', t: 'CDCCC' }, { m: 'CDDD', t: 'DDDD' }, { m: 'CCCC', t: 'CCCC' }]);
    expect(p!.closest).toBe('tit-for-tat');
  });
});
