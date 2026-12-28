import src from '../engine/strategies.ts?raw';
import { STRATEGIES, byId } from '../engine/strategies.ts';
import { CODEX, TRAIT_TEXT } from '../content/codex.ts';
import { esc, onAct, toast } from '../ui/dom.ts';
import { progress } from '../ui/state.ts';
import { tournament } from '../engine/match.ts';
import { makeRng } from '../engine/rng.ts';

export function region(id: string): string {
  const m = src.match(new RegExp(`// #region ${id}\\n([\\s\\S]*?)// #endregion`));
  return m ? m[1].trimEnd() : '';
}

/** Tiny TypeScript highlighter: comments, strings, numbers, keywords. */
export function highlight(code: string): string {
  const re = /(\/\/.*$)|('[^']*')|(\b\d+(?:\.\d+)?\b)|\b(const|return|if|else|export|let|interface|true|false|for|of)\b/gm;
  let out = '', last = 0;
  for (const m of code.matchAll(re)) {
    out += esc(code.slice(last, m.index));
    const cls = m[1] ? 'cm' : m[2] ? 'str' : m[3] ? 'num' : 'kw';
    out += `<span class="${cls}">${esc(m[0])}</span>`;
    last = m.index! + m[0].length;
  }
  return out + esc(code.slice(last));
}

let stats: Map<string, { rank: number; avg: number; best: string; worst: string }> | null = null;
function getStats() {
  if (stats) return stats;
  const { standings, h2h } = tournament(STRATEGIES.map((s) => ({ id: s.id, name: s.name, p: s.p })), 200, makeRng(1980));
  stats = new Map();
  STRATEGIES.forEach((s, i) => {
    const row = h2h[i];
    let b = 0, w = 0;
    row.forEach((v, j) => {
      if (v > row[b]) b = j;
      if (v < row[w]) w = j;
    });
    stats!.set(s.id, { rank: standings.findIndex((x) => x.id === s.id) + 1, avg: standings.find((x) => x.id === s.id)!.avg, best: STRATEGIES[b].name, worst: STRATEGIES[w].name });
  });
  return stats;
}

export function openCodex(id: string) {
  const s = byId(id);
  const c = CODEX[id];
  const st = getStats().get(id)!;
  const code = region(id);
  let dlg = document.querySelector<HTMLDialogElement>('dialog#codex-dlg');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'codex-dlg';
    document.body.append(dlg);
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg!.close();
    });
  }
  dlg.innerHTML = `<div class="inner"><div class="row" style="justify-content:space-between"><span class="sw" style="display:block;width:48px;height:6px;border-radius:99px;background:${s.color}"></span><button data-close aria-label="Close">Close</button></div>
    <h2 style="margin-top:12px">${esc(s.name)}</h2><p class="muted">${esc(c.tagline)}</p>
    <div class="traits">${Object.entries(s.traits).map(([k, v]) => `<span class="pill ${v ? 'on' : 'off'}">${v ? '✓' : '✗'} ${esc(TRAIT_TEXT[k])}</span>`).join('')}</div>
    <div class="spacer"></div><div class="grid2"><div><h3>How it thinks</h3><p>${esc(c.how)}</p><h3>How it plays against you</h3><p>${esc(c.vsYou)}</p><h3>Weak spot</h3><p>${esc(c.weakness)}</p><h3>Origin</h3><p class="muted">${esc(c.origin)}</p></div>
    <div><h3>Under the hood</h3><p class="small muted">The exact function this site runs. It receives both move histories and returns the probability of cooperating.</p>
      <div class="copyrow"><span class="small muted">strategies.ts</span><button data-copy>Copy</button></div><pre><code>${highlight(code)}</code></pre>
      <h3 style="margin-top:18px">In the 200-round tournament</h3><p class="small">Ranked <b>#${st.rank}</b> of ${STRATEGIES.length} (${st.avg.toFixed(2)} points per round). Its best partner: <b>${esc(st.best)}</b>. Its worst: <b>${esc(st.worst)}</b>.</p></div></div></div>`;
  dlg.querySelector('[data-close]')!.addEventListener('click', () => dlg!.close());
  dlg.querySelector('[data-copy]')!.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast('Code copied');
    } catch {
      toast('Copy is not available here');
    }
  });
  dlg.showModal();
}

export function codexView(el: HTMLElement) {
  const met = new Set(progress.codex);
  el.innerHTML = `<section class="band"><div class="wrap"><p class="kicker">The Codex</p><h1>Every strategy, opened up</h1>
    <p class="muted">You unlock a strategy by meeting it on the journey. Each entry explains how it thinks, how it treats you, and shows the real code behind it. ${met.size} of ${STRATEGIES.length} unlocked.</p>
    <div class="cards">${STRATEGIES.map((s) =>
      met.has(s.id)
        ? `<button class="card" data-act="open" data-arg="${s.id}"><span class="sw" style="background:${s.color}"></span><h3>${esc(s.name)}</h3><span class="small muted">${esc(CODEX[s.id].tagline)}</span><span class="traits">${Object.entries(s.traits).filter(([, v]) => v).map(([k]) => `<span class="pill">${k}</span>`).join('')}</span></button>`
        : `<div class="card locked"><span class="sw" style="background:#2f2650"></span><h3>Unknown strategy</h3><span class="small muted">Meet it on the journey to unlock it.</span></div>`,
    ).join('')}</div>
    <div class="spacer"></div><div class="grid2"><div class="panel"><h3>Design your own</h3><p class="small">In the Grand Tournament you build strategies from four numbers. This is the function that turns those numbers into a player:</p><pre><code>${highlight(region('custom-bot'))}</code></pre></div>
    <div class="panel deep"><h3>Reading the traits</h3>${Object.values(TRAIT_TEXT).map((t) => `<p class="small">${esc(t)}</p>`).join('')}<p class="small muted">These are Robert Axelrod's four properties of the strategies that did well in his tournaments.</p></div></div></div></section>`;
  onAct(el, { open: (id) => openCodex(id) });
}
