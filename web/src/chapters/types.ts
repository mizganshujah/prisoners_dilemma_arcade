export interface ChapterCtx {
  /** Mark the chapter complete with 1-3 stars; unlock Codex entries. */
  finish(stars: number, unlockIds?: string[]): void;
  go(hash: string): void;
}

export interface Chapter {
  id: string;
  n: number;
  title: string;
  setting: string; // one line: where you are
  concept: string; // the game-theory idea it teaches
  art: string;
  artLabel: string;
  intro: string; // HTML paragraph(s) under the title
  mount(el: HTMLElement, ctx: ChapterCtx): void | (() => void);
}
