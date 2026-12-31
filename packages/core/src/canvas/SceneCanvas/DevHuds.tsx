/**
 * `<SceneCanvas>`'s dev HUDs: the cursor readout, the pick list, and the
 * modality panel, each a fixed-position widget pinned to the canvas.
 */
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useLatest } from '@weasel-js/react';
import type { View } from 'core/viewport/view';
import type { WorldPoint } from '@weasel-js/routing';
import type { DebugFlags } from '../../debug/types';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { useOptionalViewRegistry } from '../subviews/viewRegistry';
import { worldPointAt } from './worldPointAt';
import { CursorCoordsHud } from '../hud/CursorCoordsHud';
import { ModalityHud } from '../hud/ModalityHud';
import { PickHud } from '../hud/PickHud';

export interface DevHudsProps {
  cursorCoords: boolean | undefined;
  pick: boolean | undefined;
  /** `true` leaves the mode line at `—`; an object supplies the mode id. */
  modality: boolean | { modeId?: string } | undefined;
  /** The element input comes from. */
  canvasRef: RefObject<HTMLElement | null>;
  /** Read for the canvas's own client→world conversion, so a readout agrees
   *  with a pick. A point over a declared view converts through that view. */
  canvasApiRef: RefObject<Pick<CanvasExtensionApi, 'clientToWorld'> | null>;
  /** Under `paintInto`, the caller's input element, `null` until it arrives;
   *  `undefined` when the canvas renders its own. Each HUD of a detached
   *  canvas pins to the input element itself, not to its parent, which every
   *  pane of the shared surface sits in. */
  detachedInput: HTMLElement | null | undefined;
  viewRef: RefObject<View>;
  /** Every id a press routed to `viewId`'s view (the surface's, `null`) lands on at `world`. */
  pickEvery: (world: WorldPoint, viewId: string | null) => readonly string[];
  /** The id a bare click at this point, in `viewId`'s view, would select. */
  pickBest: (world: WorldPoint, viewId: string | null) => string | null;
  /** The scene's version, so the pick list follows an edit under a still pointer. */
  version: () => unknown;
}

export function DevHuds(props: DevHudsProps) {
  const { cursorCoords, pick, modality, canvasRef, canvasApiRef, detachedInput, viewRef } = props;
  const registry = useOptionalViewRegistry();
  const subscribeFrame = registry?.subscribeFrame;
  // The view the last converted point landed in, which the pick HUD's picks
  // then ask about: it converts a point and picks at it in one handler.
  const viewIdRef = useRef<string | null>(null);
  const toWorld = useCallback(
    (clientX: number, clientY: number): [number, number] | null => {
      const api = canvasApiRef.current;
      if (!api) {
        viewIdRef.current = null;
        return [clientX, clientY];
      }
      const target = registry?.resolver.at(null, clientX, clientY);
      viewIdRef.current = target?.id ?? null;
      return worldPointAt(api, target, clientX, clientY);
    },
    [canvasApiRef, registry],
  );
  // The pick HUD installs its pointer listener again whenever a picker's
  // identity changes, so it gets two that never do.
  const pickersRef = useLatest({ pickEvery: props.pickEvery, pickBest: props.pickBest });
  const pickEvery = useCallback(
    (world: WorldPoint): readonly string[] => pickersRef.current.pickEvery(world, viewIdRef.current),
    [pickersRef],
  );
  const pickBest = useCallback(
    (world: WorldPoint): string | null => pickersRef.current.pickBest(world, viewIdRef.current),
    [pickersRef],
  );

  const painted = useRef(0);
  useEffect(() => {
    if (!pick || detachedInput === null) return;
    return subscribeFrame?.(() => { painted.current++; });
  }, [pick, detachedInput, subscribeFrame]);

  const pickVersion = useRef<{ scene: unknown; paint: number; viewId: string | null } | null>(null);
  const version = () => {
    const scene = props.version();
    const paint = painted.current;
    const viewId = viewIdRef.current;
    const last = pickVersion.current;
    if (last && last.scene === scene && last.paint === paint && last.viewId === viewId) return last;
    return (pickVersion.current = { scene, paint, viewId });
  };

  // `useHostAnchor` resolves its host on mount and again only when the panel
  // or the window moves, so a HUD mounted against a null host would latch off.
  if (detachedInput === null) return null;

  const anchor = detachedInput ? { anchorRef: canvasRef } : {};
  return (
    <>
      {cursorCoords && (
        <CursorCoordsHud canvasRef={canvasRef} {...anchor} viewRef={viewRef} toWorld={toWorld} {...(subscribeFrame ? { subscribeFrame } : {})} />
      )}
      {pick && (
        <PickHud
          canvasRef={canvasRef}
          {...anchor}
          viewRef={viewRef}
          toWorld={toWorld}
          pickEvery={pickEvery}
          pickBest={pickBest}
          version={version}
        />
      )}
      {modality && (
        <ModalityHud
          canvasRef={canvasRef}
          {...anchor}
          modeId={typeof modality === 'object' ? modality.modeId : undefined}
        />
      )}
    </>
  );
}

/** `<SceneCanvas debug>` minus the flag only SceneCanvas reads. */
export function canvasDebug(debug: (DebugFlags & { slops?: boolean }) | false): DebugFlags | false {
  if (debug === false) return false;
  const { slops: _slops, ...rest } = debug;
  return rest;
}
