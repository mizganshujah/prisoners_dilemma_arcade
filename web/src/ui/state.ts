import type { Move } from '../engine/types.ts';

export interface ChapterProgress {
  done: boolean;
  stars: number;
}
export interface Progress {
  chapters: Record<string, ChapterProgress>;
  codex: string[]; // unlocked strategy ids
  matches: { m: string; t: string }[]; // your repeated-game matches ("CCD" strings), for your profile
}

const KEY = 'long-game-progress-v1';
const hot = typeof window !== 'undefined' ? (window as any).claude?.hot : undefined;

function blank(): Progress {
  return { chapters: {}, codex: [], matches: [] };
}

export function load(initial?: Partial<Progress>): Progress {
  let saved: Partial<Progress> | undefined = initial;
  if (!saved || !saved.chapters) {
    try {
      saved = JSON.parse(localStorage.getItem(KEY) || 'null') ?? undefined;
    } catch {
      saved = undefined;
    }
  }
  return { ...blank(), ...(saved ?? {}) } as Progress;
}

export const progress: Progress = blank();
const listeners: Array<() => void> = [];

export function init(initial?: Partial<Progress>) {
  Object.assign(progress, load(initial));
  hot?.snapshot?.(() => JSON.parse(JSON.stringify(progress)));
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    /* storage may be unavailable; progress still lives for this visit */
  }
  listeners.forEach((f) => f());
}
export const onSave = (f: () => void) => listeners.push(f);

export function completeChapter(id: string, stars: number) {
  const prev = progress.chapters[id];
  progress.chapters[id] = { done: true, stars: Math.max(stars, prev?.stars ?? 0) };
  save();
}

export function unlock(...ids: string[]) {
  const fresh = ids.filter((id) => !progress.codex.includes(id));
  progress.codex.push(...fresh);
  if (fresh.length) save();
  return fresh;
}

export function recordMoves(mine: Move[], theirs: Move[]) {
  if (!mine.length) return;
  progress.matches.push({ m: mine.join(''), t: theirs.join('') });
  progress.matches = progress.matches.slice(-80); // keep the most recent matches
  save();
}

export const totalStars = () => Object.values(progress.chapters).reduce((s, c) => s + c.stars, 0);
export const isDone = (id: string) => !!progress.chapters[id]?.done;
