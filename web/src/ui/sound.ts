// Tiny square-wave bleeps, like an old home computer. Off by default until the player turns it on.
const KEY = 'long-game-sound';
let on = false;
try {
  on = localStorage.getItem(KEY) === '1';
} catch {
  /* no storage */
}
let ctx: AudioContext | null = null;

export const soundOn = () => on;
export function toggleSound() {
  on = !on;
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* no storage */
  }
  if (on) play('good');
  return on;
}

const TUNES: Record<string, [number, number][]> = {
  click: [[660, 0.04]],
  good: [[523, 0.07], [784, 0.1]],
  bad: [[220, 0.12], [147, 0.22]],
  meh: [[330, 0.08], [294, 0.12]],
  win: [[523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.18]],
  off: [[880, 0.05], [110, 0.3]],
};

export function play(name: keyof typeof TUNES) {
  if (!on) return;
  try {
    ctx ??= new AudioContext();
    let t = ctx.currentTime;
    for (const [f, d] of TUNES[name]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + d);
      t += d;
    }
  } catch {
    /* audio not available */
  }
}

/** Sound and screen feedback for one round of the dilemma, from your side. */
export function feel(el: HTMLElement | null, you: 'C' | 'D', them: 'C' | 'D') {
  const tune = you === 'C' && them === 'C' ? 'good' : you === 'C' ? 'bad' : them === 'C' ? 'meh' : 'bad';
  play(tune);
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cls = you === 'C' && them === 'D' ? 'shake' : you === 'C' && them === 'C' ? 'flash-good' : '';
  if (!cls) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}
