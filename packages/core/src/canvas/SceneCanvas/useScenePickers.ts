/**
 * The canvas's pickers: what a point lands on (`pickEvery`, `pickBest`), what a range covers, and the box chrome
 * draws a node in, from the pose shape by default. Caller-supplied `pickEvery` / `boundsOf` overrides via the
 * `geometry` arg take precedence. A select tool reads them through a preset's `build` context.
 */
import { createPart } from '@weasel-js/registry';
import { drawnBoundsScene } from '../derivedPath';
import { useCallback, useMemo } from 'react';
import { useKitSetting, useLatest } from '@weasel-js/react';
import type { SceneCanvasAdapter } from '../sceneAdapter';
import {
  passesPickGates, pickWalk, scenePickSource, createLayerPlaneLookup, type PickCandidate, type ViewPickGates,
} from 'canvas/pickWalk';
import type { ScenePickSourceOptions } from 'canvas/scenePickSource';
import { rectFromPlane, type PlaneMap } from 'core/viewport/parallax';
import type { View } from 'core/viewport/view';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { centersAmong } from 'canvas/centersBetween';
import { rangeAmong, type SelectRangeDep } from 'canvas/selectRange';
import { topmostOf, type TopmostTree } from 'canvas/topmostOf';
import type { Scene } from 'core/scene/types';
import { asNodeId } from 'core/scene/types';
import type { MoveOptions } from 'interactions/actions/moveOptions';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import { drawnBoundsOf } from 'canvas/drawnBounds';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { scenePointQuery } from './scenePointQuery';
import type { SceneCanvasGeometry } from './geometryProps';
import type { WorldPoint } from '@weasel-js/routing';
import type { CanvasExtensionApi } from '../canvasExtension';
import { pixelPickEvery } from '../pixelPick';
import { scenePickIds } from '../scenePickIds';
import { useOptionalViewRegistry, type ViewRegistry } from '../viewRegistry';

/**
 * Default grab slop around a shape's outline, in screen pixels.
 *
 * Four is the same number the path-pose stroke test has always used, and it's
 * the difference between a hairline being clickable and not: a 1px stroke is
 * half a world unit of reach at scale 1, which no pointing device can hit
 * reliably. It also lets a filled shape be grabbed a few pixels outside its
 * edge, which is what makes edge-adjacent dragging feel possible.
 */
export const DEFAULT_PICK_TOLERANCE_PX = 4;

/** The view a pick is asked for. A world point carries neither the scale it
 *  was produced under nor what that view paints, so a caller picking for a
 *  view other than the surface's says both. A gate left out is the one this
 *  hook was built with. */
export interface PickView extends ViewPickGates {
  scale: { x: number; y: number };
  /** The rest of the asking camera. Supplied, it lets a parallax layer be
   *  picked through its plane; left out, every layer is taken to move with
   *  the camera. */
  x?: number;
  y?: number;
  /** Which view asks: a `<CanvasView>`'s id, or `null` for the surface. */
  viewId?: string | null;
}

/** How a pick asked by the declared view `id` sees the scene: its camera and its layer gate. */
export function declaredPickView(
  registry: Pick<ViewRegistry, 'get' | 'surface'> | null, id: string,
): PickView | undefined {
  const reg = registry?.get(id);
  const surface = registry?.surface();
  if (!reg || !surface) return undefined;
  const { view } = reg.layer.resolvable(surface.view(), surface.dims());
  return { x: view.x, y: view.y, scale: view.scale, layerIsPainted: (layer) => reg.layerIsPainted(layer), viewId: id };
}

/** A pick view that names a whole camera, or null. */
function cameraOf(v: Pick<PickView, 'scale' | 'x' | 'y'> | null): View | null {
  return v && typeof v.x === 'number' && typeof v.y === 'number'
    ? { x: v.x, y: v.y, scale: v.scale }
    : null;
}

