/**
 * A box as it renders, in the px of the layer that holds it: its center, the unit normal it hangs down (a readout's
 * rows step along it), and its size across and along that normal.
 */
export interface AlongBox {
  x: number;
  y: number;
  nx: number;
  ny: number;
  width: number;
  height: number;
}

/** The turn and translation a computed `transform` comes to, or null for none or one this cannot read. */
function placementOf(transform: string): { a: number; b: number; e: number; f: number } | null {
  const m = /^matrix(3d)?\((.*)\)$/.exec(transform.trim());
  if (!m) return null;
  const v = m[2]!.split(',').map(Number);
  const [a, b, e, f] = m[1] ? [v[0], v[1], v[12], v[13]] : [v[0], v[1], v[4], v[5]];
  return [a, b, e, f].every(Number.isFinite) ? { a: a!, b: b!, e: e!, f: f! } : null;
}

/**
 * Where `el` renders in its layer. Its `left` and `top` put its untransformed corner on its spot along the run, and its
 * transform carries it down the run's normal and turns it to the run, or half a turn from it to read upright, so the
 * normal is the box's own axis on the side it was carried to. Null with no layout to read (jsdom, a hidden panel).
 */
export function alongBoxOf(el: HTMLElement): AlongBox | null {
  const t = placementOf(getComputedStyle(el).transform);
  const width = el.offsetWidth;
  const height = el.offsetHeight;
  if (!t || width === 0) return null;
  const dx = width / 2 + t.e;
  const dy = height / 2 + t.f;
  const turn = Math.hypot(t.a, t.b);
  if (turn === 0) return null;
  const side = dy * t.a - dx * t.b < 0 ? -1 : 1;
  return { x: el.offsetLeft + dx, y: el.offsetTop + dy, nx: (-t.b / turn) * side, ny: (t.a / turn) * side, width, height };
}

/** `box` moved `drop` px down its normal. */
export function dropped(box: AlongBox, drop: number): AlongBox {
  return { ...box, x: box.x + box.nx * drop, y: box.y + box.ny * drop };
}

/** Half of `box`'s extent along the unit axis `(ax, ay)`. */
function reach(box: AlongBox, ax: number, ay: number): number {
  const across = Math.abs(-box.ny * ax + box.nx * ay);
  const down = Math.abs(box.nx * ax + box.ny * ay);
  return (box.width * across + box.height * down) / 2;
}

/** Whether `a` and `b` are at least `gap` apart on some axis of either box. A negative `gap` lets them overlap by it. */
export function clears(a: AlongBox, b: AlongBox, gap: number): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (const [ax, ay] of [[a.nx, a.ny], [-a.ny, a.nx], [b.nx, b.ny], [-b.ny, b.nx]] as const) {
    if (Math.abs(dx * ax + dy * ay) - reach(a, ax, ay) - reach(b, ax, ay) >= gap - 1e-9) return true;
  }
  return false;
}

/** Which of `boxes` come within `gap` of one before them that is kept: each is kept unless it would crowd one already
 *  kept. A box with nothing to measure crowds nothing. */
export function crowdedBoxes(boxes: readonly (AlongBox | null)[], gap: number): boolean[] {
  const kept: AlongBox[] = [];
  return boxes.map((box) => {
    if (!box) return false;
    if (!kept.every((k) => clears(k, box, gap))) return true;
    kept.push(box);
    return false;
  });
}
