import { CHAPTERS, isOpen } from '../chapters/index.ts';
import { hero, scene } from '../ui/art.ts';
import { esc, starsHtml } from '../ui/dom.ts';
import { progress, isDone, totalStars } from '../ui/state.ts';
import { STRATEGIES } from '../engine/strategies.ts';

export function hubView(el: HTMLElement) {
  const next = CHAPTERS.findIndex((c, i) => isOpen(i) && !isDone(c.id));
  const labOpen = isDone('long');
  el.innerHTML = `<section class="hero">${hero()}<div class="copy"><h1>The Long Game</h1>
      <p>Why would a selfish player ever cooperate? Seven chapters, seven settings, one question that took game theorists decades to answer. You will play it, predict it, program it and break it.</p>
      <div class="row"><a class="btn primary" href="#ch-${CHAPTERS[Math.max(0, next)].id}">${next === 0 && !isDone('exchange') ? 'Begin the journey' : next >= 0 ? 'Continue: ' + esc(CHAPTERS[next].title) : 'Replay a chapter'}</a><a class="btn" href="#codex">Open the Codex</a></div></div></section>
    <section class="band"><div class="wrap"><div class="row" style="justify-content:space-between;align-items:end;margin-bottom:18px"><div><p class="kicker">The journey</p><h2>From one midnight swap to the long game</h2></div>
      <p class="muted" style="margin:0">${totalStars()} of ${CHAPTERS.length * 3} stars · ${progress.codex.length} of ${STRATEGIES.length} strategies met</p></div>
      <div class="path">${CHAPTERS.map((c, i) => {
        const open = isOpen(i);
        const inner = `${scene(c.art, c.artLabel)}<div><span class="n">Chapter ${c.n} · ${esc(c.concept)}</span><h3>${esc(c.title)}</h3><p class="small muted" style="margin:0">${esc(c.setting)}</p></div>${open ? starsHtml(progress.chapters[c.id]?.stars ?? 0) : '<span class="pill">Locked</span>'}`;
        return open ? `<a class="stop" href="#ch-${c.id}">${inner}</a>` : `<div class="stop locked" aria-disabled="true">${inner}</div>`;
      }).join('')}</div></div></section>
    <section class="band" style="padding-top:0"><div class="wrap grid3">
      <a class="panel" href="#codex" style="text-decoration:none;color:inherit"><p class="kicker">Codex</p><h3>Every strategy, opened up</h3><p class="small muted">How each one thinks, how it plays against you, and the real code that runs it.</p></a>
      <a class="panel" href="${labOpen ? '#lab' : '#journey'}" style="text-decoration:none;color:inherit;${labOpen ? '' : 'opacity:.55'}"><p class="kicker">Lab ${labOpen ? '' : '· unlocks after chapter 7'}</p><h3>Run your own experiments</h3><p class="small muted">Tournaments, evolution with noise and mutation, and a machine that learns to cooperate.</p></a>
      <a class="panel" href="#library" style="text-decoration:none;color:inherit"><p class="kicker">Library</p><h3>Keep studying</h3><p class="small muted">The key concepts, and the papers, books and courses behind every chapter.</p></a>
    </div></section>`;
}