export interface UseScenePickersArgs<TData, TLayer extends string, TPose> {
  scene: Scene<TData, TLayer, TPose>;
  /** The adapter the select tool drives, built over `scene` with the same
   *  `poseDescriptor`. Its world poses are what bounds read, and equal the
   *  scene's painted poses, which picking reads. */
  adapter: SceneCanvasAdapter<TData, TLayer, TPose>;
  /** How to read and rewrite this scene's poses. Default `AUTO_POSE_DESCRIPTOR`. */
  poseDescriptor?: PoseDescriptor<TPose>;
  geometry?: SceneCanvasGeometry;
  /** The surface's camera, for converting the screen-pixel pick tolerance into
   *  world units. A caller picking for another view passes that view's camera
   *  to `pickEvery` / `pickBest` instead. Omitted in tests and non-viewport
   *  hosts, where scale is 1. */
  getView?: () => Pick<PickView, 'scale' | 'x' | 'y'> | null;
  /** The asking view's painted alpha per node — its `alphaFor` times any
   *  per-node override alpha. A node the view paints at alpha 0 is not on
   *  screen, so picking must not answer for it. */
  alphaOf?: (id: string) => number;
  /** The asking view's answer to "does this scene layer reach the screen".
   *  `layerVisibility` and `layerOrder` both gate a layer out of the paint
   *  (`drawLayers` drops any layer missing from a supplied order), and an
   *  undrawn layer must not claim clicks. */
  layerIsPainted?: (layer: string) => boolean;
  /** `<SceneCanvas isPointerInteractive>`: a node it rejects is left out of every hit, so
   *  whatever is beneath it answers instead. */
  isPointerInteractive?: (id: string) => boolean;
  /** The surface's id frames, which `geometry.picking: 'pixels'` reads. Where
   *  they cannot be read at once (WebGPU), the pick walks the shapes instead. */
  readIds?: () => CanvasExtensionApi['readIdsSync'] | null;
  /** What this canvas drew each node as last frame, so a click lands on what the user sees. */
  lod?: ScenePickSourceOptions<TPose>['lod'];
  /** `<SceneCanvas selectTool>`, whose `move` the `move` preset's bindings carry. */
  selectTool?: { move?: MoveOptions<TPose> };
}

/** `id` drawn at `pose`, in world, as the chrome boxes it. */
function chromeBox<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  adapter: SceneCanvasAdapter<TData, TLayer, TPose>,
  descriptor: PoseDescriptor<TPose>,
  includeStroke: boolean,
  id: string,
  pose: TPose,
  scale: { x: number; y: number } | undefined,
): Bounds {
  return drawnBoundsOf(drawnBoundsScene(scene), asNodeId(id), pose, {
    descriptor: descriptor as PoseDescriptor<unknown>,
    worldPoseOf: (m) => adapter.getWorldPose(m),
    includeStroke,
    ...(scale ? { scale } : {}),
  });
}

export interface ScenePickers<TPose> {
  /** Every id under the world point, back-to-front (topmost last), from the
   *  caller's `geometry.pickEvery` or the pose-walk default. */
  pickEvery: (world: WorldPoint, view?: PickView | null) => string[];
  /** Single-best hit under the world point, or null. Runs `pickEvery` then
   *  collapses parent/child overlap via `topmostOf` — matches the id
   *  the select tool's pointerdown classifier would settle on for a bare
   *  click. The canvas's `getNodeAtPoint` resolves through it. */
  pickBest: (world: WorldPoint, view?: PickView | null) => string | null;
  /** `pickBest` for input routed to the view `viewId` names, as a press or a
   *  double-click there is: `null` or absent for the surface. */
  pickBestIn: (world: WorldPoint, viewId?: string | null) => string | null;
  /** World-space AABB of `id`, or null. Same as what the selection overlay +
   *  affordance hit-test need. Exposed so SceneCanvas can pass it to the
   *  `affordanceAt` thunk without re-deriving it. `view` is the camera the
   *  box is drawn under — a plane node sits somewhere else in each — and
   *  defaults to the surface's. */
  boundsOf: (id: string, view?: Pick<PickView, 'scale' | 'x' | 'y'> | null) =>
    import('core/viewport/fitViewToBounds').Bounds | null;
  /** How `view`'s world (the surface's camera by default) maps into the plane
   *  `id` is drawn through, or null when its layer moves with the camera. */
  planeOfNode: (id: string, view?: Pick<PickView, 'scale' | 'x' | 'y'> | null) => PlaneMap | null;
  /** `boundsOf` for `id` drawn at `pose` rather than its own — how chrome
   *  boxes an in-flight preview. Ignores a `geometry.boundsOf` override, which
   *  answers only for a node's own pose. */
  boundsOfPose: (id: string, pose: TPose, view?: Pick<PickView, 'scale' | 'x' | 'y'> | null) =>
    import('core/viewport/fitViewToBounds').Bounds | null;
  /** What a range click covers, as the select tool ranges: the `selectRange` dep. */
  selectRange: SelectRangeDep;
  /** Every id a press routed to `viewId`'s view lands on, back to front: what the select tool picks from. */
  pickEveryIn: (world: WorldPoint, viewId?: string | null) => string[];
  /** The nodes a range press from `from` to `to` covers. */
  between: (from: string, to: string) => readonly string[];
  /** `selectTool.move` — what the `move` preset's bindings carry. */
  moveOptions: MoveOptions<TPose>;
}

