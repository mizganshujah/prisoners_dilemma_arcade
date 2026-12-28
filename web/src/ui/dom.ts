export const esc = (v: unknown): string =>
  String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const pct = (x: number, digits = 0) => (x * 100).toFixed(digits) + '%';

/** Delegated click handling: <button data-act="name" data-arg="...">. */
export function onAct(root: HTMLElement, handlers: Record<string, (arg: string, el: HTMLElement) => void>) {
  root.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el || !root.contains(el)) return;
    const fn = handlers[el.dataset.act!];
    if (fn) {
      e.preventDefault();
      fn(el.dataset.arg ?? '', el);
    }
  });
}

export const tape = (moves: string[], cls = '') =>
  `<div class="tape ${cls}">${moves.map((m) => `<span class="mv ${m}">${m}</span>`).join('')}</div>`;

export const starsHtml = (n: number) => `<span class="stars" aria-label="${n} of 3 stars">${[1, 2, 3].map((i) => (i <= n ? '<b>★</b>' : '★')).join('')}</span>`;

let toastTimer = 0;
export function toast(text: string) {
  let el = document.querySelector<HTMLElement>('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (el!.hidden = true), 3200);
}

/** Wait for the next frame so long simulations don't freeze the first paint. */
export const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));
