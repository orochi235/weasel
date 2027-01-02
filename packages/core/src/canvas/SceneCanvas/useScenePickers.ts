/**
 * The canvas's pickers: what a point lands on (`pickEvery`, `pickBest`), what a range covers, and the box chrome
 * draws a node in, from the pose shape by default. Caller-supplied `pickEvery` / `boundsOf` overrides via the
 * `geometry` arg take precedence. A select tool reads them through a preset's `build` context.
 */
import { meanScale, scale as scaleMat } from '@weasel-js/geom';
import { useCallback, useMemo } from 'react';
import { useKitSetting, useLatest } from '@weasel-js/react';
import type { SceneCanvasAdapter } from '../sceneAdapter/sceneAdapter';
import { scenePickSource, type ViewPickGates } from 'canvas/picking/pickWalk';
import type { ScenePickSourceOptions } from 'canvas/picking/scenePickSource';
import type { PlaneMap } from 'core/viewport/parallax';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { centersAmong } from 'canvas/hitTargets/centersBetween';
import { rangeAmong, type SelectRangeDep } from 'canvas/hitTargets/selectRange';
import { topmostOf, type TopmostTree } from 'canvas/hitTargets/topmostOf';
import type { Scene } from 'core/scene/types';
import type { MoveOptions } from 'interactions/actions/params/moveOptions';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { PaintsOwn } from 'canvas/bounds/drawnBounds';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import type { SceneCanvasGeometry } from './geometryProps';
import type { WorldPoint } from '@weasel-js/routing';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { useOptionalViewRegistry, type ViewRegistry } from '../subviews/viewRegistry';
import { useChromeBoxes } from './useChromeBoxes';
import { gateSnapshot } from '../sceneView/sceneLayerPaint';
import { cameraOf, pickLod, usePointPick } from './usePointPick';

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

/** How a pick asked by the declared view `id` sees the scene: its camera, its layer gate, and its layer order. */
export function declaredPickView(
  registry: Pick<ViewRegistry, 'get' | 'surface'> | null, id: string,
): PickView | undefined {
  const reg = registry?.get(id);
  const surface = registry?.surface();
  if (!reg || !surface) return undefined;
  const { view } = reg.layer.resolvable(surface.view(), surface.dims());
  return { x: view.x, y: view.y, scale: view.scale, layerIsPainted: gateSnapshot((layer) => reg.layerIsPainted(layer)), layerRanks: () => reg.layerRanks(), viewId: id };
}

/** The pick view for input routed to view `viewId`: the declared view's, or the surface camera under that id for one
 *  no view on this canvas holds. Press and hover both ask with it. */
export function pickViewFor(
  registry: Pick<ViewRegistry, 'get' | 'surface'> | null, viewId: string, surface: Pick<PickView, 'scale' | 'x' | 'y'> | null,
): PickView {
  return declaredPickView(registry, viewId) ?? { ...(surface ?? { scale: { x: 1, y: 1 } }), viewId };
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
  /** Where the asking view paints each layer, when it moves them: see {@link ViewPickGates.layerRanks}. */
  layerRanks?: ViewPickGates['layerRanks'];
  /** `<SceneCanvas isPointerInteractive>`: a node it rejects is left out of every hit, so
   *  whatever is beneath it answers instead. */
  isPointerInteractive?: (id: string) => boolean;
  sceneSlotEnabled?: boolean;
  /** The surface's id frames, which `geometry.picking: 'pixels'` reads. Where
   *  they cannot be read at once (WebGPU), the pick walks the shapes instead. */
  readIds?: () => CanvasExtensionApi['readIdsSync'] | null;
  /** What the view `viewId` names, this canvas's own for none, draws each node as now, so a click lands on what the
   *  user sees. Asked per pick. */
  lod?: (viewId?: string | null) => ScenePickSourceOptions<TPose>['lod'];
  /** `<SceneCanvas selectTool>`, whose `move` the `move` preset's bindings carry. */
  selectTool?: { move?: MoveOptions<TPose> };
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
  /** `boundsOf` under the camera of the view `viewId` names, as input routed there sees it: `null` or absent for
   *  the surface's. Resolves the view as `pickBestIn` does. */
  boundsIn: (id: string, viewId?: string | null) => import('core/viewport/fitViewToBounds').Bounds | null;
  /** How `view`'s world (the surface's camera by default) maps into the plane
   *  `id` is drawn through, or null when its layer moves with the camera. */
  planeOfNode: (id: string, view?: Pick<PickView, 'scale' | 'x' | 'y'> | null) => PlaneMap | null;
  /** `boundsOf` for `id` drawn at `pose` rather than its own — how chrome
   *  boxes an in-flight preview. Ignores a `geometry.boundsOf` override, which
   *  answers only for a node's own pose. */
  boundsOfPose: (id: string, pose: TPose, view?: Pick<PickView, 'scale' | 'x' | 'y'> | null) =>
    import('core/viewport/fitViewToBounds').Bounds | null;
  /** `boundsOf` apart from what `id` holds, as `ContentBoundsOptions.ownBoxOf` asks it; `paints` says whether the canvas
   *  paints anything of a node itself. Absent where a `geometry.boundsOf` answers node and contents as one box. */
  ownBoundsOf: ((id: string, clips: boolean, paints: PaintsOwn | undefined) => Bounds | null) | undefined;
  /** What a range click covers, as the select tool ranges: the `selectRange` dep. */
  selectRange: SelectRangeDep;
  /** Every id a press routed to `viewId`'s view lands on, back to front: what the select tool picks from. */
  pickEveryIn: (world: WorldPoint, viewId?: string | null) => string[];
  /** The nodes a range press from `from` to `to` covers. */
  between: (from: string, to: string, viewId?: string | null) => readonly string[];
  /** `selectTool.move` — what the `move` preset's bindings carry. */
  moveOptions: MoveOptions<TPose>;
}

