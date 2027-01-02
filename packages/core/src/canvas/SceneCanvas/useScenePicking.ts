import { useCallback, useEffect, useMemo, type RefObject } from 'react';
import { useOptionalDepRegistry } from '@weasel-js/routing/react';
import { asNodeId, type Scene } from 'core/scene/types';
import { useLatest } from '@weasel-js/react';
import { doubleClickTarget } from '../hitTargets/doubleClickTarget';
import { useEnteredGroup, type EnteredGroupApi } from '../deps/enteredGroup';
import { createEnteredGroupScope } from 'domains/selection/enteredGroupScope';
import type { SelectionApi } from '@weasel-js/routing';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import type { View } from 'core/viewport/view';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import { composeAlphaFor } from '../sceneSlot/sceneSlotWiring';
import { useSceneAdapter } from '../sceneAdapter/useSceneAdapter';
import type { SceneCanvasProps } from './props';
import { useBestHit } from './useBestHit';
import type { NodeKinds } from './useNodeKinds';
import { useScenePickers, type UseScenePickersArgs } from './useScenePickers';
import { useOptionalViewRegistry } from '../subviews/viewRegistry';
import { useViewLayerGate } from '../viewWiring/useViewLayerGate';
import { createLodState, type LodDrawn } from '../lod/lodState';
import { rungsNow } from '../lod/rungsNow';
import { drawnAsIn } from 'core/scene/nodeFields/drawnAs';
import { paintedDpr } from '../backend/canvasRenderer';
import type { WorkerLod } from './useSceneWorkerSurface';
import { createLayerPlaneLookup } from '../picking/scenePickSource';
import type { PickingView } from 'core/adapters/types';

type PickingProps<TData, TLayer extends string, TPose> = Pick<
  SceneCanvasProps<TData, TLayer, TPose>,
  'geometry' | 'layerVisibility' | 'layerOrder' | 'isPointerInteractive' | 'enteredGroup'
>;

/**
 * The canvas's adapter and everything that answers "what is under this point": the select
 * tool's pickers and bounds, the node kinds, and the paint gates picking shares with the painter.
 */
