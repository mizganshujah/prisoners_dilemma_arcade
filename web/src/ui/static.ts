// Animated TV static drawn on a tiny canvas and scaled up, so it stays cheap and chunky.
// A layer only draws while it is visible, and stops by itself once its host leaves the page.
export interface StaticLayer {
  el: HTMLCanvasElement;
  level(opacity: number, ms?: number): void;
  burst(ms?: number, peak?: number): void;
  every(minMs: number, maxMs: number, ms?: number, peak?: number): void;
}

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function staticLayer(host: HTMLElement, opts: { w?: number; h?: number; dark?: [number, number, number]; light?: [number, number, number]; base?: number; className?: string } = {}): StaticLayer {
  const w = opts.w ?? 160, h = opts.h ?? 120;
  const dark = opts.dark ?? [0, 0, 0], light = opts.light ?? [235, 240, 230];
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  el.className = 'static ' + (opts.className ?? '');
  el.setAttribute('aria-hidden', 'true');
  host.append(el);
  const ctx = el.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  let base = opts.base ?? 0;
  let current = base;
  el.style.opacity = String(current);
  let last = 0;
  let raf = 0;
  const timers: number[] = [];

  const draw = () => {
    const d = img.data;
    for (let y = 0; y < h; y++) {
      // occasional bright scan bands, like a badly tuned set
      const band = Math.random() < 0.04 ? 0.35 : 0;
      for (let x = 0; x < w; x++) {
        const v = Math.min(1, Math.random() ** 1.6 + band);
        const i = (y * w + x) * 4;
        d[i] = dark[0] + (light[0] - dark[0]) * v;
        d[i + 1] = dark[1] + (light[1] - dark[1]) * v;
        d[i + 2] = dark[2] + (light[2] - dark[2]) * v;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  };

  const loop = (t: number) => {
    if (!host.isConnected) {
      timers.forEach(clearTimeout);
      return;
    }
    if (current > 0.01 && t - last > 50) {
      draw();
      last = t;
    }
    raf = requestAnimationFrame(loop);
  };
  draw();
  if (!reduce()) raf = requestAnimationFrame(loop);

  const set = (o: number, ms = 0) => {
    current = o;
    el.style.transition = ms ? `opacity ${ms}ms linear` : 'none';
    el.style.opacity = String(o);
  };

  const api: StaticLayer = {
    el,
    level(o, ms = 0) {
      base = o;
      set(o, ms);
    },
    burst(ms = 350, peak = 1) {
      if (reduce()) return;
      set(peak);
      host.classList.add('glitching');
      timers.push(
        window.setTimeout(() => {
          host.classList.remove('glitching');
          set(base, 120);
        }, ms),
      );
    },
    every(minMs, maxMs, ms = 350, peak = 1) {
      const next = () => {
        if (!host.isConnected) return;
        timers.push(
          window.setTimeout(() => {
            if (!host.isConnected) return;
            api.burst(ms, peak);
            next();
          }, minMs + Math.random() * (maxMs - minMs)),
        );
      };
      next();
    },
  };
  void raf;
  return api;
}
