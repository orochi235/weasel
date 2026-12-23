import { useCallback, useEffect, useRef } from 'react';
import { isContainingBlock, useLatest } from '@weasel-js/react';
import { clientScaleOf, clientToCanvasRect, contentBoxOf } from '../../viewport/clientToCanvas';
import { openPointerSession, type PointerSession, type PointerSessionCancelReason } from '../pointerSession';
import { flatParentOf } from '../elementAt';
import { isPrimaryPress } from '@weasel-js/gestures';

/** A 2D point in the rect element's local coordinate space. */
export interface HandleDragPoint {
  x: number;
  y: number;
}

/** What a released drag reports. */
export interface HandleDragEnd {
  /** Where the pointer was let go, in the rect element's local space. */
  point: HandleDragPoint;
  /** False when the point never left the press point in the rect's space — a press, not a drag. A scroll
   *  under a still pointer moves it. Commit-on-end consumers use this to tell an edit from a stray click. */
  moved: boolean;
  event: PointerEvent;
}

/** Options for {@link useHandleDrag}. */
export interface UseHandleDragOptions<T extends HTMLElement | SVGElement> {
  /** Called on every `pointermove` with coords local to the rect element (see `getRect`). */
  onMove: (p: HandleDragPoint, e: PointerEvent) => void;
  /** Called on `pointerdown` with the same local coords passed to `onMove`. */
  onStart?: (p: HandleDragPoint, e: React.PointerEvent<T>) => void;
  /** The pointer was released. Not called when the drag is cancelled — a
   *  cancelled gesture is not an edit, and conflating the two made every
   *  commit-on-end consumer sniff the event type to tell them apart. */
  onEnd?: (end: HandleDragEnd) => void;
  /** The drag ended without a release: the pointer was cancelled, capture was
   *  lost, or the component unmounted mid-gesture. */
  onCancel?: (reason: PointerSessionCancelReason) => void;
  /** Escape cancels the drag, reported as `onCancel('escape')`. Default `true`. */
  escape?: boolean;
  /**
   * Element whose content box, inside its border and padding, defines the
   * local coordinate space: where an `<svg>` or a canvas draws. Defaults to the handle target's owning `<svg>` if it has one,
   * otherwise the target itself.
   */
  getRect?: (target: T) => Element;
}

/** Return shape of {@link useHandleDrag}. */
export interface UseHandleDragReturn<T extends HTMLElement | SVGElement> {
  onPointerDown: (e: React.PointerEvent<T>) => void;
}

interface Scroller {
  /** How far, in client pixels, the scroller has moved what it holds back from where it would sit unscrolled. */
  moved: () => { x: number; y: number };
}

/** Whether a box with `style` is a scroll container, which `visible` and `clip` on both axes are not. */
const scrollsBox = (style: CSSStyleDeclaration | undefined): boolean =>
  !!style && ['overflow-x', 'overflow-y'].some((axis) => ['hidden', 'scroll', 'auto'].includes(style.getPropertyValue(axis)));

type Point = { x: number; y: number };

const X_SIDES = ['left', 'right'] as const;
const Y_SIDES = ['top', 'bottom'] as const;

/** Whether a sticky box with `style` has an inset on either of `sides`; on an axis with none it never sticks. */
const insetOn = (style: CSSStyleDeclaration | undefined, sides: readonly string[]): boolean =>
  !!style && sides.some((side) => !['', 'auto'].includes(style.getPropertyValue(side)));

/** The ancestors whose scrolling moves `el` on screen: each box's containing block, up the chain, but not the
 *  viewport a fixed box is held by. */
