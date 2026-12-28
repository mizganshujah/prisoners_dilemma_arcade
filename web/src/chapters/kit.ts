// Small building blocks shared by the chapters.
import { esc } from '../ui/dom.ts';
import { byId } from '../engine/strategies.ts';
import { CODEX } from '../content/codex.ts';

export const stepsBar = (names: string[], current: number) =>
  `<div class="steps">${names.map((n, i) => `<span class="${i === current ? 'now' : i < current ? 'done' : ''}">${esc(n)}</span>`).join('')}</div>`;

/** Mini cards for strategies a chapter introduced, linking to the Codex. */
export const strategyMinis = (ids: string[]) =>
  `<div class="cards">${ids
    .map((id) => {
      const s = byId(id);
      return `<a class="card btn" href="#codex" data-open="${id}" style="text-decoration:none"><span class="sw" style="background:${s.color}"></span><h3>${esc(s.name)}</h3><span class="muted small">${esc(CODEX[id].tagline)}</span></a>`;
    })
    .join('')}</div>`;

export const deeper = (items: { title: string; text: string }[]) =>
  `<div class="panel deep"><h3>Go deeper</h3>${items.map((i) => `<p><b>${esc(i.title)}.</b> ${esc(i.text)}</p>`).join('')}<p class="small muted">Full references are in the <a href="#library">Library</a>.</p></div>`;

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
