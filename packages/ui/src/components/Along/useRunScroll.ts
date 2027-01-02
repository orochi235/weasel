import { useLayoutEffect, useMemo, useRef, useState, type FocusEvent as ReactFocusEvent, type RefObject } from 'react';
import { swallowNextClick, type ControlDrag } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import { modHeld, DRAG_THRESHOLD_PX } from '@weasel-js/gestures';
import { clamp, lerp, type TrackRun } from '@weasel-js/geom';
import { wheelPixels } from '@weasel-js/ui-input';
import { useKitSetting, useLatest, useListenOn, usePrefersReducedMotion, useVisibleRaf } from '@weasel-js/react';
import { activeNear } from '../../focusNear';
import { holdPointer } from '../../holdPointer';
import { boxPoint } from './boxPoint';
import { followRunPointer } from './followRunPointer';
import { screenDirection } from './rowRun';
import type { RunItemsOf, RunKeyOf } from './useItemLengths';

/** Ms over which a glide closes all but 1/e of the way to its target. */
export const GLIDE_MS = 60;

/** Px from its target at which a glide lands on it. */
const LAND = 0.25;

/** The attribute a scrolling row's root carries, which `useRunRow` sets through its `rootProps`. */
export const SCROLLS = 'data-scrolls';

const NO_DRAGS: readonly ControlDrag[] = [];

export interface RunPlacement {
  center: number;
  length: number;
  past: 'extend' | 'hold';
}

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
  placements: ReadonlyMap<string, RunPlacement>;
  /** Whether a press with Cmd, or Ctrl off Apple platforms, is left to a reorder rather than scrolling the run. */
  modReorders?: boolean;
  /** Whether a press on `target` is its own to drag, so the run does not scroll from it. Default: none is. */
  ownsPress?: (target: Element) => boolean;
  /** Drags on the root offered a press ahead of the scroll, in one list with it, so the scroll has a press only once
   *  each of them leaves it. Default: none. */
  drags?: readonly ControlDrag[];
}

/** A curved run's offset along itself, and the handler its root takes so focus moves it. */
export interface RunScroll {
  offset: number;
  onFocusCapture: (e: ReactFocusEvent) => void;
  /** Scrolls the item holding `target` into view, as focus reaching it does. */
  reveal: (target: Node) => void;
}

/**
 * The offset a curved run's items are laid back by along its run when they run past its end: moved by the wheel
 * (a sideways one the way it swipes across the screen), by a drag along the run once it travels the `gestures.dragPx`
 * kit setting, and by focus reaching an item past either end. A press an item takes for a drag of its own does not
 * scroll it, nor, with `modReorders`, one with Cmd (Ctrl off Apple platforms), which is left to a reorder.
 * A run whose items fit keeps offset 0 and ignores all three. The wheel and focus glide to where they send the run
 * over about {@link GLIDE_MS} ms, so items slide rather than jump; a drag follows the pointer, and a reader who
 * prefers reduced motion gets every move at once.
 */
