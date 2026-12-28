import { CONCEPTS, READING } from '../content/library.ts';
import { CHAPTERS } from '../chapters/index.ts';
import { esc } from '../ui/dom.ts';

export function libraryView(el: HTMLElement) {
  el.innerHTML = `<section class="band"><div class="wrap"><p class="kicker">The Library</p><h1>Keep studying</h1>
    <p class="muted">Game theory is a big field, and this journey only walked one road through it. Here are the ideas you met and where to learn more.</p>
    <div class="grid2"><div><h2>Concepts</h2><div class="refs">${CONCEPTS.map((c) => `<div class="ref"><span class="t">${esc(c.term)}</span><span class="small muted">Chapter ${c.chapter}: ${esc(CHAPTERS[c.chapter - 1].title)}</span><span class="small">${esc(c.text)}</span></div>`).join('')}</div></div>
    <div><h2>Read, watch, explore</h2><div class="refs">${READING.map((r) => `<div class="ref"><span class="t">${r.url ? `<a href="${r.url}" target="_blank" rel="noopener">${esc(r.title)}</a>` : esc(r.title)}</span><span class="small muted">${esc(r.who)}</span><span class="small">${esc(r.note)}</span></div>`).join('')}</div>
    <div class="spacer"></div><div class="panel deep"><h3>A study path</h3><ol class="small"><li>Read Axelrod's <i>The Evolution of Cooperation</i>.</li><li>Take the first five lectures of Ben Polak's Yale course for the formal tools.</li><li>Read the Stanford Encyclopedia entries on the dilemma and evolutionary game theory.</li><li>Install the Axelrod Python library and rerun the tournaments yourself.</li><li>Read Nowak's "Five rules" paper and pick one rule to explore.</li></ol></div></div></div></div></section>`;
}