export function useScenePickers<TData, TLayer extends string, TPose>(
  args: UseScenePickersArgs<TData, TLayer, TPose>,
): ScenePickers<TPose> {
  const { scene, adapter, geometry, selectTool: opts, getView, alphaOf, layerIsPainted, layerRanks, isPointerInteractive, readIds, lod } = args;
  const d = (args.poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<TPose>;

  const pickEveryProp = geometry?.pickEvery;
  // Default. The pose rect is the wrong answer for anything that isn't a rectangle, so `'pose'`
  // is the opt-out rather than the baseline. Cheap to leave on: the rect pre-filter rejects every
  // node the pointer isn't over first, and the survivors' silhouettes are memoized per node.
  const picking = geometry?.picking ?? 'shape';
  const shapePicking = picking !== 'pose';
  const kitPickTolerancePx = useKitSetting('targets.pickTolerancePx');
  const pickTolerancePx = geometry?.pickTolerancePx ?? kitPickTolerancePx ?? DEFAULT_PICK_TOLERANCE_PX;
  const moveOptions = opts?.move;
  const wiredMoveOptions = useMemo<MoveOptions<TPose>>(() => moveOptions ?? {}, [moveOptions]);

  const viewRegistry = useOptionalViewRegistry();
  const wiredHitBody = usePointPick({
    scene, d, pickEveryProp, shapePicking, pickTolerancePx, getView,
    alphaOf, layerIsPainted, layerRanks, isPointerInteractive,
    readIds: picking === 'pixels' ? readIds : undefined,
    lod, viewRegistry, sceneSlotEnabled: args.sceneSlotEnabled !== false,
  });

  // Read through a ref: what is keyed on these would otherwise be rebuilt every render by an inline `getView`.
  const getViewRef = useLatest(getView);
  const boxes = useChromeBoxes({ scene, adapter, descriptor: d, geometry, getViewRef });

  // Input routed to a view names only its id; the pick takes that view's camera and layer gate,
  // as hover there does, or the surface's camera for an id no view on this canvas holds.
  const askedBy = useCallback((viewId?: string | null): PickView | undefined =>
    (viewId == null ? undefined : pickViewFor(viewRegistry, viewId, getViewRef.current?.() ?? null)),
  [getViewRef, viewRegistry]);

  const between = useCallback((from: string, to: string, viewId?: string | null) => {
    const view = askedBy(viewId);
    const own = getViewRef.current?.() ?? null;
    const asking = view ?? own;
    const rungs = pickLod(view, own, viewRegistry, lod);
    const camera = cameraOf(asking);
    const source = scenePickSource<TData, TLayer, TPose>(scene, {
      alphaOf: view?.alphaOf ?? alphaOf,
      layerIsPainted: view?.layerIsPainted ?? layerIsPainted,
      layerRanks: view?.layerRanks ?? layerRanks,
      ...(camera ? { camera } : {}),
      ...(rungs ? { lod: rungs } : {}),
    });
    return centersAmong(
      () => source, d, asking ? meanScale(asking.scale) : undefined, isPointerInteractive,
      asking ? scaleMat(asking.scale.x, asking.scale.y) : undefined,
    )(from, to);
  }, [scene, d, alphaOf, layerIsPainted, layerRanks, isPointerInteractive, getViewRef, askedBy, viewRegistry, lod]);
  const selectRange = useMemo<SelectRangeDep>(() => ({
    at: (level, viewId) => rangeAmong((from, to) => between(from, to, viewId), adapter, level),
  }), [between, adapter]);

  const pressPick = useMemo(() => (world: WorldPoint, viewId?: string | null): string[] =>
    wiredHitBody(world, askedBy(viewId)), [wiredHitBody, askedBy]);

  const wiredPickBest = useMemo(() => {
    return (world: WorldPoint, view?: PickView | null): string | null => {
      const ids = wiredHitBody(world, view);
      // The hit's order is the view's paint order, layer ranks included: once a child beats its own ancestor, it
      // decides, and the adapter's depth is not asked again.
      const tree = adapter as unknown as TopmostTree;
      return topmostOf(ids, { getParent: (id) => tree.getParent(id) });
    };
  }, [wiredHitBody, adapter]);

  const pickBestIn = useCallback((world: WorldPoint, viewId?: string | null) =>
    wiredPickBest(world, askedBy(viewId)), [wiredPickBest, askedBy]);
  const { boundsOf: boxOf } = boxes;
  const boundsIn = useCallback((id: string, viewId?: string | null) => {
    const view = askedBy(viewId);
    return view === undefined ? boxOf(id) : boxOf(id, view);
  }, [boxOf, askedBy]);

  return {
    pickEvery: wiredHitBody,
    pickBest: wiredPickBest,
    pickBestIn,
    ...boxes,
    boundsIn,
    moveOptions: wiredMoveOptions,
    selectRange,
    pickEveryIn: pressPick,
    between,
  };
}
