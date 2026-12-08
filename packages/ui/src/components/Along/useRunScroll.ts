import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent as ReactFocusEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { openPointerSession, type PointerSession, type PointerSessionCancelReason, swallowNextClick } from '@weasel-js/routing';
import { isPrimaryPress, modHeld, DRAG_THRESHOLD_PX } from '@weasel-js/gestures';
import { clamp, lerp, type RunSpot, type TrackRun } from '@weasel-js/geom';
import { wheelPixels } from '@weasel-js/ui-input';
import { useKitSetting, useLatest, usePrefersReducedMotion, useVisibleRaf } from '@weasel-js/react';
import { boxPoint } from './boxPoint';
import { screenDirection } from './rowRun';
import { useListenOn } from './useListenOn';
import type { RunItemsOf, RunKeyOf } from './useItemLengths';

/** Ms over which a glide closes all but 1/e of the way to its target. */
export const GLIDE_MS = 60;

/** Px from its target at which a glide lands on it. */
const LAND = 0.25;

/** The attribute a scrolling row's root carries, which `useRunRow` sets through its `rootProps`. */
export const SCROLLS = 'data-scrolls';

/** Capture at the press would retarget the release and kill the click on whatever item was pressed. */
const NO_CAPTURE = { capture: false } as const;

/** What {@link useRunScroll} reads: the run's root, its run, how long its items lie end to end, and where each falls now. */
export interface RunScrollArgs {
  root: RefObject<HTMLElement | null>;
  /** Which of the root's children lie on the run, in run order: those it reads a key off. */
  keyOf: RunKeyOf;
  /** Where under the root the items are found. Default: its own children. */
  itemsOf?: RunItemsOf;
  /** The band drawn across the root's box while the run scrolls, which pointers are measured through; else the root. */
  frame?: RefObject<SVGSVGElement | null>;
  run: TrackRun;
  total: number;
  spots: () => readonly RunSpot[];
  lengths: readonly number[];
  /** Whether a press with Cmd, or Ctrl off Apple platforms, is left to a reorder rather than scrolling the run. */
  modReorders?: boolean;
  /** Whether a press on `target` is its own to drag, so the run does not scroll from it. Default: none is. */
  ownsPress?: (target: Element) => boolean;
}

/** A curved run's offset along itself, and the handlers its root takes so a press, drag or focus moves it. */
export interface RunScroll {
  offset: number;
  onPointerDownCapture: (e: ReactPointerEvent) => void;
  onFocusCapture: (e: ReactFocusEvent) => void;
}

/**
 * The offset a curved run's items are laid back by along its run when they run past its end: moved by the wheel
 * (a sideways one the way it swipes across the screen),
 * by a drag along the run once it travels the `gestures.dragPx` kit setting (unless `modReorders` leaves a press with Cmd, or Ctrl off
 * Apple platforms, to a reorder), and by focus reaching an item past either end.
 * A run whose items fit keeps offset 0 and ignores all three. The wheel and focus glide to where they send the run
 * over about {@link GLIDE_MS} ms, so items slide rather than jump; a drag follows the pointer, and a reader who
 * prefers reduced motion gets every move at once.
 */
