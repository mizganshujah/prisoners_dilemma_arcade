import { CHAPTERS, isOpen } from '../chapters/index.ts';
import { scene } from '../ui/art.ts';
import { platformScene, hand } from '../ui/platform.ts';
import { esc, starsHtml } from '../ui/dom.ts';
import { progress, isDone, totalStars } from '../ui/state.ts';
import { STRATEGIES } from '../engine/strategies.ts';
import { labOpen } from './lab.ts';
import { staticLayer, type StaticLayer } from '../ui/static.ts';

let tunedIn = false;
let currentTv: StaticLayer | null = null;

/** Run the "tuning in" effect on the home picture (used when the opening game hands over). */
export function retune() {
  if (!currentTv || !currentTv.el.isConnected) return;
  currentTv.level(1);
  window.setTimeout(() => currentTv?.level(0, 1400), 160);
}

export function hubView(el: HTMLElement) {
  const next = CHAPTERS.findIndex((c, i) => isOpen(i) && !isDone(c.id));
  const finished = CHAPTERS.filter((c) => isDone(c.id)).length;
  const lab = labOpen();
  const target = CHAPTERS[Math.max(0, next)];
  const now = new Date();
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const msg =
    finished === 0
      ? 'You lost the first game. Everyone does.<br>The nice ones win in the end. Want to know how?'
      : next >= 0
        ? `Good. ${finished} of ${CHAPTERS.length} stops behind you.<br>Next stop: ${esc(target.title)}.`
        : 'End of the line. You know how cooperation wins now.<br>The Lab is open.';
  el.innerHTML = `<section class="platform">${platformScene()}
      <div class="lead"><p class="kicker">Line 1 · Last train · ${finished}/${CHAPTERS.length} stops</p><h1>Everyone loses the first game.</h1>
        <p>The question is what happens next. Every logical move says betray, yet bats, soldiers, traders and computer programs all learned to cooperate. Ride seven stops to find out how, then open up the code that does it.</p>
        <div class="row"><a class="btn primary" href="#ch-${target.id}">${finished === 0 ? 'Board the train' : next >= 0 ? 'Next stop: ' + esc(target.title) : 'Ride again'}</a><a class="btn" href="#codex">Read the code</a></div>
        <div class="spacer"></div><div class="meter" role="progressbar" aria-label="Journey progress" aria-valuemin="0" aria-valuemax="${CHAPTERS.length}" aria-valuenow="${finished}"><i style="width:${(finished / CHAPTERS.length) * 100}%"></i></div>
        <p class="small" style="margin-top:6px;color:#9c9e8a">★ ${totalStars()} of ${CHAPTERS.length * 3}</p></div>
      <div class="hand">${hand}<div class="phone"><div class="speaker"></div>
        <div class="lcd" aria-live="polite"><div class="bar"><span>▂▄▆ </span><span>${clock}</span><span>▮▮▯</span></div>
          <div class="msg"><b>From: Unknown</b>${msg}</div>
          <div class="soft"><a href="#codex">Code</a><a href="#ch-${target.id}">Reply</a></div></div>
        <div class="keys"><div class="nav-pad"><a href="#library">Library</a><i></i><a href="${lab ? '#lab' : '#journey'}">${lab ? 'Lab' : 'Lab ✕'}</a></div>${['1', '2 abc', '3 def', '4 ghi', '5 jkl', '6 mno', '7 pqrs', '8 tuv', '9 wxyz', '*', '0', '#'].map((k) => `<span>${k}</span>`).join('')}</div>
      </div></div>
    </section>
    <section class="band"><div class="wrap"><div class="row" style="justify-content:space-between;align-items:end;margin-bottom:18px"><div><p class="kicker">The line</p><h2>Seven stops to the long game</h2></div>
      <p class="muted" style="margin:0">${totalStars()} of ${CHAPTERS.length * 3} stars · ${progress.codex.length} of ${STRATEGIES.length} strategies met</p></div>
      <div class="path">${CHAPTERS.map((c, i) => {
        const open = isOpen(i);
        const inner = `${scene(c.art, c.artLabel)}<div><span class="n">Stop ${c.n} · ${esc(c.concept)}</span><h3>${esc(c.title)}</h3><p class="small muted" style="margin:0">${esc(c.setting)}</p></div>${open ? starsHtml(progress.chapters[c.id]?.stars ?? 0) : '<span class="pill">Locked</span>'}`;
        return open ? `<a class="stop" href="#ch-${c.id}">${inner}</a>` : `<div class="stop locked" aria-disabled="true">${inner}</div>`;
      }).join('')}</div></div></section>
    <section class="band" style="padding-top:0"><div class="wrap grid3">
      <a class="panel" href="#codex" style="text-decoration:none;color:inherit"><p class="kicker">Codex</p><h3>Every strategy, opened up</h3><p class="small muted">How each one thinks, how it plays against you, and the real code that runs it.</p></a>
      <a class="panel ${lab ? '' : 'dim'}" href="${lab ? '#lab' : '#journey'}" style="text-decoration:none;color:inherit"><p class="kicker">Lab ${lab ? '' : '· opens after stop 3'}</p><h3>Run your own experiments</h3><p class="small muted">Tournaments, evolution with noise and mutation, and a machine that learns to cooperate.</p></a>
      <a class="panel" href="#library" style="text-decoration:none;color:inherit"><p class="kicker">Library</p><h3>Keep studying</h3><p class="small muted">The key concepts, and the papers, books and courses behind every chapter.</p></a>
    </div></section>`;
  // the picture tunes in out of static, then glitches now and then; the phone screen breaks up too
  const platform = el.querySelector<HTMLElement>('.platform')!;
  const tv = staticLayer(platform, { base: tunedIn ? 0 : 1, w: 200, h: 120, className: 'scene-static' });
  if (!tunedIn) window.setTimeout(() => tv.level(0, 1400), 120);
  tunedIn = true;
  tv.every(8000, 15000, 220, 0.4);
  currentTv = tv;
  const lcd = el.querySelector<HTMLElement>('.lcd')!;
  const snow = staticLayer(lcd, { w: 64, h: 52, dark: [29, 42, 20], light: [176, 198, 150], className: 'lcd-static' });
  snow.every(3500, 7500, 420, 0.95);
}
