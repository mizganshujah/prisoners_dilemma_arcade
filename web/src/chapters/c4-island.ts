import type { Chapter } from './types.ts';
import { esc, onAct, nextFrame } from '../ui/dom.ts';
import { stepsBar, deeper } from './kit.ts';
import { byId, STRATEGIES } from '../engine/strategies.ts';
import { evolve } from '../engine/evolution.ts';
import { makeRng } from '../engine/rng.ts';
import { stackedArea, legend, bars } from '../ui/charts.ts';

const GENS = 100;

interface Scenario {
  title: string;
  story: string;
  mix: Record<string, number>;
  lesson: (h: number[][], ids: string[]) => string;
}

const SCENARIOS: Scenario[] = [
  {
    title: 'A predator among saints',
    story: 'Most of the colony shares freely. A few bats never share, and some share only with those who shared with them.',
    mix: { 'always-cooperate': 70, 'always-defect': 10, 'tit-for-tat': 20 },
    lesson: (h, ids) => {
      const d = ids.indexOf('always-defect');
      const peak = h.reduce((b, x, g) => (x[d] > h[b][d] ? g : b), 0);
      return `Always Defect booms first, peaking at ${Math.round(h[peak][d] * 100)}% in generation ${peak}, by feeding on the saints. But as the saints disappear, the exploiters have nothing left to eat, while Tit for Tat keeps earning 3 a round with its own kind. The predator destroys its own food supply.`;
    },
  },
  {
    title: 'A world of cheats',
    story: 'Nearly everyone refuses to share. A small band of reciprocators (5%) arrives on the island.',
    mix: { 'always-defect': 95, 'tit-for-tat': 5 },
    lesson: (h, ids) => {
      const t = ids.indexOf('tit-for-tat');
      const g = h.findIndex((x) => x[t] > 0.5);
      return `Even at 5%, Tit for Tat ${g >= 0 ? `becomes the majority by generation ${g}` : 'struggles'}. Each reciprocator loses only one round to each cheat, then earns 3 a round whenever it meets another reciprocator. Cheats earn 1 a round with each other. As long as reciprocators meet each other often enough, cooperation can invade.`;
    },
  },
  {
    title: 'Everyone at once',
    story: 'All eleven sharing rules from the Codex start with equal numbers.',
    mix: Object.fromEntries(STRATEGIES.map((s) => [s.id, 1])),
    lesson: (h, ids) => {
      const last = h[h.length - 1];
      const alive = ids.filter((_, i) => last[i] > 0.01).map((id) => byId(id).name);
      return `After ${GENS} generations, the survivors are: ${alive.join(', ')}. Every one of them is nice: none defects first. The exploiters and the random players all died out, because they ran out of victims. This is the shape of Axelrod's ecological simulation.`;
    },
  },
];

interface Q {
  text: string;
  options: string[];
  answer: string;
}

function questionsFor(sc: Scenario, h: number[][], ids: string[], idx: number): Q[] {
  const largest = (g: number) => ids[h[g].reduce((b, v, i) => (v > h[g][b] ? i : b), 0)];
  const names = ids.map((id) => byId(id).name);
  if (idx === 2) {
    const d = ids.indexOf('always-defect');
    const candidates = ['always-defect', 'tit-for-tat', 'generous-tit-for-tat', 'grim-trigger', 'pavlov', 'always-cooperate'];
    return [
      { text: `Which lineage will be the largest at generation ${GENS}?`, options: candidates.map((c) => byId(c).name), answer: byId(largest(GENS)).name },
      { text: `Will Always Defect still be around (above 1%) at generation ${GENS}?`, options: ['Yes', 'No'], answer: h[GENS][d] > 0.01 ? 'Yes' : 'No' },
    ];
  }
  return [
    { text: 'Which lineage will be the largest at generation 10?', options: names, answer: byId(largest(10)).name },
    { text: `Which lineage will be the largest at generation ${GENS}?`, options: names, answer: byId(largest(GENS)).name },
  ];
}

