import type { Chapter } from './types.ts';
import { esc, onAct, pct } from '../ui/dom.ts';
import { stepsBar, deeper } from './kit.ts';
import { progress } from '../ui/state.ts';
import { profileOf } from '../engine/profile.ts';
import { byId } from '../engine/strategies.ts';
import { CODEX } from '../content/codex.ts';

const CASES = [
  {
    story: 'Western Front, 1915. British and German units sit in trenches facing each other for months. Without orders, they start shelling at predictable times and places, and avoid hurting each other. Commanders hate it.',
    q: 'What made this "live and let live" system possible?',
    opts: ['The soldiers were friends before the war', 'The same units faced each other day after day', 'Commanders ordered a ceasefire', 'Shells were too expensive to waste'],
    right: 1,
    why: 'A long shadow of the future. Rotating units between sectors, and ordering raids that broke the rhythm, were what finally destroyed it (Axelrod, chapter 4).',
  },
  {
    story: 'A vampire bat that misses two meals in a row may starve. Bats that have fed regurgitate blood for hungry roost-mates, and they are far more likely to feed those that fed them before.',
    q: 'Which idea from your journey does this match most closely?',
    opts: ['A dominant strategy', 'Direct reciprocity: help those who helped you', 'A Nash equilibrium of mutual defection', 'Random play'],
    right: 1,
    why: 'Wilkinson (1984) found that sharing depends on past sharing, much like Tit for Tat, and it pays because roost-mates meet again and again.',
  },
  {
    story: 'Two rival powers agree to cut their nuclear arsenals. Neither trusts the other, so the treaty is done in small steps, with inspectors checking each step before the next.',
    q: 'Why small, verified steps rather than one big disarmament?',
    opts: ['Each step is a short game, so cheating can be spotted and answered before much is lost', 'Small steps are cheaper to print', 'It lets one side win', 'Verification makes cooperation unnecessary'],
    right: 0,
    why: 'Breaking one big dilemma into many small rounds creates a repeated game. Verification makes defection visible, so retaliation and therefore trust are possible.',
  },
  {
    story: 'A colleague sends you a curt one-line reply. It could be rudeness, or just a busy day. Your relationship has been good for years.',
    q: 'What does the noise chapter suggest you do?',
    opts: ['Reply curtly too, to show you will not be pushed around', 'Cut them off for good', 'Give them the benefit of the doubt this time, while noticing if it becomes a pattern', 'Always ignore all rudeness from anyone'],
    right: 2,
    why: 'In a noisy world, measured generosity breaks echo feuds. Generous Tit for Tat still retaliates against a pattern; it just does not assume the worst every time.',
  },
  {
    story: 'You open a small shop in a district where everyone undercuts each other. A few nearby shops are trying fair prices and recommend each other\'s customers.',
    q: 'Which lesson from The Frontier applies?',
    opts: ['Stay alone, so nobody can exploit you', 'Join the cluster of cooperators near you, which can grow from the inside', 'Undercut the fair shops first', 'Move every month'],
    right: 1,
    why: 'Network reciprocity: a cluster of cooperators earns enough from each other to outscore the defectors on its border.',
  },
  {
    story: 'At the end of a long tournament, Tit for Tat has the highest total score. Yet in every single match it played, it scored the same as or less than its opponent.',
    q: 'How is that possible?',
    opts: ['The scores were added up wrongly', 'It won by beating the weakest players heavily', 'The game is not zero-sum: it earned a lot together with cooperators instead of beating anyone', 'It was lucky'],
    right: 2,
    why: 'You do not need to beat your partner to do well. "Don\'t be envious" was Axelrod\'s first piece of advice.',
  },
];

const RULES = [
  ['Don\'t be envious', 'Measure yourself against what you could earn, not against your partner.'],
  ['Don\'t be the first to defect', 'Every top strategy was nice.'],
  ['Reciprocate both cooperation and defection', 'Be retaliating, and be forgiving.'],
  ['Don\'t be too clever', 'Clear strategies get cooperation; tricks start feuds.'],
];

