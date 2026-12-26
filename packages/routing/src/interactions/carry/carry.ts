/**
 * A press that begins on one element and is carried over another: the in-app
 * sibling of an OS drag. The source opens the carry; every dispatcher with a
 * `carry` channel registers its element as a surface, and the one under the
 * pointer dispatches the carry as `carry` events through its bindings.
 */
import {
  openPointerSession,
  type PointerSessionCancelReason,
} from '../pointerSession';
import { pastDragThreshold } from '@weasel-js/gestures';
import { createHolds } from '@weasel-js/registry';
import { canHitTest, containsComposed, elementAt } from '../elementAt';

/** What a carry brings. `type` is what a `carry` spec's `types` globs filter. */
export interface CarryPayload {
  type: string;
  value: unknown;
}

/** The pointer facts a surface reads off each step of a carry. */
export interface CarryPointer {
  clientX: number;
  clientY: number;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}

/** What a carry did on a surface: came over it, moved on it, was released on
 *  it, or left it — off it, or canceled while over it. A `drop` closes the carry
 *  on that surface whether or not the surface took it; no `leave` follows. */
export type CarryStage = 'enter' | 'move' | 'drop' | 'leave';

/** An element a carry can be released on. */
export interface CarrySurface {
  element: Element;
  receive(
    stage: CarryStage,
    payload: CarryPayload,
    at: CarryPointer,
    pointerId: number,
  ): 'handled' | 'unhandled';
}

/** What {@link startCarry} reports to its source. Exactly one of `onEnd` /
 *  `onCancel` fires. */
export interface CarryCallbacks {
  /** Every move of the carrying pointer. */
  onMove?: (e: PointerEvent) => void;
  /** The pointer was released. `taken` is whether a binding on the surface
   *  under it took the carry. */
  onEnd?: (result: { taken: boolean; event: PointerEvent }) => void;
  /** The carry ended without a release. Any surface it was over has had its leave. */
  onCancel?: (reason: PointerSessionCancelReason) => void;
}

/** Options for {@link startCarry}. */
export interface CarryOptions {
  /** How far the pointer moves from the press, in CSS pixels, before the carry comes over any surface: a press
   *  that is a click until then. A release short of it drops nothing and ends the carry with `taken` false. The
   *  pointer is captured to the origin only once it passes, so a click let go off the origin is not retargeted to it.
   *  Default 0, a carry from the press. */
  slop?: number;
}

/** A live carry, opened by {@link startCarry}. */
export interface Carry {
  readonly pointerId: number;
  readonly active: boolean;
  /** End the carry now, as a cancel. Idempotent. */
  cancel(): void;
}

const surfaces = createHolds<CarrySurface>();

/** Register `surface`; the returned function removes it. */
export function addCarrySurface(surface: CarrySurface): () => void {
  return surfaces.hold(surface);
}

function contains(r: DOMRect, x: number, y: number): boolean {
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}

/** The innermost surface in `doc` under the point that nothing else on the page covers. A surface in another
 *  document is skipped: the point is in `doc`'s client space, not its. */
function surfaceAt(doc: Document, x: number, y: number): CarrySurface | null {
  const hits = new Map<Node, Element | null>();
  let best: CarrySurface | null = null;
  for (const s of surfaces.keys()) {
    if (s.element.ownerDocument !== doc) continue;
    const root = s.element.getRootNode();
    if (!hits.has(root)) hits.set(root, elementAt(s.element, x, y));
    const hit = hits.get(root);
    // A hit test finds a child overflowing the surface's box; only without one does the box decide.
    if (hit ? !containsComposed(s.element, hit) : canHitTest(s.element) || !contains(s.element.getBoundingClientRect(), x, y)) continue;
    if (best && containsComposed(s.element, best.element)) continue;
    best = s;
  }
  return best;
}

/**
 * Carry `payload` from the press `down` on `origin` until the pointer is
 * released, the press is canceled, the window loses focus, or a move says the
 * release came where the document never saw it. While it moves, the surface under it
 * hears the carry come over, move, and leave; a release over one is a drop
 * there. The pointer is captured to `origin` as any drag's is, so nothing the
 * pointer passes over sees it as a press of its own. With a `slop`, surfaces
 * hear nothing until the pointer has moved that far, and the capture waits for
 * that too: until then the press is a click, so a release off `origin` short of
 * the slop clicks nothing, and one on it clicks it as the browser would.
 */
export function startCarry(
  origin: Element,
  down: PointerEvent | React.PointerEvent,
  payload: CarryPayload,
  cb: CarryCallbacks = {},
  opts: CarryOptions = {},
): Carry {
  const pointerId = down.pointerId;
  const doc = origin.ownerDocument;
  let over: CarrySurface | null = null;
  let ended = false;

  const leave = (at: CarryPointer): void => {
    const was = over;
    over = null;
    if (was && surfaces.has(was)) was.receive('leave', payload, at, pointerId);
  };

  const step = (at: CarryPointer): void => {
    const next = surfaceAt(doc, at.clientX, at.clientY);
    if (next === over) {
      over?.receive('move', payload, at, pointerId);
      return;
    }
    const wasOver = over !== null;
    leave(at);
    if (ended) return;
    const into = wasOver ? surfaceAt(doc, at.clientX, at.clientY) : next;
    over = into;
    into?.receive('enter', payload, at, pointerId);
  };

  let last: CarryPointer = down;
  const slop = opts.slop ?? 0;
  let loose = slop <= 0;
  // The first time the pointer passes the slop, the carry captures it, before any surface hears the carry: until then
  // a press is still a click, and a capture would retarget its release, and the click after it, to `origin`.
  const past = (at: CarryPointer): boolean => {
    if (loose) return true;
    loose = pastDragThreshold(down, at, slop);
    if (loose) session.capture();
    return loose;
  };
  // A release the document never saw was let go somewhere unknown, so it drops nowhere.
  const session = openPointerSession(origin, down, {
    onMove: (e) => {
      last = e;
      if (past(e)) step(e);
      if (!ended) cb.onMove?.(e);
    },
    onEnd: (e) => {
      if (!past(e)) {
        cb.onEnd?.({ taken: false, event: e });
        return;
      }
      // The source hears the end even when a surface throws on the way: it may be holding a ghost to take down.
      let taken = false;
      try {
        step(e);
        const on = over;
        over = null;
        taken = on !== null && surfaces.has(on) && on.receive('drop', payload, e, pointerId) === 'handled';
      } finally {
        cb.onEnd?.({ taken, event: e });
      }
    },
    onCancel: (reason) => {
      ended = true;
      try {
        leave(last);
      } finally {
        cb.onCancel?.(reason);
      }
    },
  }, { missedRelease: 'cancel', capture: slop <= 0 });

  return {
    pointerId,
    get active() {
      return session.active;
    },
    cancel: () => session.cancel(),
  };
}
