import { STRATEGIES, byId } from '../engine/strategies.ts';
import { tournament } from '../engine/match.ts';
import { evolve } from '../engine/evolution.ts';
import { trainQ, Q_STATES } from '../engine/qlearn.ts';
import { makeRng } from '../engine/rng.ts';
import { bars, stackedArea, legend, lineChart } from '../ui/charts.ts';
import { esc, onAct, nextFrame, pct } from '../ui/dom.ts';
import { isDone } from '../ui/state.ts';

type Tab = 'tournament' | 'evolution' | 'machine';
let tab: Tab = 'tournament';
const chosen = new Set(STRATEGIES.map((s) => s.id));
const cfg = { rounds: 200, noise: 0, gens: 150, mutation: 0, seed: 1, gamma: 0.9, opponent: 'tit-for-tat', qRounds: 20000 };

const slider = (id: string, label: string, min: number, max: number, step: number, value: number, fmt: (v: number) => string) =>
  `<div class="field"><label for="${id}">${label} <output>${fmt(value)}</output></label><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-fmt="${id}"></div>`;

/** The Lab opens after the Grand Tournament, so the code is reachable early. */
export const labOpen = () => isDone('tournament');

export function labView(el: HTMLElement) {
  if (!labOpen()) {
    el.innerHTML = `<section class="band"><div class="wrap panel"><p class="kicker">The Lab</p><h1>Locked</h1><p>The Lab opens once you finish stop 3, The Grand Tournament. Its experiments make more sense once you have built a strategy of your own.</p><a class="btn primary" href="#journey">Back to the journey</a></div></section>`;
    return;
  }
  let cleanup: (() => void) | undefined;
  const render = () => {
    cleanup?.();
    cleanup = undefined;
    const picker = `<div class="field"><label>Strategies</label><div class="traits">${STRATEGIES.map((s) => `<button class="pill ${chosen.has(s.id) ? 'on' : ''}" style="min-height:36px;${chosen.has(s.id) ? `background:${s.color};border-color:${s.color}` : ''}" data-act="toggle" data-arg="${s.id}">${esc(s.name)}</button>`).join('')}</div></div>`;
    let controls = '';
    if (tab === 'tournament') {
      controls = `${picker}${slider('rounds', 'Rounds per match', 10, 500, 10, cfg.rounds, String)}${slider('noise', 'Noise (moves flipped)', 0, 0.2, 0.01, cfg.noise, (v) => pct(v))}<button class="primary" data-act="run">Run tournament</button>`;
    } else if (tab === 'evolution') {
      controls = `${picker}${slider('noise', 'Noise (moves flipped)', 0, 0.2, 0.01, cfg.noise, (v) => pct(v))}${slider('mutation', 'Mutation per generation', 0, 0.05, 0.005, cfg.mutation, (v) => pct(v, 1))}${slider('gens', 'Generations', 20, 400, 10, cfg.gens, String)}<button class="primary" data-act="run">Evolve</button>`;
    } else {
      controls = `<div class="field"><label for="opp">Opponent</label><select id="opp">${STRATEGIES.map((s) => `<option value="${s.id}" ${cfg.opponent === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
        ${slider('gamma', 'How much the future matters (γ)', 0, 0.99, 0.01, cfg.gamma, (v) => v.toFixed(2))}${slider('qRounds', 'Training rounds', 2000, 50000, 1000, cfg.qRounds, String)}
        <button class="primary" data-act="run">Train the agent</button>
        <p class="small muted">A Q-learning agent knows nothing about game theory. It remembers only the last round and learns, by trial and error, the value of each move in each situation.</p>`;
    }
    el.innerHTML = `<section class="band"><div class="wrap"><p class="kicker">The Lab</p><h1>Run your own experiments</h1>
      <div class="tabs" role="tablist">${(['tournament', 'evolution', 'machine'] as Tab[]).map((t) => `<button role="tab" aria-selected="${tab === t}" data-act="tab" data-arg="${t}">${{ tournament: 'Tournament', evolution: 'Evolution', machine: 'Machine learner' }[t]}</button>`).join('')}</div>
      <div class="grid2"><div class="panel">${controls}</div><div class="panel" id="out"><p class="muted">Set up an experiment and run it.</p></div></div></div></section>`;
    el.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((inp) =>
      inp.addEventListener('input', () => {
        (cfg as any)[inp.id] = +inp.value;
        const out = inp.closest('.field')!.querySelector('output')!;
        out.textContent = inp.id === 'noise' ? pct(+inp.value) : inp.id === 'mutation' ? pct(+inp.value, 1) : inp.id === 'gamma' ? (+inp.value).toFixed(2) : inp.value;
      }),
    );
    el.querySelector<HTMLSelectElement>('#opp')?.addEventListener('change', (e) => (cfg.opponent = (e.target as HTMLSelectElement).value));
  };

  const run = async () => {
    const out = el.querySelector<HTMLElement>('#out')!;
    out.innerHTML = '<p class="muted">Running...</p>';
    await nextFrame();
    cleanup?.();
    const ents = STRATEGIES.filter((s) => chosen.has(s.id)).map((s) => ({ id: s.id, name: s.name, p: s.p }));
    if (tab !== 'machine' && ents.length < 2) {
      out.innerHTML = '<p class="bad">Pick at least two strategies.</p>';
      return;
    }
    const rng = makeRng(cfg.seed++);
    if (tab === 'tournament') {
      const { standings } = tournament(ents, cfg.rounds, rng, cfg.noise, cfg.noise > 0 ? 3 : 1);
      out.innerHTML = `<h3>Standings</h3>${bars(standings.map((s) => ({ name: s.name, value: s.avg, color: byId(s.id).color })))}<p class="small muted">Average points per round. With noise, each pairing is played three times and averaged.</p>`;
    } else if (tab === 'evolution') {
      const h = evolve(ents, ents.map(() => 1), cfg.gens, rng, { noise: cfg.noise, mutation: cfg.mutation });
      const series = ents.map((e) => ({ name: e.name, color: byId(e.id).color }));
      out.innerHTML = `<h3>Population over ${cfg.gens} generations</h3><svg class="chart" id="ev"></svg>${legend(series, h[h.length - 1])}<p class="small muted">Everyone starts with an equal share. Mutation keeps a trickle of every strategy alive, so extinct ones can return.</p>`;
      cleanup = stackedArea(out.querySelector<SVGSVGElement>('#ev')!, series, h);
    } else {
      const r = trainQ(byId(cfg.opponent).p, cfg.qRounds, rng, { gamma: cfg.gamma });
      const policy = r.Q.map((q) => (q[0] >= q[1] ? 'C' : 'D'));
      const label = (s: string) => (s === 'start' ? 'First move' : `I played ${s[0]}, they played ${s[1]}`);
      out.innerHTML = `<h3>What the agent learned against ${esc(byId(cfg.opponent).name)}</h3>
        <svg class="chart" id="ql"></svg><p class="small"><span style="color:#56c8ff">■</span> average points per round <span style="color:#35e0b0;margin-left:10px">■</span> share of cooperation (scaled to 0–5)</p>
        <h4>Learned policy</h4><div class="ledger">${Q_STATES.map((s, i) => `<span class="who">${label(s)}</span><span><span class="mv ${policy[i]}">${policy[i]}</span> <span class="small muted">value C ${r.Q[i][0].toFixed(1)} · D ${r.Q[i][1].toFixed(1)}</span></span>`).join('')}</div>
        <p class="small" style="margin-top:12px">${cfg.gamma < 0.3 ? 'With a short horizon, the agent grabs the immediate temptation. It plays the one-shot Nash equilibrium, just like the logic of chapter 1.' : 'Try lowering γ against Tit for Tat: a machine that does not care about the future learns to defect. Against Grim Trigger, its early exploring can trigger the grudge before it learns anything.'}</p>`;
      cleanup = lineChart(out.querySelector<SVGSVGElement>('#ql')!, [
        { name: 'points per round', color: '#56c8ff', values: r.curve },
        { name: 'cooperation × 5', color: '#35e0b0', values: r.coopCurve.map((c) => c * 5) },
      ], { yMin: 0, yMax: 5, xLabel: (i) => String(Math.round(((i + 1) * cfg.qRounds) / r.curve.length / 1000)) + 'k' });
    }
  };

  onAct(el, {
    tab: (t) => {
      tab = t as Tab;
      render();
    },
    toggle: (id) => {
      chosen.has(id) ? chosen.delete(id) : chosen.add(id);
      render();
    },
    run,
  });
  render();
}
