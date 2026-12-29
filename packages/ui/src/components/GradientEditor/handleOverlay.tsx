import {
  createContext, useContext, useLayoutEffect, useRef, useState,
  type KeyboardEvent as ReactKeyboardEvent, type ReactElement, type ReactNode, type RefObject,
} from 'react';
import { editRun, type ControlDrag, type ControlPress } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import { arrowMove } from '@weasel-js/quantity';
import type { ControlEdits, EditPart } from '@weasel-js/ui-input';
import { ARROW_KEYSHORTCUTS } from '../../handles';
import { holdPointer } from '../../holdPointer';
import type { ControlHold } from '../Disabled/controlHold';
import s from './handleOverlay.module.css';
import { boxPoint } from '../Along/boxPoint';

/** The pieces every paint-geometry overlay draws with — `GradientHandles`
 *  and `MeshHandles` — kept here so the two drag, step and look alike. */

/** A point in the overlay's own pixels. */
export interface OverlayPoint {
  x: number;
  y: number;
}

/** The drag each point drawn offers, by its own element. */
type OfferedDrags = Map<Element, { at: OverlayPoint; hitRadius: number; begin: ControlDrag['begin'] }>;

/** An overlay's one drag, over whichever of its points is pressed. */
export interface OverlayDrags {
  ref: RefObject<SVGSVGElement | null>;
  offered: OfferedDrags;
}

/** The overlay's hold, which every point it draws answers to, and where each offers its drag. */
const OverlayContext = createContext<{ hold: ControlHold; offered: OfferedDrags } | null>(null);

/**
 * The drags of an overlay's points, for {@link HandleOverlay}. They are the overlay's, and this is called below the
 * `useControlEdits` they drive, so a point that a render takes away mid-drag leaves its ending to the edit, which knows
 * what that render brought.
 *
 * A press drags the point whose center is nearest it, not whichever is drawn on top, so of two overlapping points
 * (coincident endpoints, a radius a pixel from its center) each is reachable where it shows; a tie goes to the focused one.
 */
export function useOverlayDrags(): OverlayDrags {
  const ref = useRef<SVGSVGElement | null>(null);
  const [{ offered, drags }] = useState(() => {
    const offered: OfferedDrags = new Map();
    const drags: ControlDrag[] = [{
      id: 'paint.handle.move', label: 'Move', opens: 'press',
      begin: (press, ctx) => {
        if (!offered.has(press.element)) return null;
        const svg = ref.current;
        const at = svg ? boxPoint(svg, press.at.x, press.at.y) : null;
        const element = at ? nearestHandle(offered, at, press.element) : press.element;
        return offered.get(element)?.begin({ ...press, element }, ctx) ?? null;
      },
    }];
    return { offered, drags };
  });
  // Listened on as any element is; only the type says HTML.
  useControlDrags(ref as RefObject<Element | null> as RefObject<HTMLElement | null>, drags);
  return { ref, offered };
}

function nearestHandle(offered: OfferedDrags, p: OverlayPoint, pressed: Element): Element {
  let chosen = pressed;
  let best = Infinity;
  for (const [element, { at, hitRadius }] of offered) {
    const distance = Math.hypot(p.x - at.x, p.y - at.y);
    if (element !== pressed && distance > hitRadius) continue;
    // Read from the point's own root: inside a shadow root the document's active element is the host.
    const focused = (element.getRootNode() as Document | ShadowRoot).activeElement;
    if (distance < best || (distance === best && chosen !== focused)) {
      chosen = element;
      best = distance;
    }
  }
  return chosen;
}

/** The SVG overlay itself: covers its container, passes pointer input
 *  through everywhere but the handles. Held disabled or read-only, its points move nothing. */
export function HandleOverlay({ width, height, className, hold, drags: { ref, offered }, children }: {
  width: number;
  height: number;
  className?: string;
  hold: ControlHold;
  drags: OverlayDrags;
  children: ReactNode;
}): ReactElement {
  return hold.wrap(
    <svg
      ref={ref}
      className={[s.overlay, className].filter(Boolean).join(' ')}
      width={width}
      height={height}
      data-held={hold.held}
      data-unreachable={hold.unreachable || undefined}
    >
      <OverlayContext.Provider value={{ hold, offered }}>{children}</OverlayContext.Provider>
    </svg>,
  );
}

export function Guide(props: { x1: number; y1: number; x2: number; y2: number }): ReactElement {
  return <line className={s.guide} {...props} />;
}

/** A cubic Bézier edge through four overlay-space points. */
export function Edge({ points }: { points: readonly [OverlayPoint, OverlayPoint, OverlayPoint, OverlayPoint] }): ReactElement {
  const [a, b, c, d] = points;
  return <path className={s.edge} d={`M${a.x} ${a.y}C${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}`} />;
}

