import { EDGE_SCROLL_MARGIN, edgePush } from './edgeScroll';
import type { Span } from './span';

/** How fast a drag held at an edge scrolls at full push, in px per second, unless a caller says otherwise. */
export const EDGE_SCROLL_SPEED = 1200;

/** The longest frame a scroll counts, in ms: a stall past it scrolls as far as one this long, not in one jump. */
const MAX_FRAME_MS = 100;

/** One box a drag can scroll, along the drag's axis. */
export interface EdgeScrollBox {
  /** Where the box shows, along the axis, in the same space as the pointer. */
  span(): Span;
  /** Scrolls the box by `delta` along the axis, positive toward `to`, and answers how far it actually moved: less at
   *  its limit, 0 past it. */
  scrollBy(delta: number): number;
}

/** What {@link createEdgeAutoScroll} reads, each frame afresh. */
export interface EdgeAutoScrollOptions {
  /** The boxes the drag can scroll, innermost first. The first one the pointer pushes that can still move scrolls. */
  boxes(): readonly EdgeScrollBox[];
  /** Where the pointer is along the axis, or null with no reading yet. */
  pointer(): number | null;
  /** What the drag can land on, along the axis: a box scrolls no further than to show its end, so a scroll never
   *  carries the drag past where a drop can land. Unbounded where absent or null. */
  wall?(): Span | null;
  /** How near an edge a pointer starts a scroll, in px. Default {@link EDGE_SCROLL_MARGIN}. */
  margin?: number;
  /** px per second at full push. Default {@link EDGE_SCROLL_SPEED}. */
  speed?: number;
  /** A box scrolled: where the drag would drop has moved under the pointer. */
  onScroll?(box: EdgeScrollBox): void;
}

/** An edge auto-scroll, stepped by whatever frame loop its drag runs on. */
export interface EdgeAutoScroll {
  /** Scrolls for the frame at `time` (ms), by how long since the frame before, so speed holds at any frame rate.
   *  Answers whether to run another: true while the pointer pushes a box, scrolled or not. */
  frame(time: number): boolean;
  /** Forgets the last frame's time, so the next frame scrolls nothing: after the loop was suspended, or the pointer
   *  left the edge. */
  rebase(): void;
}

/** How far a box at `span` may scroll by `delta` without showing past `wall`. */
function heldByWall(delta: number, span: Span, wall: Span | null | undefined): number {
  if (!wall) return delta;
  return delta > 0 ? Math.min(delta, Math.max(0, wall.to - span.to)) : Math.max(delta, Math.min(0, wall.from - span.from));
}

/**
 * Scrolls a drag's boxes while its pointer dwells near one of their edges, at a speed rising with {@link edgePush}
 * toward full past the edge. Boxes move by whole pixels, the fraction carried to the next frame, so a slow push
 * still moves a box that rounds its scroll position. Pure apart from what its options do: no DOM, no clock.
 */
export function createEdgeAutoScroll(opts: EdgeAutoScrollOptions): EdgeAutoScroll {
  let last: number | null = null;
  /** Scroll owed but not yet a whole pixel, and the place in `boxes()` of the box it is owed to, so a list built
   *  afresh each frame keeps it. */
  let carry = 0;
  let carryAt = -1;

  const rebase = (): void => {
    last = null;
    carry = 0;
    carryAt = -1;
  };

  /** Scrolls `box` by what this frame owes it, and answers whether the box could have moved, or was still owed. */
  const step = (box: EdgeScrollBox, at: number, delta: number): boolean => {
    if (at !== carryAt || Math.sign(delta) !== Math.sign(carry)) {
      carry = 0;
      carryAt = at;
    }
    carry += delta;
    const whole = Math.trunc(carry);
    if (whole === 0) return true;
    const moved = box.scrollBy(whole);
    if (moved === 0) {
      carry = 0;
      carryAt = -1;
      return false;
    }
    carry -= whole;
    opts.onScroll?.(box);
    return true;
  };

  return {
    rebase,
    frame(time) {
      const p = opts.pointer();
      const dt = last === null ? 0 : Math.min(MAX_FRAME_MS, Math.max(0, time - last));
      last = time;
      if (p === null) {
        rebase();
        return false;
      }
      const margin = opts.margin ?? EDGE_SCROLL_MARGIN;
      const speed = opts.speed ?? EDGE_SCROLL_SPEED;
      const wall = opts.wall?.();
      let pushed = false;
      const boxes = opts.boxes();
      for (const [at, box] of boxes.entries()) {
        const span = box.span();
        const push = edgePush(span, p, margin);
        if (push === 0) continue;
        pushed = true;
        const delta = heldByWall((push * speed * dt) / 1000, span, wall);
        if (delta === 0 && dt > 0) continue;
        if (delta === 0 || step(box, at, delta)) break;
      }
      if (!pushed) rebase();
      return pushed;
    },
  };
}
