/** The deps a `<CanvasView>` answers itself rather than passing the surface's through. */
import { useMemo } from 'react';
import type { View } from 'core/viewport/view';
import { useViewAnimation } from 'core/viewport/useViewAnimation';
import { useDecayLoop } from 'core/viewport/useDecayLoop';
import { useViewDepSource } from './deps/view';
import { hitAtOf } from './deps/dispatchSources';
import type { DepRegistry, DepSchema, Dispatcher } from '@weasel-js/routing';
import type { IngestionDep, ViewApi } from 'interactions/actions/depSchema';
import { snapDepIn, type SnapDep } from 'interactions/actions/snapDep';
import { viewportWorldRect, worldPerPxOf } from 'core/viewport/viewportWorldRect';
import type { ViewRect } from './canvasViewProps';

export function useViewOwnDeps(
  camera: () => View,
  setViewFromInput: ViewApi['set'],
  rectNow: () => ViewRect,
  layerIsPainted: (layerId: string) => boolean,
  depRegistryRef: { readonly current: DepRegistry | null },
): { viewApi: ViewApi; ingestionApi: IngestionDep } {
  const channel = useMemo(() => ({ get: camera, set: setViewFromInput }), [camera, setViewFromInput]);
  const cameraRef = useMemo(() => ({ get current() { return camera(); } }), [camera]);
  // Fit Content fits what the scene draws, read off the surface's own view dep. Its `recenter` is left
  // behind: that is the root camera's home, and a consumer's may move the root itself.
  const contentBounds = useMemo(() => () => depRegistryRef.current?.get('rootView')?.contentBounds?.() ?? null, [depRegistryRef]);
  const viewApi = useViewDepSource(
    cameraRef, setViewFromInput, undefined, rectNow, useViewAnimation(channel), useDecayLoop(), layerIsPainted, contentBounds,
  );

  // Paste placement is a camera question, so it is this view's when the paste
  // routed here. The rest of the dep — `resolveSrc`, `svg`, `clipboard`, `handlers` — is
  // the surface's one wiring, read live off the canvas registry.
  const ingestionApi = useMemo<IngestionDep>(() => {
    const base = (): IngestionDep | undefined => depRegistryRef.current?.get('ingestion');
    return {
      viewportWorldRect: () => viewportWorldRect(camera(), rectNow()),
      worldPerPx: () => worldPerPxOf(camera()),
      get resolveSrc() { return base()?.resolveSrc; },
      get svg() { return base()?.svg; },
      get clipboard() { return base()?.clipboard; }, get handlers() { return base()?.handlers; },
    };
  }, [camera, rectNow, depRegistryRef]);

  return { viewApi, ingestionApi };
}

/**
 * The deps a view's dispatcher answers for it, each one object until what it wraps changes, though they are asked for
 * on every event: `own` for a press here, and `snap`, the surface's, told which view casts the gesture.
 */
export function useViewDispatchDeps(
  viewId: string,
  dispatcher: Dispatcher,
  classifyTarget: Parameters<typeof hitAtOf>[0],
  depRegistryRef: { readonly current: DepRegistry | null },
): { own: Pick<DepSchema, 'hitAt' | 'dispatcher'>; snap: () => { snap?: SnapDep } } {
  const own = useMemo(() => ({
    hitAt: hitAtOf(classifyTarget),
    // An Escape here cancels what is in flight here.
    dispatcher: { cancelAll: (reason) => dispatcher.cancelAll(reason) } satisfies DepSchema['dispatcher'],
  }), [classifyTarget, dispatcher]);
  const snap = useMemo(() => {
    let last: { surface: SnapDep; snap: SnapDep } | null = null;
    return () => {
      const surface = depRegistryRef.current?.get('snap');
      if (!surface) return {};
      if (last?.surface !== surface) last = { surface, snap: snapDepIn(surface, viewId) };
      return { snap: last.snap };
    };
  }, [viewId, depRegistryRef]);
  return useMemo(() => ({ own, snap }), [own, snap]);
}
