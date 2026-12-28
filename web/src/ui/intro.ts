// The opening: one move against a stranger, a game you are destined to lose.
// Then the tube switches off and the site switches on.
import { play } from './sound.ts';
import { staticLayer } from './static.ts';

const SEEN = 'long-game-intro';

const figure = (color: string) =>
  `<svg viewBox="0 0 16 24" aria-hidden="true" shape-rendering="crispEdges"><rect x="5" y="0" width="6" height="6" fill="${color}"/><rect x="3" y="7" width="10" height="9" fill="${color}"/><rect x="4" y="17" width="3" height="7" fill="${color}"/><rect x="9" y="17" width="3" height="7" fill="${color}"/></svg>`;

export function shouldShowIntro(): boolean {
  try {
    return sessionStorage.getItem(SEEN) !== '1';
  } catch {
    return true;
  }
}

export function runIntro(onDone: () => void) {
  try {
    sessionStorage.setItem(SEEN, '1');
  } catch {
    /* no storage */
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = document.createElement('div');
  el.className = 'intro';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Opening game');
  el.innerHTML = `<div class="tube"><div><div class="line1">A STRANGER OFFERS YOU A DEAL.</div>
    <div class="who">${figure('#7dffa4')}${figure('#7dffa4')}</div>
    <div class="line2">Share, and you both win. Steal, and you win more.</div>
    <div class="opts"><button data-m="C">SHARE <kbd>C</kbd></button><button data-m="D">STEAL <kbd>D</kbd></button></div></div>
    <button class="skip">skip ›</button></div>`;
  document.body.append(el);
  // the set warms up out of pure static, then settles into a faint hiss with glitches
  const tube = el.querySelector<HTMLElement>('.tube')!;
  const fuzz = staticLayer(tube, { base: 1, className: 'tv' });
  tube.classList.add('tuning');
  window.setTimeout(() => {
    fuzz.level(0.14, 900);
    tube.classList.remove('tuning');
  }, reduce ? 0 : 250);
  fuzz.every(2200, 4200, 160, 0.55);
  const l1 = el.querySelector<HTMLElement>('.line1')!;
  const l2 = el.querySelector<HTMLElement>('.line2')!;
  const opts = el.querySelector<HTMLElement>('.opts')!;
  const figs = el.querySelectorAll('.who svg');
  let finished = false;
  const timers: number[] = [];
  const later = (ms: number, f: () => void) => timers.push(window.setTimeout(f, reduce ? Math.min(ms, 400) : ms));

  const finish = () => {
    if (finished) return;
    finished = true;
    timers.forEach(clearTimeout);
    removeEventListener('keydown', onKey);
    play('off');
    fuzz.level(1, 220);
    later(240, () => el.classList.add('off'));
    later(760, () => {
      el.classList.add('gone');
      onDone();
      later(500, () => el.remove());
    });
  };

  const choose = (m: 'C' | 'D') => {
    if (opts.hidden) return;
    opts.hidden = true;
    fuzz.burst(260, 0.85);
    // the stranger always steals: that is the point
    figs[1].outerHTML = figure('#ff5b57');
    if (m === 'C') {
      play('bad');
      l1.textContent = 'YOU SHARED. THEY STOLE.';
      l2.textContent = 'You 0 · Stranger 5';
    } else {
      play('meh');
      l1.textContent = 'YOU BOTH STOLE.';
      l2.textContent = 'You 1 · Stranger 1. Nobody wins.';
    }
    later(1500, () => {
      l1.textContent = 'EVERYBODY LOSES THE FIRST GAME.';
      l2.textContent = 'So how did cooperation ever win?';
    });
    later(3300, finish);
  };

  const onKey = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (k === 'c' || k === 's') choose('C');
    else if (k === 'd') choose('D');
    else if (k === 'escape') finish();
  };
  addEventListener('keydown', onKey);
  el.querySelectorAll<HTMLButtonElement>('[data-m]').forEach((b) => b.addEventListener('click', () => choose(b.dataset.m as 'C' | 'D')));
  el.querySelector('.skip')!.addEventListener('click', finish);
  el.querySelector<HTMLButtonElement>('[data-m]')!.focus();
}