function scrollersOf(el: Element): Scroller[] {
  const view = el.ownerDocument.defaultView;
  const root = el.ownerDocument.documentElement;
  const styleOf = (n: Element) => view?.getComputedStyle(n);
  const out: Scroller[] = [];
  // Innermost first. One with no inset never sticks, so it moves as a relative box would.
  let stickies: Element[] = [];
  for (let n: Element = el; ;) {
    const style = styleOf(n);
    const position = style?.position;
    if (position === 'sticky' && (insetOn(style, X_SIDES) || insetOn(style, Y_SIDES))) stickies.push(n);
    let p = flatParentOf(n);
    while (p && !isContainingBlock(p, position ?? '', styleOf(p))) p = flatParentOf(p);
    if (!p) {
      // An absolute box with no positioned ancestor is held by the initial containing block, which the page scrolls.
      if (position === 'absolute' && n !== root) out.push(scrollerOf(root));
      return out;
    }
    if (stickies.length > 0 && (p === root || scrollsBox(styleOf(p)))) {
      out.push(stickyScrollerOf(stickies, p, styleOf));
      stickies = [];
    } else out.push(scrollerOf(p));
    n = p;
  }
}

/** A scroller that moves what it holds by its own scroll offset. The root's is the page's, which the document's
 *  scrolling element reports: in quirks mode that is the body, whose own box then scrolls nothing. */
function scrollerOf(el: Element): Scroller {
  const doc = el.ownerDocument;
  const page = doc.scrollingElement ?? doc.documentElement;
  if (el === page && el !== doc.documentElement) return { moved: () => ({ x: 0, y: 0 }) };
  const from = el === doc.documentElement ? page : el;
  const scale = clientScaleOf(el);
  return { moved: () => ({ x: from.scrollLeft * scale.x, y: from.scrollTop * scale.y }) };
}

/** The scroller sticky `boxes`, innermost first, stick in. On an axis with an inset a box rides the scroll only until
 *  it sticks, so there what the innermost moved is the scroll less how far sticking pushed each box back; on the
 *  others it rides it. */
function stickyScrollerOf(
  boxes: readonly Element[], scroller: Element, styleOf: (n: Element) => CSSStyleDeclaration | undefined,
): Scroller {
  const scroll = scrollerOf(scroller);
  const parts: { x: boolean; y: boolean; stuck: (s: Point) => Point }[] = [];
  // A box read off its rect measures the sticking of every box outside it too, on the axes it reads.
  const covered = { x: false, y: false };
  for (const box of boxes) {
    const style = styleOf(box);
    const { of, rect } = stuckOffsetOf(box, scroller);
    const part = { x: !covered.x && insetOn(style, X_SIDES), y: !covered.y && insetOn(style, Y_SIDES), stuck: of };
    if (part.x || part.y) parts.push(part);
    if (rect) Object.assign(covered, { x: covered.x || part.x, y: covered.y || part.y });
  }
  return {
    moved: () => {
      const s = scroll.moved();
      let { x, y } = s;
      for (const part of parts) {
        const o = part.stuck(s);
        if (part.x) x -= o.x;
        if (part.y) y -= o.y;
      }
      return { x, y };
    },
  };
}

/** The nearest ancestor of `n` as laid out that has a box: the one whose space `n`'s layout offset is in. */
function boxParentOf(n: Element): Element | null {
  const view = n.ownerDocument.defaultView;
  let p = flatParentOf(n);
  while (p && p !== n.ownerDocument.documentElement && view?.getComputedStyle(p).display === 'contents') p = flatParentOf(p);
  return p;
}

/** How far sticking has pushed `box` along, in client px and up to a constant, given the scroll `s` it sticks in. An
 *  HTML box reads it off its offset, which its own transform leaves alone, since the box is often the handle the drag
 *  moves, and scales it as its parent shows it; another reads its rect against the scroller's. */
function stuckOffsetOf(box: Element, scroller: Element): { of: (s: Point) => Point; rect: boolean } {
  const el = box as Partial<HTMLElement>;
  if (typeof el.offsetTop === 'number' && typeof el.offsetLeft === 'number') {
    const scale = clientScaleOf(boxParentOf(box) ?? box);
    return { of: () => ({ x: el.offsetLeft! * scale.x, y: el.offsetTop! * scale.y }), rect: false };
  }
  // The root's own box scrolls with the page; a box stuck to the viewport sticks to the viewport's edge.
  const viewport = scroller === scroller.ownerDocument.documentElement;
  const of = (s: Point): Point => {
    const b = box.getBoundingClientRect();
    const p = viewport ? { left: 0, top: 0 } : scroller.getBoundingClientRect();
    return { x: s.x + b.left - p.left, y: s.y + b.top - p.top };
  };
  return { of, rect: true };
}

