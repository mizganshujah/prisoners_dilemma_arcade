import type { Chapter } from './types.ts';
import { esc, onAct } from '../ui/dom.ts';
import { stepsBar, strategyMinis, deeper } from './kit.ts';
import { points } from '../engine/match.ts';
import type { Move } from '../engine/types.ts';
import { outcome } from '../ui/outcome.ts';
import { feel } from '../ui/sound.ts';

const STRANGERS = [
  { name: 'A courier in a grey coat', fills: 0.6 },
  { name: 'A nervous student', fills: 0.75 },
  { name: 'A woman who checks her watch twice', fills: 0.35 },
  { name: 'A man in sunglasses, at midnight', fills: 0.2 },
  { name: 'Someone who will not give a name', fills: 0.5 },
  { name: 'A smiling salesman', fills: 0.4 },
];

const QUESTIONS = [
  {
    q: 'Suppose the stranger fills their case. Which choice pays you more?',
    opts: ['Fill mine: I get 3', 'Leave mine empty: I get 5'],
    right: 1,
    cell: 'CC DC',
    why: 'Empty pays 5, full pays 3. Against an honest stranger, cheating pays more.',
  },
  {
    q: 'Now suppose the stranger leaves theirs empty. Which pays you more?',
    opts: ['Fill mine: I get 0', 'Leave mine empty: I get 1'],
    right: 1,
    cell: 'CD DD',
    why: 'Empty pays 1, full pays 0. Against a cheat, cheating still pays more.',
  },
  {
    q: 'Empty is better whatever they do. The stranger reasons the same way. Where do two logical strangers end up?',
    opts: ['Both fill: 3 each', 'Both empty: 1 each', 'One fills, one does not'],
    right: 1,
    cell: 'DD',
    why: 'Both leave their cases empty. Neither can do better by changing only their own choice: this is the Nash equilibrium.',
  },
  {
    q: 'Is there an outcome you would both prefer to that?',
    opts: ['No, 1 each is the best that logic allows', 'Yes: both filling gives 3 each instead of 1'],
    right: 1,
    cell: 'CC',
    why: 'Both filling is better for both of you. That gap between what is rational for each and what is good for both is the dilemma.',
  },
];

