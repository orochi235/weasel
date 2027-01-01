/**
 * `useSnapDepSource` — wires the `snap` dep whose `begin` every snapping
 * gesture runs: a session over the snap sources `session` names, writing its
 * marks to the outcome store this hook returns.
 */
import { debugInView } from '../../debug/debugViews';
import { useMemo } from 'react';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import { useKitSettings, useLatest } from '@weasel-js/react';
import { useOptionalViewRegistry } from 'canvas/subviews/viewRegistry';
import type { DebugSink } from '@weasel-js/routing';
import type { SnapBegin, SnapDep } from 'interactions/actions/depTypes/snapDep';
import type { View } from 'core/viewport/view';
import type { ViewApi } from 'interactions/actions/depTypes/depSchema';
import type { LodDrawn } from 'canvas/lod/lodState';
import type { Scene } from 'core/scene/types';
import type { DrawnBoxes } from 'interactions/actions/targets/drawnBoxes';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { OriginProjection } from 'interactions/gestures/shared/originProjection';
import type { SnapOutcomeStore } from 'domains/snap/outcomeStore';
import type { SnapSourceRegistry } from 'domains/snap/registry';
import { assertSnapSourceIds, sourcesForRequest } from 'domains/snap/gather';
import { createSceneSession2d } from 'domains/snap/sceneSession2d';
import { DEFAULT_SNAP_PX } from 'domains/snap/session2d';
import type { SnapReadoutDep } from 'domains/snap/readoutDep';
import { rotationSnapSource } from 'domains/snap/rotationSource';
import { pathSnapSource } from 'domains/paths/pathSnap/pathSnapSource';
import type { SnapAnchors, SnapSource } from 'domains/snap/types';

/** What `begin` reads: the scene its probes come from and the sources it asks. */
export interface SnapSessionSources {
  scene: Scene<unknown, string, unknown>;
  /** The boxes the subject is drawn with, read when a session begins, through `view`: the camera of the view the
   *  gesture runs in, or undefined for the canvas's own. A screen-sized stroke is measured at that view's scale. */
  boxes: (view?: ViewApi) => DrawnBoxes;
  /** `<SceneCanvas snap.sources>`, then the presets' `snapSources`. */
  sources: readonly SnapSource[];
  /** Sources `useSnapSource` adds, after `sources`. */
  registry?: SnapSourceRegistry;
  /** Whether anything snaps. `false` runs every frame as though `snap.suspend`
   *  were held, read frame by frame. Default `true`. */
  enabled?: boolean;
  /** Ids of the canvas's default sources to leave out. */
  omit?: readonly string[];
  /** Overrides the kit setting `targets.snapPx`. */
  reachPx?: number;
  /** How a node's rotation is read, for angle targets. */
  poseDescriptor?: PoseDescriptor<unknown>;
  /** How a pose's origin is read, for the `origin` probe. */
  originProjection?: OriginProjection<unknown>;
  /** Each node's snap anchors, for the `anchor` probes of a move. */
  anchors?: SnapAnchors;
  /** What the view `viewId` names, the canvas's own for none, draws each node as, read each frame. */
  lod?: (viewId: string | null) => LodDrawn | undefined;
  layerIsPainted?: SnapBegin['layerIsPainted'];
  /** The canvas's debug sink, read when a session begins: each frame's
   *  candidates are recorded into it. */
  debug?: () => DebugSink | null | undefined;
}

/** The sources every canvas asks after its own, unless `omit` names one:
 *  quarter turns and other nodes' angles for a rotate, and other nodes'
 *  anchors for a point gesture, under `pathSnapSource`'s own id, so a
 *  consumer's `pathSnapSource()` takes its place. */
const DEFAULT_SNAP_SOURCES: readonly SnapSource[] = [
  rotationSnapSource(),
  { ...pathSnapSource({ only: ['anchor'] }), gestures: ['point'] },
];

/** `listed`, which must not repeat an id, then each default whose id is
 *  neither listed nor in `omit`. */
function withDefaults(listed: readonly SnapSource[], omit: readonly string[] = []): SnapSource[] {
  assertSnapSourceIds(listed);
  const taken = new Set([...listed.map((s) => s.id), ...omit]);
  return [...listed, ...DEFAULT_SNAP_SOURCES.filter((s) => !taken.has(s.id))];
}

export function useSnapDepSource(
  viewRef: React.RefObject<View | null>,
  session: SnapSessionSources,
  /** The canvas's outcome store, which its readout layer draws. */
  store: SnapOutcomeStore,
): SnapOutcomeStore {
  const sessionRef = useLatest(session);
  const kitSettings = useKitSettings();
  const views = useOptionalViewRegistry();
  const deps = useDepRegistry();
  useDepSource('snapReadout', (): SnapReadoutDep => ({ store }));

  const dep = useMemo((): SnapDep => ({
    begin: (req) => {
      const s = sessionRef.current;
      const sources = sourcesForRequest(withDefaults([...s.sources, ...(s.registry?.list() ?? [])], s.omit), req);
      const rootDebug = s.debug?.();
      const debug = req.viewId == null ? rootDebug : debugInView(rootDebug, req.viewId);
      const reachPx = s.reachPx ?? kitSettings.get('targets.snapPx') ?? DEFAULT_SNAP_PX;
      // The view the gesture runs in, whose camera measures both the probes and the reach.
      const viewApi = (): ViewApi | undefined => (req.viewId != null ? views?.get(req.viewId)?.target.deps?.().view : undefined);
      const gate = req.layerIsPainted ?? (req.viewId == null
        ? s.layerIsPainted ?? deps.get('view')?.layerIsPainted
        : (layer: string) => viewApi()?.layerIsPainted?.(layer) ?? true);
      const session = createSceneSession2d({
        req,
        scene: s.scene,
        boxes: s.boxes(viewApi()),
        sources,
        view: () => viewApi()?.get() ?? viewRef.current,
        reachPx,
        ...(gate ? { layerIsPainted: gate } : {}),
        ...(s.poseDescriptor ? { poseDescriptor: s.poseDescriptor } : {}),
        ...(s.originProjection ? { originProjection: s.originProjection } : {}),
        ...(s.anchors ? { anchors: s.anchors } : {}),
        ...(s.lod ? { lod: () => sessionRef.current.lod?.(req.viewId ?? null) } : {}),
        ...(debug ? { debug } : {}),
        store,
      });
      const off = () => sessionRef.current.enabled === false;
      return {
        at: (p, mods) => session.at(p, off() ? { ...mods, suspend: true } : mods),
        angle: (theta, mods, radius) => session.angle(theta, off() ? { ...mods, suspend: true } : mods, radius),
        end: () => session.end(),
      };
    },
  }), [viewRef, sessionRef, kitSettings, views, deps, store]);
  useDepSource('snap', () => dep);
  return store;
}