export const island: Chapter = {
  id: 'island',
  n: 4,
  title: 'The Island',
  setting: 'A roost of vampire bats. Bats that go two nights without food can starve, so they share blood, or refuse to.',
  concept: 'Evolutionary dynamics: strategies that score well reproduce',
  art: 'island',
  artLabel: 'Bats circling a tree on a tropical island at dusk',
  intro: `<p>Real vampire bats share blood meals with roost-mates who shared with them (Wilkinson, 1984). Here, each family of bats inherits a sharing rule. Every generation, families grow in proportion to how much they earn against the <i>current</i> colony, so a rule's success depends on who else is around.</p><p>You are the island's naturalist. Before each season, <b>predict how the colony will evolve</b>, then watch. Get <b>4 of 6</b> predictions right to pass.</p>`,
  mount(el, ctx) {
    let si = 0;
    let phase: 'predict' | 'reveal' = 'predict';
    const answers: string[][] = SCENARIOS.map(() => []);
    let score = 0;
    let cleanup: (() => void) | undefined;
    const sims = SCENARIOS.map((sc) => {
      const ids = Object.keys(sc.mix);
      const ents = ids.map((id) => ({ id, name: byId(id).name, p: byId(id).p }));
      return { ids, h: evolve(ents, ids.map((i) => sc.mix[i]), GENS, makeRng(7)) };
    });

    const render = () => {
      cleanup?.();
      const sc = SCENARIOS[si];
      const { ids, h } = sims[si];
      const qs = questionsFor(sc, h, ids, si);
      const series = ids.map((id) => ({ name: byId(id).name, color: byId(id).color }));
      const startBars = bars(ids.map((id, i) => ({ name: byId(id).name, value: h[0][i], color: byId(id).color, label: Math.round(h[0][i] * 100) + '%' })), 1);
      const head = `${stepsBar(SCENARIOS.map((s) => s.title), si)}`;
      if (phase === 'predict') {
        el.innerHTML = `${head}<div class="grid2"><div class="panel"><h3>${esc(sc.title)}</h3><p>${esc(sc.story)}</p><h4 class="muted">Generation 0</h4>${startBars}</div>
          <div class="panel"><h3>Your predictions</h3>${qs
            .map(
              (q, qi) => `<div class="field"><label for="q${qi}">${esc(q.text)}</label><select id="q${qi}"><option value="">Choose...</option>${q.options.map((o) => `<option ${answers[si][qi] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`,
            )
            .join('')}<button class="primary" data-act="reveal">Let ${GENS} generations pass</button><p class="small muted">Payoffs per round: both share 3 · refuse vs share 5 / 0 · both refuse 1. Each pair meets for 100 nights.</p></div></div>`;
        el.querySelectorAll('select').forEach((s, qi) => s.addEventListener('change', () => (answers[si][qi] = s.value)));
      } else {
        const right = qs.map((q, qi) => answers[si][qi] === q.answer);
        el.innerHTML = `${head}<div class="panel"><h3>${esc(sc.title)}: generation <span id="gen">0</span></h3><svg class="chart" id="chart"></svg>${legend(series, h[GENS])}</div>
          <div class="spacer"></div><div class="grid2"><div class="panel">${qs
            .map((q, qi) => `<p><b>${esc(q.text)}</b><br>You said ${esc(answers[si][qi] || 'nothing')}: <span class="${right[qi] ? 'good' : 'bad'}">${right[qi] ? 'correct' : 'the answer was ' + esc(q.answer)}</span></p>`)
            .join('')}<div class="concept">${esc(sc.lesson(h, ids))}</div>
          ${si < SCENARIOS.length - 1 ? `<button class="primary" data-act="next">Next season</button>` : `<p class="score">${score} <small>of 6 predictions correct · need 4</small></p>${score >= 4 ? `<button class="primary" data-act="finish">Complete chapter</button>` : ''} <button data-act="restart">Try all three again</button>`}
          </div><div>${si === SCENARIOS.length - 1 ? deeper([
            { title: 'Replicator dynamics', text: 'The rule used here: share(next) = share × fitness ÷ average fitness. It is the workhorse of evolutionary game theory.' },
            { title: 'Evolutionarily stable strategies', text: 'John Maynard Smith asked which strategies, once common, resist invasion. Always Defect resists lone mutants, but not a cluster of reciprocators.' },
          ]) : `<div class="panel deep"><p class="small">Watch for the moment the curves cross. Evolution here has no foresight: each generation simply copies whatever did well last time.</p></div>`}</div></div>`;
        const svg = el.querySelector<SVGSVGElement>('#chart')!;
        const genEl = el.querySelector('#gen')!;
        const d = ids.indexOf('always-defect');
        const peak = d >= 0 ? h.reduce((b, x, g) => (x[d] > h[b][d] ? g : b), 0) : -1;
        const marks = peak > 0 && peak < GENS ? [{ g: peak, text: 'Exploiters peak' }] : [];
        let g = 0;
        let stop = false;
        let disconnect = stackedArea(svg, series, h, { upTo: 0 });
        const tick = () => {
          if (stop) return;
          g = Math.min(GENS, g + 2);
          disconnect();
          disconnect = stackedArea(svg, series, h, { upTo: g, marks });
          genEl.textContent = String(g);
          if (g < GENS) requestAnimationFrame(tick);
        };
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) g = GENS - 2;
        requestAnimationFrame(tick);
        cleanup = () => {
          stop = true;
          disconnect();
        };
      }
    };

    onAct(el, {
      reveal: async () => {
        const qs = questionsFor(SCENARIOS[si], sims[si].h, sims[si].ids, si);
        if (qs.some((_, qi) => !answers[si][qi])) {
          el.querySelector('.primary')!.textContent = 'Make both predictions first';
          return;
        }
        score += qs.filter((q, qi) => answers[si][qi] === q.answer).length;
        phase = 'reveal';
        await nextFrame();
        render();
      },
      next: () => {
        si++;
        phase = 'predict';
        render();
      },
      restart: () => {
        si = 0;
        score = 0;
        answers.forEach((a) => (a.length = 0));
        phase = 'predict';
        render();
      },
      finish: () => ctx.finish(score >= 6 ? 3 : score === 5 ? 2 : 1),
    });
    render();
    return () => cleanup?.();
  },
};