export const exchange: Chapter = {
  id: 'exchange',
  n: 1,
  title: 'Midnight Exchange',
  setting: 'An empty parking garage, one sealed briefcase each, strangers you will never see again.',
  concept: 'The one-shot dilemma, dominant strategies and the Nash equilibrium',
  art: 'exchange',
  artLabel: 'Two briefcases, one green and one red, under a single lamp in a dark garage',
  intro: `<p>Every night at midnight you swap sealed briefcases with a stranger. You can <b class="good">fill yours</b> with goods, or <b class="bad">leave it empty</b> and keep your goods. You only find out what they did after the swap, and you never meet the same stranger twice.</p>`,
  mount(el, ctx) {
    let step = 0;
    const log: { you: Move; them: Move; name: string }[] = [];
    let qi = 0;
    let mistakes = 0;
    let answered: number | null = null;

    const matrix = (lit = '', nash = false) => {
      const c = (k: string, a: number, b: number) =>
        `<div class="cell ${lit.split(' ').includes(k) ? 'lit' : ''} ${nash && k === 'DD' ? 'nash' : ''}"><span class="you-n">${a}</span> / <span class="them-n">${b}</span></div>`;
      return `<div class="matrix" aria-label="Payoff table"><div class="h"></div><div class="h">They fill</div><div class="h">They leave it empty</div>
        <div class="h">You fill</div>${c('CC', 3, 3)}${c('CD', 0, 5)}
        <div class="h">You leave it empty</div>${c('DC', 5, 0)}${c('DD', 1, 1)}</div>
        <p class="small muted"><span class="you-n">Your points</span> / <span class="them-n">their points</span></p>`;
    };

    const render = () => {
      const steps = stepsBar(['The swaps', 'The question', 'Debrief'], step);
      if (step === 0) {
        const total = log.reduce((s, r) => s + points(r.you, r.them), 0);
        const done = log.length === STRANGERS.length;
        const next = STRANGERS[log.length];
        el.innerHTML = `${steps}<div class="grid2"><div class="panel">
          <h3>${done ? 'The last stranger leaves' : `Stranger ${log.length + 1} of ${STRANGERS.length}`}</h3>
          ${log.length ? outcome('exchange', log[log.length - 1].you, log[log.length - 1].them) : ''}
          ${done ? `<p>You made ${total} points from six swaps.</p>` : `<p class="muted">${esc(next.name)} sets a briefcase on the hood of the car.</p>`}
          ${done ? '' : `<div class="row"><button class="big coop" data-act="swap" data-arg="C">Fill my case <kbd>C</kbd></button><button class="big def" data-act="swap" data-arg="D">Leave it empty <kbd>D</kbd></button></div>`}
          <div class="spacer"></div>
          <div class="ledger">${log.map((r, i) => `<span class="who">#${i + 1}</span><span>You <span class="mv ${r.you}">${r.you}</span> · they <span class="mv ${r.them}">${r.them}</span> → <b>${points(r.you, r.them)}</b></span>`).join('')}</div>
          ${done ? `<div class="spacer"></div><button class="primary" data-act="next">Think it through</button>` : ''}
        </div><div class="panel deep">${matrix()}<p class="small muted">Green = filled (cooperate), red = empty (defect).</p></div></div>`;
      } else if (step === 1) {
        const q = QUESTIONS[qi];
        el.innerHTML = `${steps}<div class="grid2"><div class="panel">
          <h3>Question ${qi + 1} of ${QUESTIONS.length}</h3><p>${esc(q.q)}</p>
          <div style="display:grid;gap:8px">${q.opts
            .map((o, i) => `<button class="choice ${answered !== null && i === q.right ? 'right' : ''} ${answered === i && i !== q.right ? 'wrong' : ''}" data-act="answer" data-arg="${i}" ${answered !== null && answered === q.right ? 'disabled' : ''}>${esc(o)}</button>`)
            .join('')}</div>
          <p class="feedback ${answered === q.right ? 'good' : 'bad'}">${answered === null ? '' : answered === q.right ? esc(q.why) : 'Not quite. Look at the table and compare the two numbers for you.'}</p>
          ${answered === q.right ? `<button class="primary" data-act="nextq">${qi + 1 < QUESTIONS.length ? 'Next question' : 'See what it means'}</button>` : ''}
        </div><div class="panel deep">${matrix(answered === q.right ? q.cell : '', qi >= 2 && answered === q.right)}</div></div>`;
      } else {
        // what would "always empty" have earned against the same strangers?
        const actual = log.reduce((s, r) => s + points(r.you, r.them), 0);
        const allD = log.reduce((s, r) => s + points('D', r.them), 0);
        const allC = log.reduce((s, r) => s + points('C', r.them), 0);
        el.innerHTML = `${steps}<div class="grid2"><div class="panel">
          <h2>Logic leads you both to the worse outcome</h2>
          <p>Against the same six strangers, always leaving your case empty would have earned <b class="bad">${allD}</b> points, always filling it <b class="good">${allC}</b>, and you earned <b>${actual}</b>. Against <i>each</i> stranger, empty did at least as well. That is what a <b>dominant strategy</b> means.</p>
          <div class="concept">When each player follows their dominant strategy, both defect. Neither can gain by changing alone, so it is a <b>Nash equilibrium</b>, yet both would be better off cooperating. Mutual cooperation is <b>Pareto efficient</b>; mutual defection is not.</div>
          <p>Classical game theory stops here: in a one-shot game, cooperation is irrational. But real life is rarely one-shot. You see the same neighbours, colleagues and trading partners again and again.</p>
          <p><b>What changes when the stranger comes back tomorrow?</b></p>
          <div class="row"><button class="primary" data-act="finish">Complete chapter</button></div>
        </div><div>${strategyMinis(['always-defect', 'always-cooperate'])}<div class="spacer"></div>${deeper([
          { title: 'Nash equilibrium', text: 'John Nash defined it in a one-page paper in 1950. Look up "best response" and "dominance" to see how equilibria are found in bigger games.' },
          { title: 'The sealed bags', text: 'This garage swap is a version of Douglas Hofstadter\'s "sealed bag exchange", from his 1983 Scientific American columns.' },
        ])}</div></div>`;
      }
    };

    onAct(el, {
      swap: (m) => {
        const s = STRANGERS[log.length];
        if (!s) return;
        const r = { you: m as Move, them: (Math.random() < s.fills ? 'C' : 'D') as Move, name: s.name };
        log.push(r);
        render();
        feel(el.querySelector('.panel'), r.you, r.them);
      },
      next: () => {
        step = 1;
        render();
      },
      answer: (i) => {
        if (answered === QUESTIONS[qi].right) return;
        answered = +i;
        if (answered !== QUESTIONS[qi].right) mistakes++;
        render();
      },
      nextq: () => {
        answered = null;
        if (++qi >= QUESTIONS.length) step = 2;
        render();
      },
      finish: () => ctx.finish(mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1, ['always-defect', 'always-cooperate']),
    });
    render();
  },
};