export function useScenePickers<TData, TLayer extends string, TPose>(
  args: UseScenePickersArgs<TData, TLayer, TPose>,
): ScenePickers<TPose> {
  const { scene, adapter, geometry, selectTool: opts, getView, alphaOf, layerIsPainted, isPointerInteractive, readIds, lod } = args;
  const d = (args.poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<TPose>;

  const pickEveryProp = geometry?.pickEvery;
  const boundsOfProp = geometry?.boundsOf;
  // Default. The pose rect is the wrong answer for anything that isn't a rectangle, so `'pose'`
  // is the opt-out rather than the baseline. Cheap to leave on: the rect pre-filter rejects every
  // node the pointer isn't over first, and the survivors' silhouettes are memoized per node.
  const picking = geometry?.picking ?? 'shape';
  const shapePicking = picking !== 'pose';
  const kitPickTolerancePx = useKitSetting('targets.pickTolerancePx');
  const pickTolerancePx = geometry?.pickTolerancePx ?? kitPickTolerancePx ?? DEFAULT_PICK_TOLERANCE_PX;
  const includeStroke = geometry?.boundsIncludeStroke ?? true;
  const moveOptions = opts?.move;
  const wiredMoveOptions = useMemo<MoveOptions<TPose>>(() => moveOptions ?? {}, [moveOptions]);

  const viewRegistry = useOptionalViewRegistry();
  const wiredHitBody = usePointPick({
    scene, d, pickEveryProp, shapePicking, pickTolerancePx, getView,
    alphaOf, layerIsPainted, isPointerInteractive,
    readIds: picking === 'pixels' ? readIds : undefined,
    lod, viewRegistry,
  });

  // Read through a ref: this is the chrome's bounds source, and a caller's
  // inline `getView` would otherwise rebuild it, and everything keyed on it,
  // every render.
  const getViewRef = useLatest(getView);
  const wiredPlaneOfNode = useMemo(() => {
    return (id: string, view?: Pick<PickView, 'scale' | 'x' | 'y'> | null): PlaneMap | null => {
      const n = scene.get(asNodeId(id));
      const camera = cameraOf(view ?? getViewRef.current?.() ?? null);
      if (!n || !camera) return null;
      return createLayerPlaneLookup(scene.layers, camera)?.(n.layer) ?? null;
    };
  }, [scene, getViewRef]);

  const wiredBoundsOfPose = useMemo(() => {
    return (id: string, pose: TPose, view?: Pick<PickView, 'scale' | 'x' | 'y'> | null): Bounds | null => {
      if (!scene.get(asNodeId(id))) return null;
      const scale = (view ?? getViewRef.current?.() ?? null)?.scale;
      const own = chromeBox(scene, adapter, d, includeStroke, id, pose, scale);
      // A box that is not finite is on no part of the screen, as a 3D solid behind the camera is.
      if (![own.x, own.y, own.width, own.height].every(Number.isFinite)) return null;
      // A plane node is drawn where its plane puts it, and the chrome has to
      // follow it there.
      const plane = wiredPlaneOfNode(id, view);
      return plane ? rectFromPlane(plane, own) : own;
    };
  }, [scene, adapter, d, includeStroke, getViewRef, wiredPlaneOfNode]);

  const wiredBoundsOf = useMemo(() => {
    return (id: string, view?: Pick<PickView, 'scale' | 'x' | 'y'> | null): Bounds | null => {
      if (boundsOfProp) return boundsOfProp(id);
      if (!scene.get(asNodeId(id))) return null;
      // World, not local: a framed child is drawn in its parent's frame, and
      // the chrome has to land on the ink.
      return wiredBoundsOfPose(id, adapter.getWorldPose(id), view);
    };
  }, [scene, adapter, boundsOfProp, wiredBoundsOfPose]);

  // One range for the tool and for the `selectRange` dep, walking the scene as this view paints it and
  // passing over what a click there passes over.
  const between = useMemo(() => {
    const centers = centersAmong<TPose>(() => {
      const camera = cameraOf(getViewRef.current?.() ?? null);
      return scenePickSource<TData, TLayer, TPose>(scene, {
        ...(alphaOf ? { alphaOf } : {}),
        ...(layerIsPainted ? { layerIsPainted } : {}),
        ...(camera ? { camera } : {}),
      });
    }, d);
    if (!isPointerInteractive) return centers;
    return (from: string, to: string) => centers(from, to).filter((id) => isPointerInteractive(id) !== false);
  }, [scene, d, alphaOf, layerIsPainted, isPointerInteractive, getViewRef]);
  const selectRange = useMemo<SelectRangeDep>(() => ({ at: (level) => rangeAmong(between, adapter, level) }), [between, adapter]);

  // Input routed to a view names only its id; the pick takes that view's camera and layer gate,
  // as hover there does, or the surface's camera for an id no view on this canvas holds.
  const askedBy = useCallback((viewId?: string | null): PickView | undefined =>
    (viewId == null ? undefined
      : declaredPickView(viewRegistry, viewId) ?? { ...(getViewRef.current?.() ?? { scale: { x: 1, y: 1 } }), viewId }),
  [getViewRef, viewRegistry]);
  const pressPick = useMemo(() => (world: WorldPoint, viewId?: string | null): string[] =>
    wiredHitBody(world, askedBy(viewId)), [wiredHitBody, askedBy]);



  const wiredPickBest = useMemo(() => {
    return (world: WorldPoint, view?: PickView | null): string | null => {
      const ids = wiredHitBody(world, view);
      return topmostOf(ids, adapter as unknown as TopmostTree);
    };
  }, [wiredHitBody, adapter]);

  const pickBestIn = useCallback((world: WorldPoint, viewId?: string | null) =>
    wiredPickBest(world, askedBy(viewId)), [wiredPickBest, askedBy]);

  return {
    pickEvery: wiredHitBody,
    pickBest: wiredPickBest,
    pickBestIn,
    boundsOf: wiredBoundsOf,
    boundsOfPose: wiredBoundsOfPose,
    planeOfNode: wiredPlaneOfNode,
    moveOptions: wiredMoveOptions,
    selectRange,
    pickEveryIn: pressPick,
    between,
  };
}

/** Every id under a world point, back-to-front: the caller's `geometry.pickEvery` or the pose
 *  walk, less whatever `isPointerInteractive` rejects. */
function usePointPick<TData, TLayer extends string, TPose>(args: {
  scene: Scene<TData, TLayer, TPose>;
  d: PoseDescriptor<TPose>;
  pickEveryProp: SceneCanvasGeometry['pickEvery'];
  shapePicking: boolean;
  pickTolerancePx: number;
  getView: UseScenePickersArgs<TData, TLayer, TPose>['getView'];
  alphaOf: ((id: string) => number) | undefined;
  layerIsPainted: ((layer: string) => boolean) | undefined;
  isPointerInteractive: ((id: string) => boolean) | undefined;
  readIds: UseScenePickersArgs<TData, TLayer, TPose>['readIds'];
  lod: UseScenePickersArgs<TData, TLayer, TPose>['lod'];
  viewRegistry: Pick<ViewRegistry, 'get'> | null;
}): (world: WorldPoint, view?: PickView | null) => string[] {
  const {
    scene, d, pickEveryProp, shapePicking, pickTolerancePx, getView,
    alphaOf, layerIsPainted, isPointerInteractive, readIds, lod, viewRegistry,
  } = args;
  // Default pickEvery: walk renderOrder() forward (back-to-front) and collect
  // every node whose pose contains the world point. Order matches the
  // `useSelectTool` contract — last element is the topmost — so `topmostOf`
  // picks correctly. Wraps the caller's `pickEvery` (string-or-null) into the
  // array form `useSelectTool` expects. `poseContainsRotated` reads
  // `pose.rotation` directly (the kit's one rotation convention), so rotated
  // shapes pick against their rendered, rotated body without a per-demo override.
  const walk = useMemo(() => {
    return (world: WorldPoint, view?: PickView | null): string[] => {
      if (pickEveryProp) {
        const gate = view?.layerIsPainted ?? layerIsPainted;
        const r = view?.viewId != null || gate
          ? pickEveryProp(world, { ...(view?.viewId != null ? { viewId: view.viewId } : {}), ...(gate ? { layerIsPainted: gate } : {}) })
          : pickEveryProp(world);
        if (r == null) return [];
        return Array.isArray(r) ? r : [r];
      }
      const own = getView?.() ?? null;
      const asked = view ?? own;
      const read = readIds?.();
      if (read && own && askedOwnView(view, own, viewRegistry)) {
        const camera = cameraOf(own);
        if (camera) {
          const screen = {
            x: (world.x - camera.x) * camera.scale.x, y: (world.y - camera.y) * camera.scale.y,
          };
          const hits = pixelPickEvery(read, scenePickIds(scene), screen, pickTolerancePx, paintOrderOf(scene));
          if (hits) return reachableHits(scene, hits, { alphaOf, layerIsPainted });
        }
      }
      const viewAlpha = view?.alphaOf ?? alphaOf;
      const viewLayers = view?.layerIsPainted ?? layerIsPainted;
      const camera = cameraOf(asked);
      // No `getPose`: the scene's painted poses are the adapter's world poses
      // (`useScenePickers.index.test.tsx`), and they let the index serve the walk.
      const src = scenePickSource<TData, TLayer, TPose>(scene, {
        index: { descriptor: d as PoseDescriptor<unknown> },
        ...(viewAlpha ? { alphaOf: viewAlpha } : {}),
        ...(viewLayers ? { layerIsPainted: viewLayers } : {}),
        ...(camera ? { camera } : {}),
        // The rungs drawn are this canvas's own; another view's pick reads its own drawing.
        ...(lod && own && askedOwnView(view, own, viewRegistry) ? { lod } : {}),
      });
      const pointQuery = scenePointQuery<TPose>(d as PoseDescriptor<unknown>, shapePicking, pickTolerancePx);
      return pickWalk<TPose>(src, pointQuery(world.x, world.y, asked?.scale ?? { x: 1, y: 1 }));
    };
  }, [scene, pickEveryProp, shapePicking, pickTolerancePx, getView,
      alphaOf, layerIsPainted, d, readIds, lod, viewRegistry]);
  const wiredHitBody = useMemo(() => {
    if (!isPointerInteractive) return walk;
    return (world: WorldPoint, view?: PickView | null): string[] =>
      walk(world, view).filter((id) => isPointerInteractive(id) !== false);
  }, [walk, isPointerInteractive]);
  return wiredHitBody;
}

/** `hits` less what the shape walk passes over and an id frame cannot know: a locked node, one
 *  that is not pickable, one on an annotation layer, and one the surface's gates hide or fade to nothing. */
function reachableHits<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, hits: string[], gates: ViewPickGates,
): string[] {
  const src = scenePickSource(scene, {
    ...(gates.alphaOf ? { alphaOf: gates.alphaOf } : {}),
    ...(gates.layerIsPainted ? { layerIsPainted: gates.layerIsPainted } : {}),
  });
  return hits.filter((id) => {
    const node = scene.get(asNodeId(id));
    return node !== undefined && passesPickGates(src, node as unknown as PickCandidate<TPose>);
  });
}

/** Whether a pick asked with `view` is asked for the surface's own camera and gates, which
 *  are what its id frames were painted with. An id the canvas's view registry does not hold asks with the surface's. */
function askedOwnView(
  view: PickView | null | undefined, own: Pick<PickView, 'scale' | 'x' | 'y'>, registry: Pick<ViewRegistry, 'get'> | null,
): boolean {
  if (!view) return true;
  if (view.viewId != null && registry?.get(view.viewId)) return false;
  if (view.alphaOf || view.layerIsPainted) return false;
  return view.scale.x === own.scale.x && view.scale.y === own.scale.y
    && (view.x === undefined || view.x === own.x) && (view.y === undefined || view.y === own.y);
}

const ORDER = createPart((nodes: readonly { id: string }[]) => {
  const index = new Map<string, number>();
  for (let i = 0; i < nodes.length; i++) index.set(nodes[i].id, i);
  return index;
});

/** Each node's place in `scene`'s paint order, cached until a structural edit. */
function paintOrderOf(scene: { renderOrderNodes(): readonly { id: string }[] }): (id: string) => number {
  const at = ORDER(scene.renderOrderNodes());
  return (id) => at.get(id) ?? -1;
}