export function useRunScroll({ root, keyOf, itemsOf, frame, run, total, spots, lengths, modReorders = false, ownsPress }: RunScrollArgs): RunScroll {
  const max = run.length > 0 ? Math.max(0, total - run.length) : 0;
  const [shown, setShown] = useState(0);
  const offset = clamp(shown, 0, max);
  const dragPx = useKitSetting('gestures.dragPx');
  const latest = useLatest({ max, offset, run, spots, lengths, keyOf, itemsOf, modReorders, ownsPress, dragPx });
  const still = usePrefersReducedMotion();
  // Where the handlers last sent the run, ahead of the render it asks for, so two wheel events in one frame both count.
  const moved = useRef(0);
  // Where the run is drawn mid-glide, and the frame time the glide last stepped from.
  const drawn = useRef(0);
  const last = useRef<number | null>(null);
  const session = useRef<PointerSession | null>(null);

  const show = (at: number): void => {
    drawn.current = at;
    setShown(at);
  };
  const glide = useVisibleRaf((time, loop) => {
    const target = clamp(moved.current, 0, latest.current.max);
    const dt = last.current === null ? 16 : time - last.current;
    last.current = time;
    const next = lerp(drawn.current, target, 1 - Math.exp(-dt / GLIDE_MS));
    if (Math.abs(target - next) <= LAND) {
      last.current = null;
      show(target);
      return;
    }
    show(next);
    loop.request();
  }, { target: root, onResume: () => { last.current = null; } });

  // A range that shrinks under the offset takes the offset with it, so a later move starts from where the run is drawn.
  useLayoutEffect(() => {
    moved.current = Math.min(moved.current, max);
    if (drawn.current > max) show(max);
  }, [max]);

  const now = (): number => clamp(moved.current, 0, latest.current.max);
  const scrollTo = (next: number, how: 'glide' | 'jump' = 'glide'): boolean => {
    const to = clamp(next, 0, latest.current.max);
    if (to === now()) return false;
    moved.current = to;
    if (how === 'jump' || still) {
      glide.cancel();
      last.current = null;
      show(to);
    } else glide.request();
    return true;
  };
  const wheel = useLatest((e: WheelEvent): void => {
    // A trackpad pinch arrives as a Ctrl+wheel, and is the browser's zoom; a claimed wheel was taken by a row nested in
    // this one.
    if (e.ctrlKey || e.defaultPrevented) return;
    const page = latest.current.run.length;
    const px = wheelPixels(e, { x: page, y: page });
    // A sideways swipe follows the screen, as the arrow keys do, so it runs a run that reads right to left backward.
    const sideways = screenDirection(latest.current.run) === 'rtl' ? -px.x : px.x;
    const delta = Math.abs(px.y) >= Math.abs(px.x) ? px.y : sideways;
    if (scrollTo(now() + delta)) e.preventDefault();
  });

  useListenOn(root, max > 0 ? (el) => {
    const onWheel = (e: WheelEvent): void => wheel.current(e);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  } : null);

  useEffect(() => () => session.current?.cancel(), []);

  const onPointerDownCapture = (e: ReactPointerEvent): void => {
    const el = root.current;
    if (latest.current.max <= 0 || el === null || !isPrimaryPress(e) || (latest.current.modReorders && modHeld(e)) || !el.contains(e.target as Node)) return;
    if (e.target instanceof Element && latest.current.ownsPress?.(e.target)) return;
    // A press in a scrolling row nested in this one is that row's to drag; capture reaches this root first.
    const nested = e.target instanceof Element ? e.target.closest(`[${SCROLLS}]`) : null;
    if (nested !== null && nested !== el && el.contains(nested)) return;
    session.current?.cancel();
    const across = frame?.current ?? el;
    const travelOf = createTravelReader(across, latest.current.run, e);
    // A press stops a glide where it is drawn, so a drag carries the items from there rather than from its target.
    scrollTo(drawn.current, 'jump');
    const from = now();
    let scrolling = false;
    const onMove = (ev: PointerEvent): void => {
      const travel = travelOf(ev, latest.current.run);
      if (!scrolling && Math.abs(travel) >= (latest.current.dragPx ?? DRAG_THRESHOLD_PX)) {
        scrolling = true;
        // Once it is a drag the root takes the pointer, so the release lands off the item and its press cancels.
        session.current?.capture();
      }
      if (scrolling) scrollTo(from - travel, 'jump');
    };
    const onEnd = (): void => {
      session.current = null;
      if (scrolling) swallowNextClick(el.ownerDocument);
    };
    const onCancel = (reason: PointerSessionCancelReason): void => {
      session.current = null;
      if (reason === 'escape' && scrolling) scrollTo(from, 'jump');
    };
    session.current = openPointerSession(el, e, { onMove, onEnd, onCancel }, NO_CAPTURE);
  };

  const onFocusCapture = (e: ReactFocusEvent): void => {
    const el = root.current;
    const { max: most, offset: placed, run: along, spots: where, lengths: sizes, keyOf: keyed, itemsOf: found } = latest.current;
    if (most <= 0 || el === null) return;
    const index = runIndex(el, keyed, e.target as Node, found);
    const spot = index < 0 ? undefined : where()[index];
    if (spot === undefined) return;
    const half = (sizes[index] ?? 0) / 2;
    // The spots are where the last commit placed the run, which lags where it is going mid-glide or before a move renders.
    const center = spot.center + placed - now();
    const lo = center - half;
    const hi = center + half;
    if (lo < 0) scrollTo(now() + lo);
    else if (hi > along.length) scrollTo(now() + hi - along.length);
  };

  return { offset, onPointerDownCapture, onFocusCapture };
}

/**
 * How far a drag pressed at `press` has traveled along the run, read move by move. A run that changes under the drag
 * carries the travel so far over, measured on from where the pointer last was on the new run.
 */
function createTravelReader(across: Element, run: TrackRun, press: { clientX: number; clientY: number }): (ev: PointerEvent, along: TrackRun) => number {
  let base = run;
  let s0 = positionAt(across, base, press);
  let at = s0;
  let last = { clientX: press.clientX, clientY: press.clientY };
  return (ev, along) => {
    if (along !== base) {
      const prior = positionAt(across, along, last);
      s0 = prior - (at - s0);
      at = prior;
      base = along;
    }
    last = { clientX: ev.clientX, clientY: ev.clientY };
    at = positionAt(across, along, ev, at);
    return at - s0;
  };
}

/**
 * How far along `run` the pointer is, in px, `run`'s coordinates being the box `frame` fills: past either end, carried
 * on along the end's tangent, so a drag that leaves the run keeps scrolling it. On a closed run it is unwrapped about
 * `about`, the last position a drag read, so a drag across the seam carries on past it; on an open one, a point past
 * both ends is read past the end nearer `about`.
 */
export function positionAt(frame: Element, run: TrackRun, e: { clientX: number; clientY: number }, about?: number): number {
  const p = boxPoint(frame, e.clientX, e.clientY);
  if (run.closed && run.length > 0) {
    const anchor = about === undefined ? run.nearest(p).f : about / run.length;
    return run.nearest(p, { open: true, about: anchor }).f * run.length;
  }
  const { f } = run.nearest(p);
  if (f > 0 && f < 1) return f * run.length;
  const beyond = (g: 0 | 1): number => {
    const { point, tangent } = run.at(g);
    return (p.x - point.x) * tangent.x + (p.y - point.y) * tangent.y;
  };
  const before = beyond(0);
  const after = beyond(1);
  // In the gap of a nearly closed run the point lies past both ends, and the end it is read past is the one nearer the
  // last position, so a drag through the gap does not jump the whole run.
  if (about !== undefined && before < 0 && after > 0) {
    return Math.abs(before - about) <= Math.abs(run.length + after - about) ? before : run.length + after;
  }
  return f <= 0 ? Math.min(0, before) : run.length + Math.max(0, after);
}

/** Where along the run the item holding `target` falls: its index among `root`'s items `keyOf` reads a key off, or -1. */
function runIndex(root: HTMLElement, keyOf: RunKeyOf, target: Node, itemsOf?: RunItemsOf): number {
  const items = Array.from(itemsOf ? itemsOf(root) : root.children).filter((child) => keyOf(child) !== null);
  return items.findIndex((item) => item.contains(target));
}
