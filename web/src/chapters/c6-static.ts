import type { Chapter } from './types.ts';
import { onAct, nextFrame, pct } from '../ui/dom.ts';
import { stepsBar, strategyMinis, deeper } from './kit.ts';
import type { Move } from '../engine/types.ts';
import { points, flip } from '../engine/match.ts';
import { staticRun, STATIC_NOISE, STATIC_GENS } from '../engine/static.ts';
import { byId } from '../engine/strategies.ts';
import { stackedArea, legend } from '../ui/charts.ts';
import { recordMoves } from '../ui/state.ts';
import { outcome } from '../ui/outcome.ts';
import { feel } from '../ui/sound.ts';

const RADIO_ROUNDS = 10;
const TRANSMISSIONS = 8;

export const staticCh: Chapter = {
  id: 'static',
  n: 6,
  title: 'The Static',
  setting: 'Two radio outposts across a frozen sea. Messages get garbled in the static.',
  concept: 'Noise, echo feuds, and the right amount of forgiveness',
  art: 'static',
  artLabel: 'Two radio towers across an icy sea with a garbled signal between them',
  intro: `<p>Every night the outposts radio each other: <b class="good">"we stand down"</b> or <b class="bad">"we attack"</b>. But the storm garbles messages. Sometimes "stand down" arrives as "attack".</p><p>In a world without mistakes, Tit for Tat is hard to beat. In this world, you will need to decide <b>how often to give the other side the benefit of the doubt</b>. Become the most common strategy in at least one storm to pass. Win both storms for more stars.</p>`,
  mount(el, ctx) {
    let step = 0;
    // radio duel against Tit for Tat
    const sent: Move[] = [];
    const arrived: Move[] = []; // what they heard from you
    const theirs: Move[] = []; // what they sent
    const heard: Move[] = []; // what you heard from them
    // the puzzle
    let g = 0;
    let runs = 0;
    let last: { g: number; res: ReturnType<typeof staticRun>[] } | null = null;
    let best: { g: number; min: number; stars: number } | null = null;
    let hint = '';
    const cleanups: Array<() => void> = [];

    const render = () => {
      cleanups.splice(0).forEach((f) => f());
      const steps = stepsBar(['The radio', 'Tune the forgiveness', 'Debrief'], step);
      if (step === 0) {
        const done = sent.length >= RADIO_ROUNDS;
        const garbled = sent.map((m, i) => m !== arrived[i] || theirs[i] !== heard[i]);
        el.innerHTML = `${steps}<div class="grid2"><div class="panel"><h3>Night ${Math.min(sent.length + 1, RADIO_ROUNDS)} of ${RADIO_ROUNDS}</h3>
          <p class="small muted">The other outpost runs Tit for Tat: it repeats whatever it <i>heard</i> from you last night.</p>
          <div class="ledger">
            <span class="who">You sent</span><div class="tape">${sent.map((m) => `<span class="mv ${m}">${m}</span>`).join('')}</div>
            <span class="who">They heard</span><div class="tape">${arrived.map((m, i) => `<span class="mv ${m} ${m !== sent[i] ? 'x' : ''}">${m}</span>`).join('')}</div>
            <span class="who">They sent</span><div class="tape">${theirs.map((m) => `<span class="mv ${m}">${m}</span>`).join('')}</div>
            <span class="who">You heard</span><div class="tape">${heard.map((m, i) => `<span class="mv ${m} ${m !== theirs[i] ? 'x' : ''}">${m}</span>`).join('')}</div>
          </div><p class="small muted">Dashed outline = garbled by the storm.</p>
          ${sent.length ? outcome('static', sent[sent.length - 1], heard[heard.length - 1]) + (arrived[arrived.length - 1] !== sent[sent.length - 1] ? '<p class="small warn">The storm garbled your message: they heard an attack.</p>' : heard[heard.length - 1] !== theirs[theirs.length - 1] ? '<p class="small warn">The storm garbled their message. Did they really attack?</p>' : '') : ''}
          ${done ? '' : `<div class="row"><button class="big coop" data-act="radio" data-arg="C">"We stand down" <kbd>C</kbd></button><button class="big def" data-act="radio" data-arg="D">"We attack" <kbd>D</kbd></button></div>`}
          ${done ? `<p>Your score: <b>${sent.reduce((s, m, i) => s + points(m, theirs[i]), 0)}</b>. ${garbled.filter(Boolean).length} messages were garbled.</p><button class="primary" data-act="toPuzzle">What went wrong?</button>` : ''}
          </div><div class="panel deep"><h3>Watch for the echo</h3><p class="small">When one of your peaceful messages arrives as an attack, Tit for Tat attacks back. If you then retaliate for <i>that</i>, the two of you trade blows forever: C D, D C, D C... This is an <b>echo feud</b>, and two perfectly reasonable Tit for Tats cannot escape it alone.</p><p class="small">You can only see what you <i>heard</i>. Did they really attack, or was it the storm?</p></div></div>`;
      } else if (step === 1) {
        const series = last?.res[0].ents.map((e) => ({ name: e.id === 'you' ? 'Your outpost' : e.name, color: e.id === 'you' ? '#f3eefc' : byId(e.id).color }));
        el.innerHTML = `${steps}<div class="grid2"><div class="panel"><h3>Your outpost's rule</h3>
          <p>Cooperate first. Cooperate whenever you heard cooperation. When you hear an attack, still cooperate some of the time:</p>
          <div class="field"><label for="gen">Forgiveness after an attack <output>${pct(g)}</output></label><input id="gen" type="range" min="0" max="60" step="5" value="${g * 100}"></div>
          <p class="small muted">0% is plain Tit for Tat. The colony also holds Tit for Tat, Grim Trigger, Always Defect, Pavlov, Always Cooperate and Random, equal numbers at the start, evolving for ${STATIC_GENS} generations.</p>
          <button class="primary" data-act="test" ${runs >= TRANSMISSIONS ? 'disabled' : ''}>Test in both storms (${TRANSMISSIONS - runs} tests left)</button>
          ${hint ? `<p class="small warn">${hint}</p>` : ''}${best ? `<p class="small">Best so far: ${pct(best.g)} forgiveness (${best.stars} ★).</p>` : ''}
          ${last ? last.res.map((r, i) => `<p class="${r.largest ? 'good' : 'bad'}">${i === 0 ? 'Light' : 'Heavy'} storm (${pct(STATIC_NOISE[i])} garbled): you ended at ${pct(r.you)}${r.largest ? ', the most common strategy.' : r.you < 0.01 ? ' and died out.' : ', not the most common.'}</p>`).join('') : ''}
          ${best ? `<button class="primary" data-act="debrief">Finish (${best.stars} ★)</button>` : runs >= TRANSMISSIONS ? `<button data-act="retry">Start over with ${TRANSMISSIONS} new tests</button>` : ''}
          </div><div class="panel">${last ? `<h4>Light storm, forgiveness ${pct(last.g)}</h4><svg class="chart" id="c0"></svg><h4 style="margin-top:14px">Heavy storm</h4><svg class="chart" id="c1"></svg>${legend(series!)}` : `<h3>Think before you test</h3><p class="small">You only have ${TRANSMISSIONS} tests. Too little forgiveness and echo feuds wreck you. Too much and Always Defect learns that it can walk all over you. Is the best amount the same in a light storm as in a heavy one?</p>`}</div></div>`;
        const input = el.querySelector<HTMLInputElement>('#gen')!;
        input.addEventListener('input', () => {
          g = +input.value / 100;
          input.closest('.field')!.querySelector('output')!.textContent = pct(g);
        });
        if (last) {
          last.res.forEach((r, i) => cleanups.push(stackedArea(el.querySelector<SVGSVGElement>('#c' + i)!, series!, r.history)));
        }
      } else {
        el.innerHTML = `${steps}<div class="grid2"><div class="panel"><h2>Forgive, but not too much</h2>
          <p>Your best rule forgave ${pct(best!.g)} of attacks. In this colony, plain Tit for Tat (0%) gets dragged into feuds, while Grim Trigger turns every garbled message into permanent war. Forgiving too much feeds Always Defect, especially when the storm is heavy.</p>
          <div class="concept">With noise, the winning strategies are still <b>nice</b> and <b>retaliating</b>, but they must also be <b>forgiving</b> enough to break echo feuds. Nowak and Sigmund showed that Generous Tit for Tat, which forgives one defection in three, thrives in exactly this kind of world. Pavlov is another answer: it repairs feuds by itself.</div>
          <p>Think about your own life: a short email read as rude, a friend who forgot to reply. Assuming the worst every time starts feuds; assuming the best every time gets you used.</p>
          <button class="primary" data-act="finish">Complete chapter</button></div>
          <div>${strategyMinis(['generous-tit-for-tat', 'pavlov', 'grim-trigger'])}<div class="spacer"></div>${deeper([
            { title: 'Why exactly one third?', text: 'Generous Tit for Tat forgives with probability min(1 − (T−R)/(R−S), (R−P)/(T−P)). With payoffs 5, 3, 1, 0 that is 1/3: the most generous it can be before exploiting it becomes profitable.' },
            { title: 'Pavlov vs Tit for Tat', text: 'Nowak & Sigmund (1993), "A strategy of win-stay, lose-shift that outperforms tit-for-tat", Nature 364.' },
          ])}</div></div>`;
      }
    };


    onAct(el, {
      radio: (m) => {
        const mine = m as Move;
        const n = sent.length;
        // the storm always strikes your first peaceful message after night 2, then 10% at random
        const forced = n >= 2 && mine === 'C' && !sent.some((x, i) => x !== arrived[i]);
        const a = forced || Math.random() < 0.1 ? flip(mine) : mine;
        const t: Move = n === 0 ? 'C' : arrived[n - 1];
        const h = n > 2 && Math.random() < 0.1 ? flip(t) : t;
        sent.push(mine);
        arrived.push(a);
        theirs.push(t);
        heard.push(h);
        if (sent.length === RADIO_ROUNDS) recordMoves(sent, heard);
        render();
        feel(el.querySelector('.panel'), mine, h);
      },
      toPuzzle: () => {
        step = 1;
        render();
      },
      test: async (_a, btn) => {
        if (runs >= TRANSMISSIONS) return;
        btn.textContent = 'Transmitting...';
        await nextFrame();
        runs++;
        const res = STATIC_NOISE.map((n) => staticRun(g, n));
        last = { g, res };
        const wins = res.filter((r) => r.largest).length;
        const min = Math.min(...res.map((r) => r.you));
        if (wins > 0) {
          const stars = wins === 2 && min >= 0.75 ? 3 : wins === 2 ? 2 : 1;
          if (!best || stars > best.stars || (stars === best.stars && min > best.min)) best = { g, min, stars };
        }
        hint =
          wins === 2 && min >= 0.75
            ? 'Right in the sweet spot.'
            : !res[0].largest
              ? 'Too unforgiving: one garbled message and the feuds never end. Forgive more.'
              : !res[1].largest && g >= 0.35
                ? 'Too generous for the heavy storm: the cheats are walking all over you. Forgive a little less.'
                : !res[1].largest
                  ? 'The heavy storm still drags you into feuds. Forgive a little more.'
                  : 'Both storms won. Can you grow even bigger in the heavy one?';
        render();
      },
      retry: () => {
        runs = 0;
        render();
      },
      debrief: () => {
        step = 2;
        render();
      },
      finish: () => ctx.finish(best!.stars, ['generous-tit-for-tat', 'pavlov']),
    });
    render();
    return () => cleanups.forEach((f) => f());
  },
};