export function useRunScroll({ root, keyOf, itemsOf, frame, run, total, placements, modReorders = false, ownsPress, drags: lead = NO_DRAGS }: RunScrollArgs): RunScroll {
  const max = run.length > 0 ? Math.max(0, total - run.length) : 0;
  const [shown, setShown] = useState(0);
  const offset = clamp(shown, 0, max);
  const dragPx = useKitSetting('gestures.dragPx');
  const latest = useLatest({ max, offset, run, total, placements, keyOf, itemsOf, modReorders, ownsPress, dragPx });
  const still = usePrefersReducedMotion();
  // Where the handlers last sent the run, ahead of the render it asks for, so two wheel events in one frame both count.
  const moved = useRef(0);
  // Where the run is drawn mid-glide, and the frame time the glide last stepped from.
  const drawn = useRef(0);
  const last = useRef<number | null>(null);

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
    const immediate = how === 'jump' || still;
    const changed = to !== (immediate ? drawn.current : now());
    if (!immediate && !changed) return false;
    moved.current = to;
    if (immediate) {
      glide.cancel();
      last.current = null;
      if (changed) show(to);
    } else glide.request();
    return changed;
  };
  const wheel = useLatest((e: WheelEvent): void => {
    // A trackpad pinch arrives as a Ctrl+wheel, and is the browser's zoom; a claimed wheel was taken by a row nested in
    // this one.
    if (e.ctrlKey || e.defaultPrevented) return;
    const page = latest.current.run.length;
    const px = wheelPixels(e, { x: page, y: page });
    // A sideways swipe follows the screen, as the arrow keys do, so it runs a run that reads right to left backward.
    const sideways = screenDirection(latest.current.run, frame?.current) === 'rtl' ? -px.x : px.x;
    const delta = Math.abs(px.y) >= Math.abs(px.x) ? px.y : sideways;
    if (scrollTo(now() + delta)) e.preventDefault();
  });

  useListenOn(root, max > 0 ? (el) => {
    const onWheel = (e: WheelEvent): void => wheel.current(e);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  } : null);

  const host = useLatest<ScrollDragHost>({ root, frame, now: () => latest.current, stop: () => { scrollTo(drawn.current, 'jump'); return now(); }, scrollTo: (to) => { scrollTo(to, 'jump'); } });
  const [scrolls] = useState((): ControlDrag => scrollDrag(() => host.current));
  const canScroll = max > 0;
  const drags = useMemo(() => (canScroll ? [...lead, scrolls] : lead), [lead, canScroll, scrolls]);
  useControlDrags(root, drags);

  const pending = useRef<Node | null>(null);
  const previous = useRef<typeof latest.current | null>(null);
  const reveal = (target: Node): void => {
    const el = root.current;
    const { max: most, offset: placed, run: along, placements: where, keyOf: keyed, itemsOf: found } = latest.current;
    if (el === null) return;
    const key = runKeyAt(el, keyed, target, found);
    if (key === null) return;
    const spot = where.get(key);
    if (spot === undefined) {
      pending.current = target;
      return;
    }
    if (most <= 0) return;
    // Committed placements lag a glide or a move that has yet to render.
    const targetOffset = now();
    const travel = revealTravel(spot, placed - targetOffset, along.length);
    if (travel !== 0) scrollTo(targetOffset + travel);
  };

  useLayoutEffect(() => {
    const target = pending.current;
    pending.current = null;
    const before = previous.current;
    previous.current = latest.current;
    const el = root.current;
    if (el === null) return;
    const rangeChanged = before !== null && (before.run.length !== run.length || before.total !== total);
    if (target === null && !rangeChanged) return;
    const focused = activeNear(el);
    if (focused === null) return;
    if (target === focused) {
      reveal(focused);
      return;
    }
    if (max > 0 && rangeChanged && wasFullyOnRun(before, runKeyAt(el, keyOf, focused, itemsOf))) reveal(focused);
  });

  return { offset, onFocusCapture: (e) => reveal(e.target as Node), reveal };
}

function revealTravel(spot: RunPlacement, shift: number, length: number): number {
  const half = spot.length / 2;
  const center = spot.center + shift;
  const lo = center - half;
  const hi = center + half;
  if (spot.length > length) {
    if (lo > 0) return lo;
    if (hi < length) return hi - length;
  } else {
    if (lo < 0) return lo;
    if (hi > length) return hi - length;
  }
  return 0;
}

function wasFullyOnRun(before: Pick<RunScrollArgs, 'placements' | 'run'> | null, key: string | null): boolean {
  if (before === null || key === null) return false;
  const spot = before.placements.get(key);
  if (spot === undefined) return false;
  const half = spot.length / 2;
  return spot.center - half >= 0 && spot.center + half <= before.run.length;
}

/** What a run's drag works with, as last rendered. */
interface ScrollDragHost {
  root: RefObject<HTMLElement | null>;
  frame: RunScrollArgs['frame'];
  now(): Pick<RunScrollArgs, 'run' | 'modReorders' | 'ownsPress' | 'keyOf' | 'itemsOf'> & { max: number; dragPx: number | undefined };
  /** Stops a glide where it is drawn, and answers the offset there. */
  stop(): number;
  scrollTo(offset: number): void;
}

