import type { Chapter } from './types.ts';
import { onAct } from '../ui/dom.ts';
import { stepsBar, deeper } from './kit.ts';
import { pairPayoffs, stepGrid, share, type Cell } from '../engine/spatial.ts';

const SIZE = 15;
const GENS = 40;

interface Level {
  rounds: number;
  settlers: number;
  title: string;
  hint: string;
}

const LEVELS: Level[] = [
  { rounds: 8, settlers: 2, title: 'Long winters', hint: 'Neighbours trade for 8 seasons. Where should two settlers stand so each one earns from the other?' },
  { rounds: 5, settlers: 3, title: 'Shorter seasons', hint: 'Only 5 seasons together. A settler on the edge of a group meets many raiders. Which shape keeps them protected?' },
  { rounds: 3, settlers: 4, title: 'Hard frontier', hint: 'Just 3 seasons. Each settler needs as many settler neighbours as possible. Count them.' },
  { rounds: 2, settlers: 6, title: 'Bonus: the edge of the map', hint: 'Two seasons is barely a relationship. Can six settlers still hold out? Lines are fragile; think compact.' },
];

export const frontier: Chapter = {
  id: 'frontier',
  n: 5,
  title: 'The Frontier',
  setting: 'A map of homesteads. Everyone trades only with their eight neighbours.',
  concept: 'Network reciprocity: cooperators survive in clusters',
  art: 'frontier',
  artLabel: 'A grid of territories with a green cluster of settlers among red raiders',
  intro: `<p>So far everyone met everyone. In real life you mostly deal with neighbours. Here, every homestead is either a <b class="bad">raider</b> (Always Defect) or a <b class="good">settler</b> (Tit for Tat). Each season, every homestead trades with its eight neighbours, then copies whichever neighbour, itself included, earned the most.</p><p>You command a handful of settlers dropped into raider country. <b>Place them so that settlers cover most of the map after ${GENS} generations.</b> Clear the first three maps to pass; the fourth is for the brave.</p>`,
  mount(el, ctx) {
    let li = 0;
    let placed = new Set<number>();
    let grid: Cell[] | null = null;
    let gen = 0;
    let timer = 0;
    let attempts = 0;
    const cleared: boolean[] = LEVELS.map(() => false);

    const board = () => {
      const cells = grid ?? Array.from({ length: SIZE * SIZE }, (_, i) => (placed.has(i) ? 1 : 0));
      return `<div class="board" style="grid-template-columns:repeat(${SIZE},1fr)" role="grid" aria-label="Map">${cells
        .map((c, i) => `<button class="${c ? 's' : ''}" data-act="cell" data-arg="${i}" aria-label="${c ? 'Settler' : 'Raider'} ${i % SIZE + 1},${Math.floor(i / SIZE) + 1}" ${grid ? 'disabled' : ''}></button>`)
        .join('')}</div>`;
    };

    const render = () => {
      const L = LEVELS[li];
      const pay = pairPayoffs(L.rounds);
      const s = grid ? share(grid) : 0;
      const done = grid && gen >= GENS;
      const won = done && s > 0.5;
      el.innerHTML = `${stepsBar(LEVELS.map((x, i) => (cleared[i] ? '✓ ' : '') + x.title), li)}
        <div class="grid2"><div class="panel">${board()}
          <p class="small muted">Generation ${gen} of ${GENS} · settlers ${Math.round(s * 100)}%</p>
          <div class="row">${grid ? `<button data-act="reset">${done ? 'Place again' : 'Stop'}</button>` : `<button class="primary" data-act="run" ${placed.size === L.settlers ? '' : 'disabled'}>Run ${GENS} generations</button><button data-act="clear">Clear</button>`}</div></div>
        <div class="panel"><h3>${L.title}</h3><p>${L.hint}</p>
          <p class="small">Settlers placed: <b>${placed.size} / ${L.settlers}</b>. Tap a square to place or remove one.</p>
          <h4 class="muted">Points from one ${L.rounds}-season relationship</h4>
          <div class="matrix" style="max-width:340px"><div class="h"></div><div class="h">vs settler</div><div class="h">vs raider</div>
            <div class="h good">Settler</div><div class="cell">${pay[1][1]}</div><div class="cell">${pay[1][0]}</div>
            <div class="h bad">Raider</div><div class="cell">${pay[0][1]}</div><div class="cell">${pay[0][0]}</div></div>
          <p class="small muted">A raider next to a settler always beats that settler one-on-one. Settlers can only win by having settlers around them.</p>
          ${done ? `<p class="feedback ${won ? 'good' : 'bad'}">${won ? 'The settlement spread across the frontier.' : 'The raiders overran the settlers.'}</p>` : ''}
          ${won ? (li < LEVELS.length - 1 ? `<button class="primary" data-act="next">Next map</button>` : '') : ''}
          ${cleared[2] ? `<div class="spacer"></div><button class="primary" data-act="finish">Complete chapter</button>` : ''}
        </div></div>
        ${cleared[2] ? `<div class="spacer"></div><div class="grid2"><div class="panel"><h2>Friends protect friends</h2><div class="concept">In a well-mixed crowd, a lone cooperator is eaten alive. But when interactions are local, a <b>cluster</b> of cooperators earns enough from its own members to outscore the raiders on its border, and then it grows. Nowak and May called this network reciprocity.</div><p>Notice how the shorter the relationships, the bigger and more compact your cluster had to be. The shadow of the future and the shape of the network trade off against each other.</p></div>${deeper([
          { title: 'Nowak & May (1992)', text: 'Their paper "Evolutionary games and spatial chaos" produced kaleidoscopic patterns of cooperators and defectors that never settle down.' },
          { title: 'Real networks', text: 'Cities, social media and supply chains are networks too. Search "cooperation on graphs" (Ohtsuki et al., 2006): cooperation wins when the benefit-to-cost ratio is larger than the average number of neighbours.' },
        ])}</div>` : ''}`;
    };

    const stop = () => {
      clearInterval(timer);
      timer = 0;
    };

    onAct(el, {
      cell: (i) => {
        const k = +i;
        if (placed.has(k)) placed.delete(k);
        else if (placed.size < LEVELS[li].settlers) placed.add(k);
        render();
      },
      clear: () => {
        placed = new Set();
        render();
      },
      run: () => {
        attempts++;
        const pay = pairPayoffs(LEVELS[li].rounds);
        grid = Array.from({ length: SIZE * SIZE }, (_, i) => (placed.has(i) ? 1 : 0)) as Cell[];
        gen = 0;
        const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const step = () => {
          grid = stepGrid(grid!, SIZE, pay);
          gen++;
          if (gen >= GENS || share(grid) === 0 || share(grid) === 1) {
            if (share(grid) === 0 || share(grid) === 1) gen = GENS;
            stop();
            if (share(grid) > 0.5) cleared[li] = true;
          }
        };
        if (reduce) {
          while (timer === 0 && gen < GENS) {
            step();
            if (gen >= GENS) break;
          }
          render();
          return;
        }
        timer = window.setInterval(() => {
          step();
          render();
        }, 110);
        render();
      },
      reset: () => {
        stop();
        grid = null;
        gen = 0;
        render();
      },
      next: () => {
        stop();
        li++;
        placed = new Set();
        grid = null;
        gen = 0;
        render();
      },
      finish: () => {
        const stars = 1 + (cleared[3] ? 1 : 0) + (attempts <= 6 ? 1 : 0);
        ctx.finish(stars);
      },
    });
    render();
    return stop;
  },
};
