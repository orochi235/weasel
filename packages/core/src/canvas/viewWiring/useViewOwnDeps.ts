/** The deps a `<CanvasView>` answers itself rather than passing the surface's through. */
import { useMemo } from 'react';
import type { View } from 'core/viewport/view';
import { useViewAnimation } from 'core/viewport/useViewAnimation';
import { useLatest } from '@weasel-js/react';
import { useDecayLoop } from 'core/viewport/useDecayLoop';
import { useViewDepSource } from '../deps/view';
import { hitAtOf } from '../deps/dispatchSources';
import type { DepRegistry, DepSchema, Dispatcher } from '@weasel-js/routing';
import type { IngestionDep, ViewApi } from 'interactions/actions/depTypes/depSchema';
import { snapDepIn, type SnapDep } from 'interactions/actions/depTypes/snapDep';
import { viewportWorldRect, worldPerPxOf } from 'core/viewport/viewportWorldRect';
import type { ViewRect } from '../subviews/canvasViewProps';
import type { ViewRegistration } from '../subviews/viewRegistry';

export function useViewOwnDeps(
  camera: () => View,
  setViewFromInput: ViewApi['set'],
  rectNow: () => ViewRect,
  { layerIsPainted, layerRanks }: Pick<ViewRegistration, 'layerIsPainted' | 'layerRanks'>,
  depRegistryRef: { readonly current: DepRegistry | null },
  canSetAim: ViewRegistration['canSetAim'],
): { viewApi: ViewApi; ingestionApi: IngestionDep } {
  const channel = useMemo(() => ({ get: camera, set: setViewFromInput }), [camera, setViewFromInput]);
  const cameraRef = useMemo(() => ({ get current() { return camera(); } }), [camera]);
  // Fit Content fits what the scene draws, read off the surface's own view dep. Its `recenter` is left
  // behind: that is the root camera's home, and a consumer's may move the root itself.
  const contentBounds = useMemo(() => () => depRegistryRef.current?.get('rootView')?.contentBounds?.() ?? null, [depRegistryRef]);
  const viewApi = useViewDepSource(
    cameraRef, setViewFromInput, undefined, rectNow, useViewAnimation(channel), useDecayLoop(), layerIsPainted, contentBounds, layerRanks, canSetAim,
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

/** `snapDepIn` for `viewId`, answering one object for as long as it is asked about one surface's dep. */
function snapsIn(viewId: string, layerIsPainted: ViewRegistration['layerIsPainted']): (surface: SnapDep) => SnapDep {
  let last: { surface: SnapDep; snap: SnapDep } | null = null;
  return (surface) => {
    if (last?.surface !== surface) last = { surface, snap: snapDepIn(surface, viewId, layerIsPainted) };
    return last.snap;
  };
}

/**
 * A dispatch record's `deps` for the view `viewId`: `own`, those the view brings, and, each replaced by one the view
 * brings, the surface's snap told which view casts the gesture and the view's own `nodeAtPoint` and `worldToClient`. Read on every event, yet each dep stays one object until what
 * it wraps changes.
 */
export function useViewDispatchDeps(
  { viewId, dispatcher, classifyTarget, getDebug, brought, own: { viewApi, ingestionApi }, layerIsPainted, projected, depRegistryRef }: {
    viewId: string;
    dispatcher: Dispatcher;
    classifyTarget: Parameters<typeof hitAtOf>[0];
    getDebug?: () => DepSchema['debug'] | undefined;
    brought: () => Partial<DepSchema> | undefined;
    own: ReturnType<typeof useViewOwnDeps>;
    layerIsPainted: ViewRegistration['layerIsPainted'];
    /** What this view answers through its own camera and layer gate, which deps the view brings replace: a 3D
     *  host's projection wins. */
    projected: Pick<DepSchema, 'nodeAtPoint' | 'worldToClient' | 'colorAt'>;
    depRegistryRef: { readonly current: DepRegistry | null };
  },
): () => Partial<DepSchema> {
  const broughtRef = useLatest(brought);
  const { nodeAtPoint, worldToClient, colorAt } = projected;
  return useMemo(() => {
    const own: Partial<DepSchema> = {
      view: viewApi,
      ingestion: ingestionApi,
      hitAt: hitAtOf(classifyTarget),
      // An Escape here cancels what is in flight here.
      dispatcher: { cancelAll: (reason) => dispatcher.cancelAll(reason) },
    };
    const snapOf = snapsIn(viewId, layerIsPainted);
    return () => {
      const surface = depRegistryRef.current?.get('snap');
      const debug = getDebug?.();
      return { ...(surface ? { snap: snapOf(surface) } : {}), nodeAtPoint, worldToClient, ...(colorAt ? { colorAt } : {}), ...(debug ? { debug } : {}), ...broughtRef.current(), ...own };
    };
  }, [viewId, dispatcher, classifyTarget, viewApi, ingestionApi, layerIsPainted, nodeAtPoint, worldToClient, colorAt, broughtRef, depRegistryRef, getDebug]);
}