/** The drag that scrolls a run. Its threshold is travel along the run, not across the screen. */
function scrollDrag(host: () => ScrollDragHost): ControlDrag {
  // The press that has the run. A later one takes it over, and the one before hears nothing more.
  let holder: object | null = null;
  return {
    id: 'run.scroll',
    label: 'Scroll',
    opens: 'press',
    begin({ element, at: press, event }) {
      const { root, frame, now, stop } = host();
      const el = root.current;
      const { max, run, modReorders, ownsPress, keyOf, itemsOf } = now();
      if (max <= 0 || el === null || (modReorders && modHeld(event)) || ownsPress?.(element)) return null;
      const nested = element.closest(`[${SCROLLS}]`);
      if (nested !== null && nested !== el && el.contains(nested)) return null;
      if (!frame?.current?.contains(element) && runKeyAt(el, keyOf, element, itemsOf) === null) return null;
      const mine = {};
      holder = mine;
      const travelOf = createTravelReader(frame?.current ?? el, run, client(press));
      // A press stops a glide where it is drawn, so a drag carries the items from there rather than from its target.
      const from = stop();
      // Set once the press has traveled far enough along the run to scroll it.
      let anchor = from;
      let letGo: (() => void) | null = null;
      const follow = (to: { x: number; y: number }): void => {
        if (holder !== mine) return;
        const live = host();
        const travel = travelOf(client(to), live.now().run);
        if (Math.abs(travel) >= (live.now().dragPx ?? DRAG_THRESHOLD_PX)) {
          // Once it is a drag the root takes the pointer, so the release lands off the item and its press cancels.
          letGo ??= holdPointer(el, event.pointerId);
        }
        if (letGo) {
          const offset = clamp(anchor - travel, 0, live.now().max);
          anchor = offset + travel;
          live.scrollTo(offset);
        }
      };
      return {
        move: follow,
        live: () => host().now().max > 0 && host().root.current === el,
        end(_, release, why) {
          if (release?.moved && why === 'release') follow(release.at);
          letGo?.();
          if (holder !== mine) return;
          holder = null;
          if (!letGo) return;
          if (release) swallowNextClick(el.ownerDocument, { pointerId: event.pointerId });
          else if (why === 'escape') host().scrollTo(from);
        },
      };
    },
  };
}

const client = (p: { x: number; y: number }): { clientX: number; clientY: number } => ({ clientX: p.x, clientY: p.y });

/**
 * How far a drag pressed at `press` has traveled along the run, read move by move. A run that changes under the drag
 * carries the travel so far over, measured on from where the pointer last was on the new run. Where the pointer maps
 * nowhere, as while a transform flattens the run, the travel stays where it was.
 */
export function createTravelReader(across: Element, run: TrackRun, press: { clientX: number; clientY: number }): (ev: { clientX: number; clientY: number }, along: TrackRun) => number {
  let base = run;
  let at = continuousPositionAt(across, base, press);
  let travel = 0;
  let last = press;
  return (ev, along) => {
    if (at === null || along !== base) {
      at = continuousPositionAt(across, along, last);
      if (at === null) {
        last = ev;
        return travel;
      }
      base = along;
    }
    let next: number | null;
    if (along.kind === 'path' && along.length > 0) {
      const from = boxPoint(across, last.clientX, last.clientY);
      const to = boxPoint(across, ev.clientX, ev.clientY);
      next = from === null || to === null ? null : followRunPointer(along, from, to, at);
    } else next = continuousPositionAt(across, along, ev, at);
    if (next === null) return travel;
    travel += next - at;
    last = ev;
    at = next;
    return travel;
  };
}

/** {@link positionAt}, an open run read past either end where that is nearer `about`, which defaults to its answer. */
function continuousPositionAt(frame: Element, run: TrackRun, ev: { clientX: number; clientY: number }, near?: number): number | null {
  const about = near ?? positionAt(frame, run, ev);
  const p = boxPoint(frame, ev.clientX, ev.clientY);
  if (p === null || about === null) return null;
  if (run.length <= 0 || run.closed) return positionAt(frame, run, ev, about);
  if (run.kind === 'arc' || run.kind === 'ellipse') {
    return run.nearest(p, { open: true, about: about / run.length }).f * run.length;
  }
  let closest = positionAt(frame, run, ev, about) ?? about;
  for (const end of [0, 1]) {
    const { point, tangent } = run.at(end);
    const past = (p.x - point.x) * tangent.x + (p.y - point.y) * tangent.y;
    if (end === 0 ? past >= 0 : past <= 0) continue;
    const candidate = end * run.length + past;
    if (Math.abs(candidate - about) < Math.abs(closest - about)) closest = candidate;
  }
  return closest;
}

/**
 * How far along `run` the pointer is, in px, `run`'s coordinates being the box `frame` fills: past either end, carried
 * on along the end's tangent, so a drag that leaves the run keeps scrolling it. On a closed run it is unwrapped about
 * `about`, the last position a drag read, so a drag across the seam carries on past it; on an open one, a point past
 * both ends is read past the end nearer `about`. Null while a transform flattens `frame`.
 */
export function positionAt(frame: Element, run: TrackRun, e: { clientX: number; clientY: number }, about?: number): number | null {
  const p = boxPoint(frame, e.clientX, e.clientY);
  if (p === null) return null;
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

/** The key of the row item holding the target, if any. */
function runKeyAt(root: HTMLElement, keyOf: RunKeyOf, target: Node, itemsOf?: RunItemsOf): string | null {
  for (const item of itemsOf ? itemsOf(root) : root.children) {
    if (!item.contains(target)) continue;
    const key = keyOf(item);
    if (key !== null) return key;
  }
  return null;
}
