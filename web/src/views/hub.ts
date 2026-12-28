import { CHAPTERS, isOpen } from '../chapters/index.ts';
import { scene } from '../ui/art.ts';
import { esc, starsHtml } from '../ui/dom.ts';
import { progress, isDone, totalStars } from '../ui/state.ts';
import { STRATEGIES } from '../engine/strategies.ts';

export function hubView(el: HTMLElement) {
  const next = CHAPTERS.findIndex((c, i) => isOpen(i) && !isDone(c.id));
  const labOpen = isDone('long');
  const finished = CHAPTERS.filter((c) => isDone(c.id)).length;
  const cta = next === 0 && !isDone('exchange') ? 'Press start' : next >= 0 ? 'Continue: ' + esc(CHAPTERS[next].title) : 'Replay a chapter';
  el.innerHTML = `<section class="desk"><div class="wrap">
      <div class="pitch"><p class="kicker">A game about game theory</p><h1>Nice guys finish first. Eventually.</h1>
        <p>Everyone loses the first round of the oldest game there is: every logical move says betray. Yet bats, soldiers, traders and computer programs all learned to cooperate. Seven chapters to find out how, and to prove it with your own hands.</p>
        <div class="row"><a class="btn primary" href="#ch-${CHAPTERS[Math.max(0, next)].id}">${cta}</a><a class="btn" href="#codex">Open the Codex</a></div>
        <div class="spacer"></div><p class="small muted" style="margin-bottom:6px">Journey ${finished} / ${CHAPTERS.length} · ★ ${totalStars()} of ${CHAPTERS.length * 3}</p><div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${CHAPTERS.length}" aria-valuenow="${finished}"><i style="width:${(finished / CHAPTERS.length) * 100}%"></i></div></div>
      <div class="machine"><div class="crt"><div class="glass"><div><div class="big">NICE GUYS<br>FINISH FIRST<span class="cursor"></span></div><div class="sub">&gt; ${finished === CHAPTERS.length ? 'JOURNEY COMPLETE. THE LAB IS OPEN.' : next >= 0 ? 'NEXT: ' + esc(CHAPTERS[next].title.toUpperCase()) : ''}</div></div></div><span class="led"></span></div><div class="keyboard"></div></div>
    </div></section>
    <section class="band"><div class="wrap"><div class="row" style="justify-content:space-between;align-items:end;margin-bottom:18px"><div><p class="kicker">The journey</p><h2>From one midnight swap to the long game</h2></div>
      <p class="muted" style="margin:0">${totalStars()} of ${CHAPTERS.length * 3} stars · ${progress.codex.length} of ${STRATEGIES.length} strategies met</p></div>
      <div class="path">${CHAPTERS.map((c, i) => {
        const open = isOpen(i);
        const inner = `${scene(c.art, c.artLabel)}<div><span class="n">Chapter ${c.n} · ${esc(c.concept)}</span><h3>${esc(c.title)}</h3><p class="small muted" style="margin:0">${esc(c.setting)}</p></div>${open ? starsHtml(progress.chapters[c.id]?.stars ?? 0) : '<span class="pill">Locked</span>'}`;
        return open ? `<a class="stop" href="#ch-${c.id}">${inner}</a>` : `<div class="stop locked" aria-disabled="true">${inner}</div>`;
      }).join('')}</div></div></section>
    <section class="band" style="padding-top:0"><div class="wrap grid3">
      <a class="panel" href="#codex" style="text-decoration:none;color:inherit"><p class="kicker">Codex</p><h3>Every strategy, opened up</h3><p class="small muted">How each one thinks, how it plays against you, and the real code that runs it.</p></a>
      <a class="panel ${labOpen ? '' : 'dim'}" href="${labOpen ? '#lab' : '#journey'}" style="text-decoration:none;color:inherit"><p class="kicker">Lab ${labOpen ? '' : '· unlocks after chapter 7'}</p><h3>Run your own experiments</h3><p class="small muted">Tournaments, evolution with noise and mutation, and a machine that learns to cooperate.</p></a>
      <a class="panel" href="#library" style="text-decoration:none;color:inherit"><p class="kicker">Library</p><h3>Keep studying</h3><p class="small muted">The key concepts, and the papers, books and courses behind every chapter.</p></a>
    </div></section>`;
}
