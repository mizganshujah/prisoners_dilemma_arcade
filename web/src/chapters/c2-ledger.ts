import type { Chapter } from './types.ts';
import { esc, onAct, tape } from '../ui/dom.ts';
import { stepsBar, strategyMinis, deeper, shuffle, pick } from './kit.ts';
import { STRATEGIES, byId, fitsEvidence } from '../engine/strategies.ts';
import { points } from '../engine/match.ts';
import type { Move } from '../engine/types.ts';
import { CODEX } from '../content/codex.ts';
import { recordMoves } from '../ui/state.ts';
import { outcome } from '../ui/outcome.ts';
import { feel } from '../ui/sound.ts';

const TRADES = 10;
const GOLD_TARGET = 80;
const SEAL_TARGET = 3;
const NAMES = ['Mira of the Salt Road', 'Old Teodor', 'The Brothers Kade', 'Widow Lune'];
const POOLS = [
  ['tit-for-tat', 'generous-tit-for-tat', 'tit-for-two-tats'],
  ['always-defect', 'suspicious-tit-for-tat', 'joss'],
  ['grim-trigger', 'pavlov', 'tester'],
  ['always-cooperate', 'random', 'tit-for-tat'],
];

interface Merchant {
  name: string;
  sid: string;
  you: Move[];
  them: Move[];
  guess: string;
}

