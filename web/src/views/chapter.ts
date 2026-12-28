import { CHAPTERS, isOpen } from '../chapters/index.ts';
import { scene } from '../ui/art.ts';
import { esc, starsHtml, toast } from '../ui/dom.ts';
import { completeChapter, unlock, progress } from '../ui/state.ts';
import { byId } from '../engine/strategies.ts';
import { openCodex } from './codex.ts';
import { play } from '../ui/sound.ts';

export function chapterView(el: HTMLElement, id: string): (() => void) | void {
  const i = CHAPTERS.findIndex((c) => c.id === id);
  const c = CHAPTERS[i];
  if (!c) {
    location.hash = '#journey';
    return;
  }
  if (!isOpen(i)) {
    el.innerHTML = `<section class="band"><div class="wrap panel"><p class="kicker">Chapter ${c.n}</p><h1>${esc(c.title)}</h1><p>Finish <b>${esc(CHAPTERS[i - 1].title)}</b> to unlock this chapter.</p><a class="btn primary" href="#ch-${CHAPTERS[i - 1].id}">Go to chapter ${c.n - 1}</a></div></section>`;
    return;
  }
  el.innerHTML = `<section class="band"><div class="wrap chap-head"><div><p class="kicker">Chapter ${c.n} of ${CHAPTERS.length} · ${esc(c.concept)}</p><h1>${esc(c.title)}</h1><p class="muted">${esc(c.setting)}</p>${c.intro}</div><div class="art">${scene(c.art, c.artLabel)}</div></div></section>
    <section class="band" style="padding-top:0"><div class="wrap" id="stage"></div></section>`;
  const stage = el.querySelector<HTMLElement>('#stage')!;
  // links to Codex cards inside a chapter open the entry directly
  stage.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-open]');
    if (a && progress.codex.includes(a.dataset.open!)) {
      e.preventDefault();
      openCodex(a.dataset.open!);
    }
  });
  const onKey = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('input,select,textarea')) return;
    const k = e.key.toUpperCase();
    if (k !== 'C' && k !== 'D') return;
    const btn = stage.querySelector<HTMLButtonElement>(`button.${k === 'C' ? 'coop' : 'def'}[data-arg="${k}"]:not(:disabled)`);
    if (btn) {
      e.preventDefault();
      btn.click();
    }
  };
  addEventListener('keydown', onKey);
  let cleanup: void | (() => void);
  cleanup = c.mount(stage, {
    go: (h) => (location.hash = h),
    finish: (stars, ids = []) => {
      if (typeof cleanup === 'function') cleanup();
      completeChapter(c.id, stars);
      const fresh = unlock(...ids);
      const next = CHAPTERS[i + 1];
      stage.innerHTML = `<div class="panel" style="text-align:center;padding:40px 20px"><p class="kicker">Chapter ${c.n} complete</p><h2>${esc(c.title)}</h2>${starsHtml(progress.chapters[c.id].stars)}
        ${fresh.length ? `<p>New in the Codex: ${fresh.map((f) => `<b style="color:${byId(f).color}">${esc(byId(f).name)}</b>`).join(', ')}</p>` : ''}
        ${stars < 3 ? '<p class="small muted">Replay the chapter any time to earn more stars.</p>' : ''}
        <div class="row" style="justify-content:center">${next ? `<a class="btn primary" href="#ch-${next.id}">Chapter ${next.n}: ${esc(next.title)}</a>` : `<a class="btn primary" href="#lab">Enter the Lab</a>`}<a class="btn" href="#journey">Journey map</a>${fresh.length ? '<a class="btn" href="#codex">Open the Codex</a>' : ''}</div></div>`;
      toast(`Chapter ${c.n} complete`);
      play('win');
      stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
  });
  return () => {
    removeEventListener('keydown', onKey);
    if (typeof cleanup === 'function') cleanup();
  };
}