/** How far `scrollers` have moved what they hold, in client pixels. */
function scrollOf(scrollers: readonly Scroller[]): { x: number; y: number } {
  let x = 0;
  let y = 0;
  for (const scroller of scrollers) {
    const m = scroller.moved();
    x += m.x;
    y += m.y;
  }
  return { x, y };
}

function defaultRectEl(target: HTMLElement | SVGElement): Element {
  return ('ownerSVGElement' in target ? target.ownerSVGElement : null) ?? target;
}

/**
 * Pointer drag for SVG/HTML handles. On `pointerdown` opens a
 * {@link openPointerSession | pointer session} on the handle, then forwards
 * every move to `onMove` with coordinates local to the rect-providing element
 * (defaulting to the handle's owning `<svg>`).
 *
 * The rect is measured once, at the press: a handle that moves under its own
 * drag must not shift the space its coordinates are reported in. A scroll
 * during the drag still moves it, by what the ancestors that carry it scrolled.
 */
export function useHandleDrag<T extends HTMLElement | SVGElement>(
  opts: UseHandleDragOptions<T>,
): UseHandleDragReturn<T> {
  // A drag outlives the render that saw its press, and its callbacks have to
  // be the current ones: `onEnd` commonly closes over state `onMove` set.
  const optsRef = useLatest(opts);
  const live = useRef<PointerSession | null>(null);

  useEffect(() => () => { live.current?.cancel(); }, []);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<T>) => {
      // A right press is the context menu's, and a second button or finger mid-drag is not a new drag.
      if (!isPrimaryPress(e) || live.current?.active) return;

      const target = e.currentTarget;
      const { getRect, onStart } = optsRef.current;
      const rectEl = getRect ? getRect(target) : defaultRectEl(target);
      // Measured once: by default the box is the handle's own, which the drag moves.
      const box = contentBoxOf(rectEl);
      // A box a transform flattens has no point for the drag to report.
      if (!clientToCanvasRect(box, e.clientX, e.clientY)) return;
      e.preventDefault();
      const scrollers = scrollersOf(rectEl);
      const scrolled = scrollOf(scrollers);
      const localOf = (clientX: number, clientY: number): HandleDragPoint => {
        const now = scrollOf(scrollers);
        const at = { ...box, left: box.left - (now.x - scrolled.x), top: box.top - (now.y - scrolled.y) };
        // The press's box, whose scale maps.
        const [x, y] = clientToCanvasRect(at, clientX, clientY)!;
        return { x, y };
      };

      let moved = false;
      const start = localOf(e.clientX, e.clientY);
      // Judged in the rect's space, where a scroll under a still pointer moves the point too.
      const away = (p: HandleDragPoint) => p.x !== start.x || p.y !== start.y;
      const session = openPointerSession(target, e, {
        onMove: (ev) => {
          const point = localOf(ev.clientX, ev.clientY);
          if (away(point)) moved = true;
          optsRef.current.onMove(point, ev);
        },
        onEnd: (ev) => {
          live.current = null;
          const point = localOf(ev.clientX, ev.clientY);
          optsRef.current.onEnd?.({ point, moved: moved || away(point), event: ev });
        },
        onCancel: (reason) => {
          live.current = null;
          optsRef.current.onCancel?.(reason);
        },
      }, { escape: optsRef.current.escape !== false });

      live.current = session;
      try {
        onStart?.(start, e);
      } catch (error) {
        session.cancel();
        throw error;
      }
    },
    [optsRef],
  );

  return { onPointerDown };
}