export function useScenePicking<TData, TLayer extends string, TPose>(args: {
  scene: Scene<TData, TLayer, TPose>;
  selection: SelectionApi;
  descriptor: PoseDescriptor<TPose>;
  props: PickingProps<TData, TLayer, TPose>;
  sceneSlotEnabled?: boolean;
  alphaFor?: ((id: string) => number) | undefined;
  viewRef: RefObject<View>;
  selectTool: UseScenePickersArgs<TData, TLayer, TPose>['selectTool'];
  kinds: NodeKinds<TData>;
  /** The surface's handle, whose id frames `geometry.picking: 'pixels'` reads. */
  canvasApiRef: RefObject<CanvasExtensionApi | null>;
  /** Null while the page paints the scene layers. */
  workerLodRef: RefObject<WorkerLod | null>;
}) {
  const { scene, selection, descriptor, viewRef, canvasApiRef, workerLodRef } = args;
  const readIds = useCallback(() => canvasApiRef.current?.readIdsSync ?? null, [canvasApiRef]);
  const { alphaFor, sceneSlotEnabled = true } = args;
  const { geometry, layerVisibility, layerOrder, isPointerInteractive } = args.props;
  const { kindOf, kindOfNode } = args.kinds;

  // The painted alpha of a node in this view: the caller's `alphaFor` times any per-node
  // override alpha. The pick path reads the same number the painter does, or a node faded
  // to nothing stays clickable.
  const composedAlphaFor = useMemo(
    () => composeAlphaFor(scene, alphaFor),
    [scene, alphaFor],
  );
  const ownEntered = useEnteredGroup(scene);
  const enteredGroup = args.props.enteredGroup ?? ownEntered;
  // A press resolves inside the entered group, so nothing outside it takes a hit, and nothing a
  // node consumes takes one until that node is entered.
  const consumerInteractive = useLatest(isPointerInteractive);
  const reachable = useMemo(() => {
    const scope = createEnteredGroupScope({ entered: enteredGroup, scene });
    return (id: string) => sceneSlotEnabled && scope.isPointerInteractive(id) && consumerInteractive.current?.(id) !== false;
  }, [enteredGroup, scene, sceneSlotEnabled, consumerInteractive]);

  const surfaceViewRegistry = useOptionalViewRegistry();
  const viewLayerGate = useViewLayerGate(
    layerVisibility, layerOrder, () => surfaceViewRegistry?.surface()?.layers() ?? [],
  );

  const depRegistry = useOptionalDepRegistry();
  const pasteInto = useCallback(() => depRegistry?.get('insertInto')?.get() ?? null, [depRegistry]);
  const canDropInto = useCallback(() => depRegistry?.get('canDropInto'), [depRegistry]);
  const planeOf = useCallback(() => createLayerPlaneLookup(scene.layers, viewRef.current), [scene, viewRef]);
  const adapter = useSceneAdapter(scene, {
    selection: selection.adapterMethods,
    poseDescriptor: descriptor,
    pasteInto,
    canDropInto,
    planeOf,
  });

  // What this canvas drew each node as last frame: its scene layers write it, its picking reads it.
  const lodState = useMemo(() => { void scene; return createLodState(); }, [scene]);
  useEffect(() => surfaceViewRegistry?.subscribe(() => {
    lodState.keepWithin?.(surfaceViewRegistry.list().map((r) => r.id));
  }), [surfaceViewRegistry, lodState]);
  // A declared view's layers are the page's to draw whoever paints the canvas's own.
  const lodNow = useCallback((viewId?: string | null): LodDrawn | undefined => {
    if (viewId != null && surfaceViewRegistry?.get(viewId)) return lodState.within?.(viewId);
    const worker = workerLodRef.current;
    if (!worker) return lodState;
    return rungsNow(scene, {
      view: viewRef.current, dpr: paintedDpr(canvasApiRef.current?.surface, worker.dpr),
      drew: canvasApiRef.current?.worker?.lodSkips?.() ?? null,
      ...(worker.options ? { options: worker.options } : {}), ...(viewLayerGate ? { layerIsPainted: viewLayerGate.layerIsPainted } : {}),
    });
  }, [workerLodRef, canvasApiRef, lodState, scene, viewRef, viewLayerGate, surfaceViewRegistry]);
  const lodFor = useCallback((view?: PickingView) => {
    const declared = surfaceViewRegistry?.list() ?? [];
    const inner = view && declared.find((r) => r.id === view.viewId || r.target.deps?.().view === view);
    if (inner) return lodNow(inner.id);
    return asksOwnView(view, viewRef.current) ? lodNow() : undefined;
  }, [lodNow, viewRef, surfaceViewRegistry]);
  const drawnNow = useCallback((viewId: string | null) => drawnAsIn(scene as never, lodNow(viewId)), [scene, lodNow]);
  // Stable, so the pickers keyed on it are not rebuilt every render.
  const getView = useCallback(() => viewRef.current, [viewRef]);
  const selectTool = useScenePickers({
    scene,
    adapter,
    poseDescriptor: descriptor,
    geometry,
    // The pick tolerance is declared in screen pixels; this is what converts it.
    getView,
    // Only when the consumer actually fades something. Without a prop the
    // composed function is just the override lookup, and the source resolves
    // that once per walk instead of once per candidate.
    ...(alphaFor ? { alphaOf: composedAlphaFor } : {}),
    ...viewLayerGate,
    isPointerInteractive: reachable,
    sceneSlotEnabled,
    readIds,
    lod: lodNow,
    selectTool: args.selectTool,
  });

  const getNodeAtPoint = useBestHit({
    pickBest: selectTool.pickBest, nodes: adapter, kindOf,
  });

  const doubleClickNames = useMemo(
    () => doubleClickNamer(scene, kindOfNode ?? (() => undefined), enteredGroup),
    [scene, kindOfNode, enteredGroup],
  );

  return {
    ...selectTool, adapter, kindOfNode, lodState, doubleClickNames, getNodeAtPoint, viewLayerGate, enteredGroup,
    /** What a press or a region select can reach. */
    reachable,
    /** What `view` draws each node as, for a region select in it; undefined for a view this canvas does not draw. */
    lodFor,
    /** What the view `viewId` names draws each node as, the canvas's own for none. */
    lodNow, drawnNow,
    /** The composed paint alpha, only when the consumer fades anything. */
    alphaOf: alphaFor ? composedAlphaFor : undefined,
  };
}

/** Whether a region select in `view`, which is none declared on the surface, is in the surface's own: it has its camera. */
function asksOwnView(view: PickingView | undefined, own: View): boolean {
  if (!view) return true;
  const at = view.get?.();
  return at === undefined || (at.x === own.x && at.y === own.y && at.scale.x === own.scale.x && at.scale.y === own.scale.y);
}

/** The node a double-click on a hit names, inside whichever group is entered when it lands. */
export function doubleClickNamer(
  scene: Pick<Scene<unknown, string, unknown>, 'get'>,
  kindOf: (id: string) => string | undefined,
  entered: Pick<EnteredGroupApi, 'get'>,
): (hitId: string) => string {
  return (hitId) => doubleClickTarget(hitId, {
    parentOf: (id) => scene.get(asNodeId(id))?.parent ?? null,
    getNode: (id) => scene.get(asNodeId(id)),
    kindOf,
    scope: entered.get(),
  });
}
