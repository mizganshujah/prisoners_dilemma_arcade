import type { Chapter } from './types.ts';
import { esc, onAct, pct } from '../ui/dom.ts';
import { stepsBar, strategyMinis, deeper } from './kit.ts';
import { STRATEGIES, designBot, type BotDesign } from '../engine/strategies.ts';
import { tournament } from '../engine/match.ts';
import { makeRng } from '../engine/rng.ts';
import { bars } from '../ui/charts.ts';
import { TRAIT_TEXT } from '../content/codex.ts';

const ROUNDS = 200;
const SEED = 1980;

export function designTraits(d: BotDesign) {
  return {
    nice: d.first === 1 && d.afterC === 1,
    retaliating: d.afterD <= 0.5 || d.grudge > 0,
    forgiving: d.grudge === 0 && d.afterC > 0.5,
    clear: [0, 1].includes(d.afterC) && d.afterD <= 0.4 && [0, 1].includes(d.first),
  };
}

export const arena: Chapter = {
  id: 'tournament',
  n: 3,
  title: 'The Grand Tournament',
  setting: 'A stadium for computer programs. Eleven famous strategies are waiting.',
  concept: 'Axelrod\'s tournament and the four properties of successful strategies',
  art: 'tournament',
  artLabel: 'A stadium scoreboard ranking strategy programs',
  intro: `<p>In 1980 the political scientist Robert Axelrod invited experts to submit computer programs to play the iterated dilemma against each other. Every program met every other one, and its own twin, for ${ROUNDS} rounds. The winner was the shortest program of all.</p><p>Now you enter. Design a rule, run the tournament, and finish in the <b>top 4</b> to pass. Finish second or better for two stars, and do it with all four traits lit (see below) for three.</p>`,
  mount(el, ctx) {
    const d: BotDesign = { first: 1, afterC: 1, afterD: 0, grudge: 0 };
    let result: ReturnType<typeof tournament> | null = null;
    let best = 99;
    let bestStars = 0;
    let runs = 0;

    const field = STRATEGIES.map((s) => ({ id: s.id, name: s.name, p: s.p }));

    const controls = () => {
      const t = designTraits(d);
      return `<div class="panel"><h3>Your program</h3>
        <div class="field"><label>First move</label><div class="row"><button class="${d.first === 1 ? 'coop' : ''}" data-act="first" data-arg="1">Cooperate</button><button class="${d.first === 0 ? 'def' : ''}" data-act="first" data-arg="0">Defect</button></div></div>
        <div class="field"><label for="ac">If they cooperated, I cooperate <output>${pct(d.afterC)}</output></label><input id="ac" type="range" min="0" max="100" step="5" value="${d.afterC * 100}"></div>
        <div class="field"><label for="ad">If they defected, I cooperate <output>${pct(d.afterD)}</output></label><input id="ad" type="range" min="0" max="100" step="5" value="${d.afterD * 100}"></div>
        <div class="field"><label for="gr">Grudge: defect forever after <output>${d.grudge ? d.grudge + ' betrayals' : 'never'}</output></label><input id="gr" type="range" min="0" max="5" step="1" value="${d.grudge}"></div>
        <div class="traits">${Object.entries(t).map(([k, v]) => `<span class="pill ${v ? 'on' : 'off'}" title="${esc(TRAIT_TEXT[k])}">${v ? '✓' : '✗'} ${k}</span>`).join('')}</div>
        <div class="spacer"></div><button class="primary" data-act="run">Enter the tournament</button>
        <p class="small muted">Runs so far: ${runs}${best < 99 ? ` · best finish: #${best}` : ''}. The arena uses the same dice every time, so changes in your result come from your design.</p></div>`;
    };

    const results = () => {
      if (!result) {
        return `<div class="panel deep"><h3>The field</h3><p class="small">${STRATEGIES.map((s) => `<b style="color:${s.color}">${esc(s.name)}</b>`).join(' · ')}</p><p class="small muted">Tip: every strategy is in the <a href="#codex">Codex</a>. Think about who you meet most: a field full of reciprocators rewards different behaviour than a field of cheats.</p></div>`;
      }
      const s = result.standings;
      const rank = s.findIndex((x) => x.id === 'you') + 1;
      const youIdx = field.length; // last entrant
      const h2h = result.h2h[youIdx];
      const theirs = field.map((_, j) => result!.h2h[j][youIdx]);
      const outscored = field.filter((_, j) => h2h[j] > theirs[j]).length;
      const color = (id: string) => (id === 'you' ? '#f3eefc' : STRATEGIES.find((x) => x.id === id)!.color);
      return `<div class="panel"><h3 class="${rank <= 4 ? 'good' : 'bad'}">You finished #${rank} of ${s.length}</h3>
        ${bars(s.map((x) => ({ name: x.id === 'you' ? 'Your program' : x.name, value: x.avg, color: color(x.id), me: x.id === 'you' })))}
        <p class="small muted">Average points per round across all matches.</p>
        <h3 style="margin-top:20px">Your matches, one by one</h3>
        <p class="small">You outscored <b>${outscored}</b> of ${field.length} opponents head-to-head.${rank <= 4 && outscored <= 3 ? ' Yet you are near the top: winning a tournament is not about beating your opponent.' : ''}</p>
        ${bars(
          field.map((f, j) => ({ name: f.name, value: h2h[j], color: h2h[j] >= theirs[j] ? '#35e0b0' : '#ff4d6d', label: `${h2h[j].toFixed(2)} / ${theirs[j].toFixed(2)}` })),
          5,
        )}
        <p class="small muted">Your points per round / theirs. Green: you did at least as well as them.</p>
        ${bestStars > 0 ? `<button class="primary" data-act="finish">Complete chapter (${bestStars} ★)</button>` : ''}</div>`;
    };

    const render = () => {
      el.innerHTML = `${stepsBar(['Design', 'Compete', 'Debrief'], result ? (bestStars > 0 ? 2 : 1) : 0)}<div class="grid2">${controls()}${results()}</div>
        ${bestStars > 0 ? `<div class="spacer"></div><div class="grid2"><div class="panel"><h2>Why the simple, nice programs win</h2>
        <p>Axelrod found that the top programs shared four properties. They were <b>nice</b> (never the first to defect), <b>retaliating</b> (they punished defection straight away), <b>forgiving</b> (they went back to cooperating) and <b>clear</b> (opponents could quickly work out how to get along with them).</p>
        <div class="concept">Tit for Tat never beats a single opponent: at best it ties. It wins because it earns a lot with everyone who is willing to cooperate, and loses little to those who are not. The game is not zero-sum, so your score does not have to come out of someone else's.</div>
        <p>His advice: don't be envious, don't be the first to defect, reciprocate both cooperation and defection, and don't be too clever.</p></div>
        <div>${deeper([
          { title: 'The second tournament', text: 'Axelrod ran a second tournament with 62 entries, after publishing the first results. Everyone knew Tit for Tat had won, and it still won.' },
          { title: 'Context matters', text: 'There is no best strategy in general: the winner depends on the field. Try designs that would beat Tit for Tat in a different crowd in the Lab.' },
        ])}</div></div>` : ''}`;
      const bind = (id: string, key: 'afterC' | 'afterD' | 'grudge', scale: number) => {
        const input = el.querySelector<HTMLInputElement>('#' + id)!;
        input.addEventListener('input', () => {
          (d as any)[key] = +input.value / scale;
          const out = input.closest('.field')!.querySelector('output')!;
          out.textContent = key === 'grudge' ? (d.grudge ? d.grudge + ' betrayals' : 'never') : pct(d[key]);
        });
        input.addEventListener('change', render);
      };
      bind('ac', 'afterC', 100);
      bind('ad', 'afterD', 100);
      bind('gr', 'grudge', 1);
    };

    onAct(el, {
      first: (v) => {
        d.first = +v;
        render();
      },
      run: () => {
        runs++;
        result = tournament([...field, { id: 'you', name: 'Your program', p: designBot({ ...d }) }], ROUNDS, makeRng(SEED));
        const rank = result.standings.findIndex((x) => x.id === 'you') + 1;
        best = Math.min(best, rank);
        const allTraits = Object.values(designTraits(d)).every(Boolean);
        const stars = rank > 4 ? 0 : rank >= 3 ? 1 : allTraits ? 3 : 2;
        bestStars = Math.max(bestStars, stars);
        render();
      },
      finish: () => ctx.finish(bestStars, STRATEGIES.map((s) => s.id)),
    });
    render();
    void strategyMinis;
  },
};
