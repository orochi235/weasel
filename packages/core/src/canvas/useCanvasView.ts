/**
 * A camera: held in a ref when uncontrolled, taken from the `view` option when
 * controlled, with one write path and one subscriber list over both.
 * `<SceneCanvas>` makes the one its `<Canvas>` looks through, and each
 * `<CanvasView>` makes its own.
 */
import { useCallback, useLayoutEffect, useRef, type MutableRefObject } from 'react';
import { HOME_VIEW } from 'core/viewport/homeView';
import { useLatest } from '@weasel-js/react';
import { createEmitter, type Emitter } from '@weasel-js/registry';
import type { Dims } from 'core/layers/render';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { clampView } from 'core/viewport/clampView';
import { normalizeView, sameView, type View } from 'core/viewport/view';
import type { Rect } from '@weasel-js/geom';

/** The view props a canvas takes for its camera. */
export interface CameraProps {
  /** Controlled viewport. When supplied, the canvas does not own the value —
   *  the consumer must supply `onViewChange` and re-render with the new
   *  view. Call `stopViewAnimation()` before setting this prop independently during a glide.
   *  See `View` JSDoc for the camera-position convention. */
  view?: View;
  /** Initial viewport for the uncontrolled path. Default `HOME_VIEW`: the origin at scale 1. */
  defaultView?: View;
  /** Fires whenever the viewport changes — in both controlled and
   *  uncontrolled modes. In controlled mode, call `stopViewAnimation()` before making a
   *  separate camera change during a glide. */
  onViewChange?: (next: View) => void;
  /**
   * Optional world-space rect that constrains pan: every write to the view passes through
   * `clampView` first, keeping the visible rect inside `viewBounds`, and so do `defaultView`,
   * a resize of the canvas, and a change of the bounds themselves. An axis where the visible rect
   * is larger than the bounds is centered. Has no effect on `scale`.
   */
  viewBounds?: Rect;
}

/** Bounds read at each write: those a view moving from `from` must stay in,
 *  or `null` for none. */
export type ViewBoundsOf = (from: View, dims: Dims, next: View) => Bounds | null;

/** Inputs to {@link useCanvasView}: the camera's view props and what a write
 *  needs from whatever the camera looks through. */
export interface CanvasViewOptions {
  /** Supplied, the camera is controlled. A thunk is a camera derived from
   *  something else, read fresh at every {@link CanvasViewState.getView}. */
  view: View | (() => View) | undefined;
  defaultView: View | undefined;
  onViewChange: ((next: View) => void) | undefined;
  /** Hears every write as it is taken, before `onViewChange`, whether or not anything handles it: the owner's
   *  own feed (a glide's interrupt), kept apart from the consumer's handler so the camera can tell whether
   *  a controlled write goes anywhere. */
  onWrite?: (next: View) => void;
  viewBounds: Bounds | ViewBoundsOf | undefined;
  /** The size the camera looks through, which `viewBounds` clamps against. */
  dims: () => Dims;
  requestRedraw: () => void;
  /** The prop a controlled camera answers to, which a warning names. Default `'view'`. */
  controlledBy?: 'view' | 'aim';
}

/** What `useCanvasView` hands back. The owner decides when in a commit
 *  the two controlled steps run, since they have to sit among its own effects. */
export interface CanvasViewState {
  /** The view in effect. Written by a write when uncontrolled and by
   *  `adoptControlled` when controlled. A camera derived by a thunk is not
   *  kept here: read `getView`. */
  viewRef: MutableRefObject<View>;
  /** This render's controlled view, absent when the camera is uncontrolled or
   *  derived. A new object every render, so compare its numbers. */
  controlled: View | undefined;
  /** The imperative write. Controlled, it is forwarded to `onViewChange`
   *  instead of applied, and says so once per mount. */
  setView: (next: View | ((current: View) => View)) => void;
  /** The write input makes. Controlled, forwarding it to `onViewChange` is how
   *  the owner hears of a pan at all, so nothing is warned. */
  setViewFromInput: (next: View) => void;
  getView: () => View;
  subscribeView: (fn: (v: View) => void) => () => void;
  /** Take this render's controlled view into `viewRef`. Call from an insertion effect. */
  adoptControlled: () => void;
  /** Tell subscribers of a controlled view that moved since the last call.
   *  A controlled view reaches the ref with no write, so this is where they
   *  hear of it. Call from a layout effect. */
  announceControlled: () => void;
  /** Announce a changed derived camera after a surface paint. */
  announceDerived: () => void;
  /** Drop every subscriber, on unmount. */
  clearSubscribers: () => void;
  /** Whether a write goes anywhere: `false` while the camera is controlled or derived with no `onViewChange`.
   *  Read live. */
  writable: () => boolean;
  /** Bring the view back inside `viewBounds` at the size the camera now looks
   *  through, as an input write would, when that size or the bounds' numbers
   *  differ from those it last clamped for: bounds hold the visible rect, which
   *  a resize or new bounds move with no write. Cheap otherwise, so call it
   *  after every commit. A controlled or derived camera forwards the clamped
   *  view to `onViewChange`, and without one does nothing. Function bounds
   *  (`'content'`) always hold what the view shows, so they are left alone. */
  reclamp: () => void;
}


