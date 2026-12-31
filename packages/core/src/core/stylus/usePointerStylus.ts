import { useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { useLatest } from '@weasel-js/react';
import { after } from '@weasel-js/registry';
import { getStylusData, type StylusData } from './stylus';

/** State exposed by `usePointerStylus` — the most recent stylus snapshot
 *  plus a `hovering` flag. */
export interface PointerStylusState extends StylusData {
  /** True while any eligible pointer is over the target element, or over the
   *  page's root element when there is no target. iPad Safari reports Apple
   *  Pencil hover even while the pen is near the glass without contact. */
  hovering: boolean;
}

const IDLE: PointerStylusState = {
  pressure: 0,
  tiltX: 0,
  tiltY: 0,
  altitudeAngle: undefined,
  azimuthAngle: undefined,
  twist: 0,
  pointerType: '',
  isStylus: false,
  hovering: false,
};

/** Options for `usePointerStylus`. */
export interface UsePointerStylusOptions {
  /** Throttle re-renders to ≈this many state updates per second. The latest
   *  sample is always kept; intermediates are dropped. Default 60. Set to
   *  `Infinity` (or 0) to emit every move. */
  maxFps?: number;
  /** When true, only emit updates while `pointerType === 'pen'`. Default
   *  false. */
  stylusOnly?: boolean;
}

/**
 * Subscribe to pointer events on a target element (defaults to `window`)
 * and expose the most recent stylus snapshot. A ref target is read after
 * every commit: the hook listens to nothing while the ref is empty, or
 * while `target` is `null`, and moves to whatever element it names next,
 * with `hovering` false until the new one is entered.
 *
 * The hook does NOT consume pointerdown / pointerup — leave gesture handling
 * to the dispatcher. Re-renders are throttled by default (`maxFps`); pass
 * `maxFps: Infinity` to get every sample.
 */
export function usePointerStylus(
  target?: RefObject<Element | null> | Element | null,
  options: UsePointerStylusOptions = {},
): PointerStylusState {
  const { maxFps = 60, stylusOnly = false } = options;
  const [state, setState] = useState<PointerStylusState>(IDLE);
  // Track the last commit time to throttle. A ref avoids re-creating the
  // listener every render and avoids stale-closure read of an outer `let`.
  const lastCommit = useRef(-Infinity);
  const optsRef = useLatest({ maxFps, stylusOnly });

  // Bound after every commit rather than in an effect keyed on `target`: a ref's element is
  // not a dependency React can see change.
  const bound = useRef<({ el: EventTarget } & ReturnType<typeof listen>) | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- binds listeners, and sets state only on a rebind; runs per commit by design
  useEffect(() => {
    // A ref by its shape: `instanceof` misses an element from another window, such as a popout's.
    const el: EventTarget | null = target === undefined ? window : target === null ? null : 'current' in target ? target.current : target;
    if ((bound.current?.el ?? null) === el) return;
    if (bound.current) {
      bound.current.off();
      // The old target's `pointerleave` is no longer heard.
      setState((prev) => (prev.hovering ? { ...prev, hovering: false } : prev));
    }
    bound.current = el ? { el, ...listen(el, setState, lastCommit, optsRef) } : null;
  });
  useEffect(() => { bound.current?.syncHover(); }, [stylusOnly]);
  useEffect(() => () => {
    bound.current?.off();
    bound.current = null;
  }, []);

  return state;
}

function listen(
  el: EventTarget,
  setState: Dispatch<SetStateAction<PointerStylusState>>,
  lastCommit: { current: number },
  opts: { readonly current: Required<UsePointerStylusOptions> },
) {
  // `pointerenter`/`pointerleave` go to elements and never bubble, so `window` hears neither.
  const hoverEl: EventTarget = el === window ? document.documentElement : el;

  let cancelTrailing = (): void => {};
  const commit = (sample: StylusData, now: number) => {
    cancelTrailing();
    lastCommit.current = now;
    setState((prev) => ({ ...sample, hovering: prev.hovering }));
  };
  const onMove = (raw: Event) => {
    const e = raw as PointerEvent;
    const { maxFps, stylusOnly } = opts.current;
    if (stylusOnly && e.pointerType !== 'pen') return;
    const now = performance.now();
    const minGap = maxFps > 0 && Number.isFinite(maxFps) ? 1000 / maxFps : 0;
    const sample = getStylusData(e);
    const wait = minGap - (now - lastCommit.current);
    if (minGap > 0 && wait > 0) {
      cancelTrailing();
      cancelTrailing = after(wait, () => {
        if (!opts.current.stylusOnly || sample.isStylus) commit(sample, performance.now());
      });
      return;
    }
    commit(sample, now);
  };
  const pens = new Set<number>();
  const others = new Set<number>();
  const syncHover = () => {
    const hovering = pens.size > 0 || (!opts.current.stylusOnly && others.size > 0);
    setState((prev) => prev.hovering === hovering ? prev : { ...prev, hovering });
  };
  const onEnter = (raw: Event) => {
    const { pointerId, pointerType } = raw as PointerEvent;
    (pointerType === 'pen' ? pens : others).add(pointerId);
    syncHover();
  };
  const onLeave = (raw: Event) => {
    const { pointerId, pointerType } = raw as PointerEvent;
    (pointerType === 'pen' ? pens : others).delete(pointerId);
    syncHover();
  };

  el.addEventListener('pointermove', onMove);
  hoverEl.addEventListener('pointerenter', onEnter);
  hoverEl.addEventListener('pointerleave', onLeave);
  return {
    syncHover,
    off() {
      el.removeEventListener('pointermove', onMove);
      hoverEl.removeEventListener('pointerenter', onEnter);
      hoverEl.removeEventListener('pointerleave', onLeave);
      cancelTrailing();
    },
  };
}
