import './style.css';
import { init, onSave, totalStars, isDone } from './ui/state.ts';
import { hubView } from './views/hub.ts';
import { codexView } from './views/codex.ts';
import { libraryView } from './views/library.ts';
import { labView } from './views/lab.ts';
import { chapterView } from './views/chapter.ts';

const hot = (window as any).claude?.hot;

const app = document.getElementById('app')!;
let teardown: void | (() => void);

function topbar(route: string) {
  const link = (h: string, label: string, locked = false) => `<a href="#${h}" class="${locked ? 'locked' : ''}" ${route === h || (h === 'journey' && route.startsWith('ch-')) ? 'aria-current="page"' : ''}>${label}</a>`;
  return `<header class="top"><a class="logo" href="#journey">LONG GAME</a><nav class="nav" aria-label="Main">${link('journey', 'Journey')}${link('codex', 'Codex')}${link('lab', 'Lab', !isDone('long'))}${link('library', 'Library')}</nav><span class="stars-total" title="Stars earned">★ ${totalStars()}</span></header>`;
}

function route() {
  if (typeof teardown === 'function') teardown();
  teardown = undefined;
  document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach((d) => d.close());
  const r = location.hash.slice(1) || 'journey';
  app.innerHTML = `${topbar(r)}<main id="view"></main><footer class="band foot"><div class="wrap">The Long Game · an interactive guide to the evolution of cooperation. Built on the work of Axelrod, Nowak, Sigmund and many others; see the <a href="#library">Library</a>.</div></footer>`;
  const view = document.getElementById('view')!;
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
function start(data?: any) {
  init(data && data.chapters ? data : undefined);
  window.addEventListener('hashchange', route);
  route();
}
if (hot?.ready) hot.ready(start);
else start(hot?.data);