export const ledger: Chapter = {
  id: 'ledger',
  n: 2,
  title: 'The Silk Ledger',
  setting: 'A trading post on a caravan route. Four merchants, ten trades each, every season.',
  concept: 'Repeated games, the shadow of the future, and reading an opponent\'s strategy',
  art: 'ledger',
  artLabel: 'Merchant sailing ships crossing a moonlit sea',
  intro: `<p>This time the strangers come back. Each season you trade ten times with each of four merchants. In every trade, both sides either ship <b class="good">honest silk</b> or a <b class="bad">crate of rocks</b>, with the same payoffs as the garage.</p><p>Each merchant secretly follows one fixed rule. To earn your trading charter you need <b>${GOLD_TARGET} gold</b> and <b>${SEAL_TARGET} guild seals</b>, which you win by naming each merchant's rule correctly at the end. Being nice earns gold. Testing them earns knowledge. You cannot have all of both.</p>`,
  mount(el, ctx) {
    let step = 0;
    let sel = 0;
    let merchants: Merchant[] = [];
    let attempts = 0;
    let lastTrade: { i: number; you: Move; them: Move } | null = null;

    const newSeason = () => {
      attempts++;
      lastTrade = null;
      const ids = POOLS.map((pool) => pick(pool));
      merchants = shuffle(ids).map((sid, i) => ({ name: NAMES[i], sid, you: [], them: [], guess: '' }));
      sel = 0;
      step = 0;
    };

    const gold = () => merchants.reduce((s, m) => s + m.you.reduce((g, mv, i) => g + points(mv, m.them[i]), 0), 0);
    const tradesLeft = () => merchants.reduce((s, m) => s + TRADES - m.you.length, 0);

    const verdict = (m: Merchant) => {
      if (m.guess === m.sid) return { seals: 1, text: 'Exactly right', cls: 'good' };
      if (m.guess && fitsEvidence(byId(m.guess).p, m.them, m.you)) return { seals: 0.5, text: 'Fits the evidence, but you never tested the difference', cls: 'warn' };
      return { seals: 0, text: m.guess ? 'Your trades prove it was not that' : 'No guess', cls: 'bad' };
    };

    const render = () => {
      const steps = stepsBar(['Trade', 'Name the rules', 'Debrief'], step);
      if (step === 0) {
        const m = merchants[sel];
        const left = TRADES - m.you.length;
        el.innerHTML = `${steps}<div class="row" style="justify-content:space-between;align-items:end;margin-bottom:14px">
            <div class="score">${gold()} <small>gold · target ${GOLD_TARGET}</small></div>
            <div class="score">${tradesLeft()} <small>trades left this season</small></div></div>
          <div class="merchants">${merchants
            .map((x, i) => {
              const g = x.you.reduce((s, mv, k) => s + points(mv, x.them[k]), 0);
              return `<button class="merchant ${i === sel ? 'sel' : ''}" data-act="sel" data-arg="${i}"><b>${esc(x.name)}</b><span class="small muted">${x.you.length}/${TRADES} trades · ${g} gold</span>${tape(x.them)}</button>`;
            })
            .join('')}</div>
          <div class="spacer"></div>
          <div class="grid2"><div class="panel">
            <h3>Trading with ${esc(m.name)}</h3>
            <div class="ledger"><span class="who">You</span>${tape([...m.you, ...Array(left).fill('empty')].map((x) => x))}<span class="who">Them</span>${tape([...m.them, ...Array(left).fill('empty')])}</div>
            ${lastTrade && lastTrade.i === sel ? outcome('ledger', lastTrade.you, lastTrade.them, m.name) : '<div class="spacer"></div>'}
            ${left > 0 ? `<div class="row"><button class="big coop" data-act="trade" data-arg="C">Ship honest silk <kbd>C</kbd></button><button class="big def" data-act="trade" data-arg="D">Ship rocks <kbd>D</kbd></button></div>` : `<p class="muted">Season over with ${esc(m.name)}.</p>`}
            ${tradesLeft() === 0 ? `<div class="spacer"></div><button class="primary" data-act="toGuess">Name their rules</button>` : ''}
          </div><div class="panel deep"><h3>How to think about it</h3>
            <p class="small">Everyone looks the same while you are cooperating: a saint, Tit for Tat and Grim Trigger all ship honest goods back. Only a defection reveals the difference, and against Grim Trigger it costs you every remaining trade.</p>
            <p class="small"><b>When</b> you test matters. A probe on the last trade costs almost nothing, but it also tells you very little about what happens next.</p>
            <p class="small muted">Payoffs: both honest 3 each · rocks vs honest 5 / 0 · both rocks 1 each.</p></div></div>`;
        // empty placeholders render as squares
        el.querySelectorAll('.mv.empty').forEach((s) => (s.textContent = ''));
      } else if (step === 1) {
        el.innerHTML = `${steps}<div class="grid2"><div class="panel"><h3>Name each merchant's rule</h3>
          <p class="small muted">An exact match earns a seal. A guess that fits everything you saw, but that you never put to the test, earns half a seal.</p>
          ${merchants
            .map(
              (m, i) => `<div class="field"><label for="g${i}">${esc(m.name)}</label>${tape(m.them)}<select id="g${i}" data-i="${i}"><option value="">Choose a rule...</option>${STRATEGIES.map((s) => `<option value="${s.id}" ${m.guess === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>`,
            )
            .join('')}
          <button class="primary" data-act="judge">Submit to the guild</button></div>
          <div class="panel deep"><h3>The suspects</h3>${STRATEGIES.map((s) => `<p class="small"><b style="color:${s.color}">${esc(s.name)}</b>: ${esc(CODEX[s.id].tagline)}</p>`).join('')}</div></div>`;
        el.querySelectorAll('select').forEach((s) => s.addEventListener('change', () => (merchants[+s.dataset.i!].guess = s.value)));
      } else {
        const seals = merchants.reduce((s, m) => s + verdict(m).seals, 0);
        const g = gold();
        const passed = seals >= SEAL_TARGET && g >= GOLD_TARGET;
        const allExact = merchants.every((m) => m.guess === m.sid);
        const stars = !passed ? 0 : allExact && g >= 90 ? 3 : seals >= 3.5 ? 2 : 1;
        el.innerHTML = `${steps}<div class="row" style="gap:30px;margin-bottom:16px"><div class="score ${g >= GOLD_TARGET ? 'good' : 'bad'}">${g} <small>gold of ${GOLD_TARGET}</small></div><div class="score ${seals >= SEAL_TARGET ? 'good' : 'bad'}">${seals} <small>seals of ${SEAL_TARGET}</small></div></div>
          <div class="grid2"><div class="panel"><h2>${passed ? 'The guild grants your charter' : 'No charter this season'}</h2>
          ${merchants
            .map((m) => {
              const v = verdict(m);
              const s = byId(m.sid);
              return `<div style="margin-bottom:14px"><b>${esc(m.name)}</b> was <b style="color:${s.color}">${esc(s.name)}</b>. You said ${m.guess ? esc(byId(m.guess).name) : 'nothing'}: <span class="${v.cls}">${esc(v.text)}</span>.<div class="ledger" style="margin-top:6px"><span class="who">You</span>${tape(m.you)}<span class="who">Them</span>${tape(m.them)}</div><p class="small muted">${esc(CODEX[m.sid].vsYou)}</p></div>`;
            })
            .join('')}
          <div class="concept">In a repeated game, your move today changes how others treat you tomorrow. Axelrod called this the <b>shadow of the future</b>: the longer it falls, the more cooperation pays. Notice also how hard it is to tell strategies apart without paying to test them.</div>
          <div class="row">${passed ? `<button class="primary" data-act="finish" data-arg="${stars}">Complete chapter</button>` : ''}<button data-act="again">${passed ? 'Play another season for more stars' : 'Try a new season'}</button></div>
          <p class="small muted">Season ${attempts}. Each season deals the merchants new rules.</p></div>
          <div>${strategyMinis(merchants.map((m) => m.sid))}<div class="spacer"></div>${deeper([
            { title: 'Hypothesis testing', text: 'You just did what scientists do: you designed experiments (defections) to tell apart theories that predict the same thing until tested.' },
            { title: 'Folk theorem', text: 'In infinitely repeated games, almost any outcome, cooperation included, can be an equilibrium. Search for "folk theorem game theory".' },
          ])}</div></div>`;
      }
    };

    onAct(el, {
      sel: (i) => {
        sel = +i;
        render();
      },
      trade: (mv) => {
        const m = merchants[sel];
        if (m.you.length >= TRADES) return;
        const p = byId(m.sid).p(m.them, m.you);
        const them: Move = Math.random() < p ? 'C' : 'D';
        m.them.push(them);
        m.you.push(mv as Move);
        lastTrade = { i: sel, you: mv as Move, them };
        if (m.you.length === TRADES) {
          recordMoves(m.you, m.them);
          const nextOpen = merchants.findIndex((x) => x.you.length < TRADES);
          if (nextOpen >= 0) sel = nextOpen;
        }
        render();
        feel(el.querySelector('.grid2 .panel'), mv as Move, them);
      },
      toGuess: () => {
        step = 1;
        render();
      },
      judge: () => {
        step = 2;
        render();
      },
      again: () => {
        newSeason();
        render();
      },
      finish: (s) => ctx.finish(+s, merchants.map((m) => m.sid)),
    });
    newSeason();
    render();
  },
};