export const longGame: Chapter = {
  id: 'long',
  n: 7,
  title: 'The Long Game',
  setting: 'The road back. Everything you learned, out in the real world.',
  concept: 'Putting it together: from tournaments to trenches, bats and treaties',
  art: 'long',
  artLabel: 'A road running towards a dawn sun over a glowing grid',
  intro: `<p>You have seen cooperation die in a single exchange and rise again over repeated ones. You have watched exploiters starve, clusters spread and forgiveness pay off in the static. The last test is whether you can recognise the same game when it does not look like a game. Get <b>4 of 6</b> right to finish.</p>`,
  mount(el, ctx) {
    let step = 0;
    let qi = 0;
    let answered: number | null = null;
    let wrongThisQ = false;
    let correct = 0;

    const render = () => {
      const steps = stepsBar(['Field cases', 'Your profile', 'The lessons'], step);
      if (step === 0) {
        const c = CASES[qi];
        el.innerHTML = `${steps}<div class="grid2"><div class="panel"><p class="kicker">Case ${qi + 1} of ${CASES.length}</p><p>${esc(c.story)}</p><h3>${esc(c.q)}</h3>
          <div style="display:grid;gap:8px">${c.opts.map((o, i) => `<button class="choice ${answered !== null && i === c.right && answered === c.right ? 'right' : ''} ${answered === i && i !== c.right ? 'wrong' : ''}" data-act="answer" data-arg="${i}" ${answered === c.right ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
          <p class="feedback ${answered === c.right ? 'good' : 'bad'}">${answered === null ? '' : answered === c.right ? '' : 'Not that one. Think about which chapter this situation echoes.'}</p>
          ${answered === c.right ? `<p class="small">${esc(c.why)}</p><button class="primary" data-act="nextq">${qi + 1 < CASES.length ? 'Next case' : 'See results'}</button>` : ''}
          </div><div class="panel deep"><h3>Score</h3><p class="score">${correct} <small>right first time · need 4 of 6</small></p></div></div>`;
      } else if (step === 1) {
        const p = profileOf(progress.matches);
        const passed = correct >= 4;
        el.innerHTML = `${steps}<div class="grid2"><div class="panel">${passed ? '' : `<h3 class="bad">${correct} of 6 right first time</h3><p>You need 4. <button data-act="restart">Try the cases again</button></p>`}
          <h2>Which strategy are you?</h2>${p ? `<p>Across the ${p.moves} moves you made in the Ledger and the Static, you:</p>
          <ul><li>opened with cooperation in <b>${pct(p.first)}</b> of relationships,</li><li>cooperated after they cooperated <b>${pct(p.afterC)}</b> of the time,</li><li>and cooperated after they defected <b>${pct(p.afterD)}</b> of the time.</li></ul>
          <p>The closest classic strategy is <b style="color:${byId(p.closest).color}">${esc(byId(p.closest).name)}</b>: ${esc(CODEX[p.closest].tagline)}</p>
          <p class="small muted">${esc(CODEX[p.closest].weakness)}</p>` : `<p class="muted">Play The Silk Ledger or The Static to build a profile.</p>`}
          ${passed ? `<button class="primary" data-act="toLessons">The lessons</button>` : ''}</div>
          <div class="panel deep"><h3>Humans and machines</h3><p class="small">People are not perfectly rational and not perfectly selfish. In lab experiments, many cooperate in the first round and reciprocate after that, much like a slightly generous Tit for Tat.</p><p class="small">Machines can learn the same lesson. In the Lab you can watch a reinforcement-learning agent discover cooperation against Tit for Tat, but only if it cares enough about the future.</p></div></div>`;
      } else {
        el.innerHTML = `${steps}<div class="grid2"><div class="panel"><h2>What the long game teaches</h2>
          ${RULES.map(([t, d]) => `<p><b>${esc(t)}.</b> ${esc(d)}</p>`).join('')}
          <div class="concept">Cooperation does not need trust, friendship or even intelligence. It needs a future: meeting again, being able to recognise each other, and responding to what the other side does. Given that, the nice, retaliating, forgiving and clear strategies take over, not because they are kind, but because they work.</div>
          <p>Martin Nowak later named five ways cooperation evolves: kin selection, direct reciprocity (this whole journey), indirect reciprocity (reputation), network reciprocity (The Frontier) and group selection.</p>
          <div class="row"><button class="primary" data-act="finish">Finish the journey and open the Lab</button></div></div>
          <div>${deeper([
            { title: 'Indirect reciprocity', text: 'Helping those who help others: reputation, reviews, credit scores. Nowak & Sigmund, "Evolution of indirect reciprocity", Nature 2005.' },
            { title: 'Extortion', text: 'Press and Dyson (2012) found strategies that guarantee they score more than their partner. They win every match, and lose the evolutionary long game. Sound familiar?' },
            { title: 'Public goods', text: 'Climate, fisheries and open-source software are dilemmas with many players at once. Look up "tragedy of the commons" and Elinor Ostrom\'s work on how communities solve them.' },
          ])}</div></div>`;
      }
    };

    onAct(el, {
      answer: (i) => {
        const c = CASES[qi];
        if (answered === c.right) return;
        answered = +i;
        if (answered === c.right && !wrongThisQ) correct++;
        if (answered !== c.right) wrongThisQ = true;
        render();
      },
      nextq: () => {
        answered = null;
        wrongThisQ = false;
        if (++qi >= CASES.length) step = 1;
        render();
      },
      restart: () => {
        qi = 0;
        correct = 0;
        step = 0;
        render();
      },
      toLessons: () => {
        step = 2;
        render();
      },
      finish: () => ctx.finish(correct === 6 ? 3 : correct === 5 ? 2 : 1),
    });
    render();
  },
};
