import './style.css';
import { init, onSave, totalStars, isDone } from './ui/state.ts';
import { hubView, retune } from './views/hub.ts';
import { codexView } from './views/codex.ts';
import { libraryView } from './views/library.ts';
import { labView, labOpen } from './views/lab.ts';
import { chapterView } from './views/chapter.ts';
import { runIntro, shouldShowIntro } from './ui/intro.ts';
import { soundOn, toggleSound, play } from './ui/sound.ts';

const hot = (window as any).claude?.hot;

const app = document.getElementById('app')!;
let teardown: void | (() => void);

function topbar(route: string) {
  const link = (h: string, label: string, locked = false) => `<a href="#${h}" class="${locked ? 'locked' : ''}" ${route === h || (h === 'journey' && route.startsWith('ch-')) ? 'aria-current="page"' : ''}>${label}</a>`;
  return `<header class="top"><a class="logo" href="#journey">LONG GAME</a><nav class="nav" aria-label="Main">${link('journey', 'Journey')}${link('codex', 'Codex')}${link('lab', 'Lab', !labOpen())}${link('library', 'Library')}</nav><span class="stars-total" title="Stars earned">★ ${totalStars()}</span><button class="iconbtn" data-sound aria-pressed="${soundOn()}">Sound ${soundOn() ? 'on' : 'off'}</button></header>`;
}

function route() {
  if (typeof teardown === 'function') teardown();
  teardown = undefined;
  document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach((d) => d.close());
  const r = location.hash.slice(1) || 'journey';
  app.innerHTML = `${topbar(r)}<main id="view"></main><footer class="band foot"><div class="wrap">The Long Game · an interactive guide to the evolution of cooperation. Built on the work of Axelrod, Nowak, Sigmund and many others; see the <a href="#library">Library</a>. <button class="iconbtn" data-replay style="margin-left:8px">Replay the opening</button></div></footer>`;
  const view = document.getElementById('view')!;
  app.querySelector('[data-sound]')!.addEventListener('click', (e) => {
    const on = toggleSound();
    const b = e.currentTarget as HTMLButtonElement;
    b.textContent = `Sound ${on ? 'on' : 'off'}`;
    b.setAttribute('aria-pressed', String(on));
  });
  app.querySelector('[data-replay]')!.addEventListener('click', () => runIntro(bootFx));
  if (r.startsWith('ch-')) teardown = chapterView(view, r.slice(3));
  else if (r === 'codex') codexView(view);
  else if (r === 'lab') labView(view);
  else if (r === 'library') libraryView(view);
  else hubView(view);
  window.scrollTo(0, 0);
}

onSave(() => {
  const s = document.querySelector('.stars-total');
  if (s) s.textContent = `★ ${totalStars()}`;
});
function bootFx() {
  retune();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  app.classList.remove('site-on');
  void app.offsetWidth;
  app.classList.add('site-on');
}

function start(data?: any) {
  init(data && data.chapters ? data : undefined);
  window.addEventListener('hashchange', route);
  route();
  const home = !location.hash || location.hash === '#journey';
  if (home && shouldShowIntro()) runIntro(bootFx);
}
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('button:not(.coop):not(.def),.btn')) play('click');
});
if (hot?.ready) hot.ready(start);
else start(hot?.data);