/**
 * One draggable point. Its drag, or an arrow key, is one edit of `part`. `place` turns overlay pixels into the part's
 * value: where the point goes, which trails the pointer by wherever on the handle it was grabbed. An arrow key moves
 * the point one step, or with `axis` one step along it: Up and Right toward `axis`, Down and Left away.
 */
export function DragPoint<V, P>({
  at,
  label,
  radius,
  variant = 'handle',
  axis,
  edits,
  part,
  place,
  onStart,
  onEnd,
}: {
  at: OverlayPoint;
  label: string;
  radius: number;
  /** `control` draws the inverted style a secondary point wears. */
  variant?: 'handle' | 'control';
  /** A unit direction in overlay pixels: the point carries one value, which the arrow keys step along it. */
  axis?: OverlayPoint;
  edits: ControlEdits<V>;
  part: EditPart<V, P>;
  /** `from` is the part as the edit found it, `last` as this edit last placed it (`from` before it has placed any). */
  place: (p: OverlayPoint, from: P, last: P) => P;
  /** A drag of this point began. */
  onStart?: () => void;
  onEnd?: () => void;
}): ReactElement {
  const overlay = useContext(OverlayContext);
  const hold = overlay?.hold;
  const strokeWidth = variant === 'control' ? 1.5 : 2;
  const circle = useRef<SVGCircleElement | null>(null);
  const live = useLatest({ at, place });
  const begin = ({ element, at: down, event }: ControlPress) => {
    if (hold?.unreachable) return null;
    const taken = edits.active;
    // preventDefault suppresses the focus a press would give the point, and the arrow keys are on it.
    if (!taken) circle.current?.focus();
    event.preventDefault();
    // A held point, or a second finger while one drags, starts no drag, so it takes no Escape from one either.
    const svg = circle.current?.ownerSVGElement;
    const start = svg && boxPoint(svg, down.x, down.y);
    const edit = taken || !start ? null : edits.begin(part);
    if (!edit || !svg || !start) return null;
    onStart?.();
    // Where the pointer last was over the overlay, which a scroll moves under a still one. A point that
    // maps nowhere, as while a transform flattens the overlay, leaves it be.
    let last = start;
    let lastPlaced = edit.from;
    const local = (p: OverlayPoint): OverlayPoint => boxPoint(svg, p.x, p.y) ?? last;
    const placed = (p: { x: number; y: number }): P => {
      last = local(p);
      lastPlaced = live.current.place({ x: at.x + (last.x - start.x), y: at.y + (last.y - start.y) }, edit.from, lastPlaced);
      return lastPlaced;
    };
    const letGo = holdPointer(element, event.pointerId);
    return editRun(edit, placed, {
      released: ({ at: up }) => {
        const was = last;
        const now = local(up);
        return now.x === was.x && now.y === was.y ? null : placed(up);
      },
      over: () => { letGo(); onEnd?.(); },
    });
  };
  useLayoutEffect(() => {
    const element = circle.current;
    if (!element || !overlay) return;
    overlay.offered.set(element, { at, hitRadius: radius + strokeWidth / 2, begin });
    return () => { overlay.offered.delete(element); };
  });
  const onKeyDown = (e: ReactKeyboardEvent<SVGCircleElement>): void => {
    // A chord with Alt, Control or Meta is the page's shortcut, as it is to a slider's thumb.
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const move = arrowMove(e.key, e.shiftKey);
    if (move === null) return;
    // Mid-drag the key steps nothing, and must not scroll the page under the pointer either.
    if (edits.active) {
      e.preventDefault();
      return;
    }
    // A held point refuses the step and leaves the key to the page.
    const edit = edits.begin(part);
    if (!edit) return;
    e.preventDefault();
    const along = (move.dx - move.dy) * KEY_STEP;
    const next = axis
      ? { x: at.x + axis.x * along, y: at.y + axis.y * along }
      : { x: at.x + move.dx * KEY_STEP, y: at.y + move.dy * KEY_STEP };
    edit.commit(place(next, edit.from, edit.from));
  };
  return (
    <circle
      ref={circle}
      className={variant === 'control' ? `${s.handle} ${s.control}` : s.handle}
      cx={at.x}
      cy={at.y}
      r={radius}
      strokeWidth={strokeWidth}
      // Not `slider`: the handle carries a 2-D position, not one value, so
      // it has no `aria-valuenow` to honor the role's contract with.
      role="button"
      aria-label={label}
      aria-keyshortcuts={ARROW_KEYSHORTCUTS}
      tabIndex={hold ? hold.tabIndex(0) : 0}
      {...hold?.focus}
      onKeyDown={onKeyDown}
    />
  );
}

/** One arrow-key step, in overlay pixels. */
const KEY_STEP = 1;