export function useCanvasView(opts: CanvasViewOptions): CanvasViewState {
  const { view: viewProp, defaultView, onViewChange, viewBounds, dims, requestRedraw } = opts;
  const derived = typeof viewProp === 'function' ? viewProp : undefined;
  const controlledView = viewProp === undefined || derived ? undefined : normalizeView(viewProp as View);
  // The uncontrolled view lives in a ref, not `useState`, so a camera moving
  // at 60 Hz costs no React render; DOM that mirrors it subscribes instead.
  const viewRef = useRef<View>(controlledView ?? normalizeView(defaultView ?? HOME_VIEW));
  const live = useLatest({
    controlled: viewProp !== undefined, derived, onViewChange, onWrite: opts.onWrite, viewBounds, dims, requestRedraw,
    by: opts.controlledBy ?? 'view',
  });
  const controlledWarnedRef = useRef(false);

  const getView = useCallback((): View => {
    const thunk = live.current.derived;
    return thunk ? normalizeView(thunk()) : viewRef.current;
  }, [live]);

  const { listenersRef, lastObservedRef, emitView, clearSubscribers } = useCameraSubscribers();
  const write = useCallback((next: View, imperative: boolean): void => {
    const {
      controlled, derived, onViewChange: forward, onWrite: tap, viewBounds: bounds, dims: size, requestRedraw: redraw,
    } = live.current;
    const valid = normalizeView(next);
    const reach = typeof bounds === 'function' ? bounds(getView(), size(), valid) : bounds;
    const clamped = reach ? clampView(valid, reach, size()) : valid;
    if (controlled) {
      // The prop is the authority; writing the ref would put pixels and props
      // out of step with nothing to reconcile them.
      if (imperative && !controlledWarnedRef.current) {
        controlledWarnedRef.current = true;
        const [prop, cb] = live.current.by === 'aim' ? ['aim', 'onAimChange'] : ['view', 'onViewChange'];
        console.warn(forward
          ? `[weasel] setView not applied locally: this canvas is controlled by its \`${prop}\` prop. The value was forwarded to \`${cb}\` — update the prop from there, or drop it to take the imperative path.`
          : `[weasel] setView ignored: this canvas is controlled by its \`${prop}\` prop and has no \`${cb}\`, so the value has nowhere to go. Update the prop, or drop it to take the imperative path.`);
      }
      tap?.(clamped);
      forward?.(clamped);
      // A derived camera has no prop to change, so nothing else repaints it.
      if (derived) redraw();
      return;
    }
    viewRef.current = clamped;
    emitView(clamped);
    tap?.(clamped);
    forward?.(clamped);
    redraw();
  }, [live, getView, emitView]);

  const setView = useCallback((next: View | ((current: View) => View)) => {
    write(typeof next === 'function' ? next(getView()) : next, true);
  }, [write, getView]);
  const setViewFromInput = useCallback((next: View) => { write(next, false); }, [write]);

  const subscribeView = useCallback((fn: (v: View) => void) => {
    if (listenersRef.current.size === 0) lastObservedRef.current = snapshotView(getView());
    return listenersRef.current.subscribe(fn);
  }, [getView, listenersRef, lastObservedRef]);

  const announceDerived = useCallback(() => {
    if (listenersRef.current.size === 0) return;
    const next = getView();
    const last = lastObservedRef.current;
    if (!last || !sameView(last, next)) emitView(next);
  }, [getView, emitView, listenersRef, lastObservedRef]);

  const controlledMovedRef = useRef(false);
  // A closure over this render's prop, not a ref read: the owner calls it
  // from the same render's insertion effect.
  const adoptControlled = (): void => {
    if (!controlledView) return;
    controlledMovedRef.current ||= !sameView(viewRef.current, controlledView);
    viewRef.current = controlledView;
  };
  const announceControlled = useCallback(() => {
    if (!controlledMovedRef.current) return;
    controlledMovedRef.current = false;
    emitView(viewRef.current);
  }, [emitView]);
  const writable = useCallback(
    (): boolean => !live.current.controlled || live.current.onViewChange !== undefined,
    [live],
  );

  /** The size and bounds the view was last clamped for; null while there was nothing to clamp for. */
  const clampedForRef = useRef<string | null>(null);
  const reclamp = useCallback(() => {
    const { viewBounds: bounds, dims: size } = live.current;
    if (!bounds || typeof bounds === 'function' || !writable()) {
      clampedForRef.current = null;
      return;
    }
    const dims = size();
    if (!(dims.width > 0 && dims.height > 0)) {
      clampedForRef.current = null;
      return;
    }
    // By numbers: a consumer passes an inline rect, a new object every render.
    const key = `${dims.width},${dims.height},${bounds.x},${bounds.y},${bounds.width},${bounds.height},${bounds.rotation ?? 0},${String(bounds.transform ?? '')}`;
    if (key === clampedForRef.current) return;
    clampedForRef.current = key;
    const view = getView();
    if (!sameView(clampView(view, bounds, dims), view)) write(view, false);
  }, [live, getView, write, writable]);

  return {
    viewRef, controlled: controlledView, setView, setViewFromInput, getView, subscribeView,
    adoptControlled, announceControlled, announceDerived, clearSubscribers, reclamp, writable,
  };
}

function useCameraSubscribers() {
  const listenersRef = useRef<Emitter<[View]>>(createEmitter());
  const lastObservedRef = useRef<View | null>(null);
  const emitView = useCallback((view: View) => {
    if (listenersRef.current.size === 0) return;
    lastObservedRef.current = snapshotView(view);
    listenersRef.current.emit(view);
  }, []);
  const clearSubscribers = useCallback(() => {
    listenersRef.current = createEmitter();
    lastObservedRef.current = null;
  }, []);
  return { listenersRef, lastObservedRef, emitView, clearSubscribers };
}

function snapshotView(view: View): View {
  return { x: view.x, y: view.y, scale: { ...view.scale } };
}

/** Run a camera's `reclamp` after every commit, which clamps when the size it looks through or its bounds changed.
 *  Call after whatever its `dims` reads through is current for the commit. */
export function useReclamp(reclamp: () => void): void {
  useLayoutEffect(() => { reclamp(); });
}
