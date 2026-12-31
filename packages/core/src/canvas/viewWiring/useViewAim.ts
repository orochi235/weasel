/**
 * A `<CanvasView>`'s camera and its aim, whichever of the two the view holds.
 * A camera-held view answers its aim from its camera; an aim-held one derives
 * its camera from the aim, through the same thunk a derived `view` uses.
 */
import { useCallback, useEffect, useLayoutEffect } from 'react';
import { useLatest } from '@weasel-js/react';
import type { Dims } from 'core/layers/render';
import { IDENTITY_VIEW, normalizeView, type View } from 'core/viewport/view';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { viewportWorldRect } from 'core/viewport/viewportWorldRect';
import { aimRectOf, isRectAim, rectAim, toAimRect, viewForAim, type AimRect, type ViewAim } from 'domains/viewports/aim';
import { useCanvasView, type CanvasViewState } from './useCanvasView';
import type { CanvasViewProps, ViewRect } from '../subviews/canvasViewProps';
import type { useViewNesting } from './useViewNesting';
import { UNMEASURED_DIMS, type ViewRegistry } from '../subviews/viewRegistry';

/** `held` carried by the camera move that turns the world rect `from` into `to`: panned and scaled
 *  with it, so the aim keeps its own shape rather than taking the frame's, and flipped as `to` is. */
function carried(held: AimRect, from: Bounds, to: AimRect): AimRect {
  const kx = from.width > 0 ? to.width / from.width : 1;
  const ky = from.height > 0 ? to.height / from.height : 1;
  const rect = {
    x: to.x + (held.x - from.x) * kx,
    y: to.y + (held.y - from.y) * ky,
    width: held.width * kx,
    height: held.height * ky,
  };
  return to.flip ? { ...rect, flip: to.flip } : rect;
}

type Nesting = ReturnType<typeof useViewNesting>;

export function useViewAim(args: {
  props: Pick<CanvasViewProps, 'view' | 'defaultView' | 'onViewChange' | 'viewBounds' | 'aim' | 'onAimChange'>;
  id: string;
  registry: ViewRegistry | null;
  derivedAt: Nesting['derivedAt'];
  rectAt: Nesting['rectAt'];
  rectNow: () => ViewRect;
}): CanvasViewState & {
  held: 'camera' | 'aim';
  aim(): ViewAim;
  setAim(aim: ViewAim): boolean;
  canSetAim(): boolean;
  /** The camera for a frame the caller names. A derived camera is asked for that frame; any other is
   *  the same whatever the surface is doing. */
  cameraAt(outer: View, dims: Dims): View;
} {
  const { props, id, registry, derivedAt, rectAt, rectNow } = args;
  const { view, defaultView, onViewChange, viewBounds, aim: aimProp, onAimChange } = props;
  const held = aimProp !== undefined ? 'aim' : 'camera';
  const derived = held === 'aim' || typeof view === 'function';
  const live = useLatest({ view, onViewChange, aimProp, onAimChange });

  /** The rect an aim-held view holds, for a surface frame: a framed one as the axis-aligned box it is drawn in. */
  const heldAt = useCallback((outer: View, dims: Dims): AimRect | undefined => {
    const a = live.current.aimProp;
    const rect = typeof a === 'function' ? derivedAt(a, outer, dims) : a;
    return rect === undefined ? undefined : toAimRect(rect);
  }, [live, derivedAt]);

  /** The camera derived for a surface frame, or `undefined` for a camera the view keeps. */
  const derivedCamera = useCallback((outer: View, dims: Dims): View | undefined => {
    const rect = heldAt(outer, dims);
    if (rect) return viewForAim(rect, rectAt(outer, dims), 'contain');
    const v = live.current.view;
    return typeof v === 'function' ? normalizeView(derivedAt(v, outer, dims)) : undefined;
  }, [live, heldAt, rectAt, derivedAt]);

  const surfaceFrame = useCallback((): [View, Dims] => {
    const surface = registry?.surface();
    return [surface?.view() ?? IDENTITY_VIEW, surface?.dims() ?? UNMEASURED_DIMS];
  }, [registry]);

  /** A camera write on an aim-held view, reported as the held rect it carries. */
  const reportWrite = useCallback((next: View): void => {
    const frame = surfaceFrame();
    const held = heldAt(...frame);
    const current = derivedCamera(...frame);
    if (!held || !current) return;
    const size = rectAt(...frame);
    live.current.onAimChange?.(carried(held, viewportWorldRect(current, size), aimRectOf(next, size)));
  }, [live, surfaceFrame, heldAt, derivedCamera, rectAt]);

  const state = useCanvasView({
    view: derived ? () => derivedCamera(...surfaceFrame())! : view,
    defaultView,
    onViewChange: held === 'aim'
      ? onAimChange && reportWrite
      : onViewChange,
    viewBounds,
    dims: () => rectNow(),
    requestRedraw: () => registry?.surface()?.requestRedraw(),
    controlledBy: held === 'aim' ? 'aim' : 'view',
  });
  const { getView, setViewFromInput, reclamp, announceDerived } = state;
  useLayoutEffect(() => {
    return derived ? registry?.subscribeFrame(announceDerived) : undefined;
  }, [derived, registry, announceDerived]);
  // A commit can leave the view's rect another size, or its bounds elsewhere, which no write reports.
  useEffect(() => { reclamp(); });

  const aim = useCallback((): ViewAim => {
    const rect = heldAt(...surfaceFrame());
    return rectAim(id, rect ?? aimRectOf(getView(), rectNow()));
  }, [id, heldAt, surfaceFrame, getView, rectNow]);

  const canSetAim = useCallback((): boolean => {
    const { view: v, onViewChange: onView, aimProp: a, onAimChange: report } = live.current;
    return a === undefined ? v === undefined || onView !== undefined : report !== undefined;
  }, [live]);

  const setAim = useCallback((next: ViewAim): boolean => {
    if (!isRectAim(next) || !canSetAim()) return false;
    const { aimProp: a, onAimChange: report } = live.current;
    if (a === undefined) setViewFromInput(viewForAim(next.extent, rectNow(), 'exact'));
    else report?.(next.extent);
    return true;
  }, [live, canSetAim, setViewFromInput, rectNow]);

  const cameraAt = useCallback(
    (outer: View, dims: Dims): View => derivedCamera(outer, dims) ?? getView(),
    [derivedCamera, getView],
  );

  return { ...state, held, aim, setAim, canSetAim, cameraAt };
}
