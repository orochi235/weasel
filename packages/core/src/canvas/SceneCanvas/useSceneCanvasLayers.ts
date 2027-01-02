import { useStableByContent } from '@weasel-js/react';
import { deepEqual, getOwn } from '@weasel-js/registry';
import { nodeShapesOf } from 'canvas/shapeTrait/nodeShapeRegistry';
import { useMemo, useRef, useState, type MutableRefObject } from 'react';
import { type RedrawSource, type RenderLayer } from 'core/layers/render';
import type { PaintOverrides } from '../nodeDraw/paintOverrides';
import type { Dispatcher } from '@weasel-js/routing';
import type { Affordance } from 'affordances/types';
import type { Node, NodeId, Scene } from 'core/scene/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { planeMatrix, planeToPlane, type PlaneMap } from 'core/viewport/parallax';
import { transformPath } from '@weasel-js/geom';
import type { View } from 'core/viewport/view';
import type { PathEditState } from 'domains/paths/pathEditState';
import { usePathEditOverlayLayer } from 'domains/paths/usePathEdit';
import type { SelectionChrome } from '../hitTargets/selectionChrome';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { HierarchicalAdapter } from '../sceneSlot/buildSceneTree';
import { builtLayersOf, isCustomEntry, STANDARD_SLOTS, validateFixedLayer, type CustomLayerEntry, type CanvasLayers, type LayersMap, type SceneSlotLayers } from '../layers/layerSlots';
import { createSlopsDebugLayer } from '../layers/slopsDebugLayer';
import { useTargetBasePx } from 'core/device/useTargetBasePx';
import { targetSizesPx } from 'core/device/targets';
import type { ResizeHandleLayout } from 'interactions/gestures/resizeHandles';
import { layersOverPresets, mergeLayersWithDefaults } from './mergeLayers';
import type { SceneCanvasProps } from './props';
import { useStandInLayers } from '../nodeDraw/paintStandIns';
import type { EnabledPresets } from './features';
import { useDispatcherOverlayLayer } from './useDispatcherOverlayLayer';
import { usePreviewGhostLayer } from './usePreviewGhostLayer';
import { useDepartureGhostLayer } from './useDepartureGhostLayer';
import { useDrawnEffectSourcesLayer, type DrawnOutlineReader } from 'domains/pathEffects/useEffectSourcesLayer';
import type { Departures } from '../../animation/departures';
import { useCanvasPoseTransitions } from '../../animation/poseTransition';
import { useSceneSlotLayers } from './useSceneSlotLayers';
import { useSelectionOverlayLayer } from './useSelectionOverlayLayer';
import { drawnBoundsScene, sceneDepLookup } from '../nodeDraw/derivedPath';
import { useEnteredGroupFrameLayer } from 'domains/selection/enteredGroupFrame';
import { drawnNodeOf, nodeFrameOf } from 'domains/paths/nodeFrame';
import type { EnteredGroupApi } from '../deps/enteredGroup';
import { createSnapOutcomeStore, type SnapOutcomeStore } from 'domains/snap/outcomeStore';
import { createSnapReadoutLayer } from 'domains/snap/readoutLayer';
import type { LodState } from '../lod/lodState';
import type { TileOptions } from 'core/layers/tiles';
import type { SnapReadoutStyle } from 'domains/snap/types';

interface SceneCanvasLayersArgs<TData, TLayer extends string, TPose> {
  props: Pick<SceneCanvasProps<TData, TLayer, TPose>, 'layers' | 'poseTransition' | 'reflowTransition'>;
  canvasRef: MutableRefObject<HTMLElement | null>;
  /** The enabled presets' layers, beneath `layers`: a slot both name is `layers`'. */
  presetLayers: EnabledPresets['layers'];
  /** The device profile's, which sizes the default handles. */
  targetScale: number;
  scene: Scene<TData, TLayer, TPose>;
  adapter: HierarchicalAdapter<Node<TData, TLayer, TPose>, TPose>;
  poseDescriptor: PoseDescriptor<TPose>;
  alphaFor: ((id: string) => number) | undefined;
  /** Animated paint to lay over the scene's nodes, typically `<SceneCanvas animator>`. */
  paintOverrides: PaintOverrides | undefined;
  boundsOf: (id: string) => Bounds | null; enteredGroup: EnteredGroupApi;
  planeOfNode: (id: string, view: View) => PlaneMap | null;
  /** Ids an in-flight gesture is ghosting. */
  previewIds: () => Iterable<string> | null;
  dispatcher: Dispatcher;
  /** Whether to mount the snap readout layer. */
  snapReadout: boolean;
  snapReadoutStyle?: SnapReadoutStyle;
  pathEditState: PathEditState;
  /** `debug.slops`: paint the hit regions of the chrome affordances. */
  slops: boolean;
  /** `geometry.boundsIncludeStroke`: whether chrome sits on the stroke. */
  boundsIncludeStroke: boolean;
  /** `selectTool`'s `handleHitRadius` and `resize.edgeHandles`, resolved here into
   *  the one {@link ResizeHandleLayout} the overlay paints and the hit-test reads. */
  selectTool?: { handleHitRadius?: number; resize?: { edgeHandles?: boolean } };
  /** The enabled presets' selection chrome, which paints the `selectionOverlay` slot. */
  selectionChrome: SelectionChrome | undefined;
  /** What the canvas drew each node as last frame, shared with its picking. */
  lodState?: LodState;
  /** `<SceneCanvas tiles>`. */
  tiles?: Readonly<Record<string, TileOptions>>;
  /** `<SceneCanvas redrawOn>`, where what `alphaFor` consults changes. */
  redrawOn?: readonly RedrawSource[];
}

/**
 * The layer map `<SceneCanvas>` hands `<Canvas>`: the caller's `layers` over
 * the kit defaults, with the scene and selection-overlay slots built, and the
 * canvas's own layers anchored around them. Removed nodes leave just above
 * the scene, the preview ghost above them, a selected path effect's hidden sources above that, the dispatcher's
 * overlay (marquee, lasso) above those, and the
 * anchor overlay above the selection chrome.
 */
export function useSceneCanvasLayers<TData, TLayer extends string, TPose>(
  args: SceneCanvasLayersArgs<TData, TLayer, TPose>,
): {
  layers: CanvasLayers;
  sceneLayers: SceneSlotLayers | undefined;
  /** The `scene` slot as resolved: the caller's over the presets', over the default. */
  sceneSlot: LayersMap<Node<TData, TLayer, TPose>, TPose>['scene'];
  /** Where the selection overlay paints its rotate badge, or null. */
  policy: ReturnType<typeof useSelectionOverlayLayer>['policy'];
  rotationBadge: ReturnType<SelectionChrome['rotationBadgeOf']>;
  /** Which resize handles exist and their hit radius, for every hit-test of this canvas. */
  resizeHandles: ResizeHandleLayout;
  /** The affordances the gesture mounter hit-tests, which it publishes here
   *  so the slops halos are the hit regions rather than a copy of them. */
  chromeAffordancesRef: MutableRefObject<readonly Affordance[]>;
  /** The marks the readout layer draws; the canvas's snap dep writes them. */
  snapStore: SnapOutcomeStore;
  /** The removed nodes the seat is seeing off. */
  departures: Departures<TPose, Node<TData, TLayer, TPose>>;
  /** The selection chrome painting the overlay, which the hit-test reads too. */
  selectionChrome: SelectionChrome | undefined;
} {
  const { scene, adapter, poseDescriptor, alphaFor, dispatcher, pathEditState, slops, targetScale } = args;

  const givenLayers = useStableByContent(args.props.layers, deepEqual);
  const callerLayers = useStandInLayers(scene, args.canvasRef, givenLayers);
  const baseSizes = useTargetBasePx();
  const merged = useMemo(
    () => mergeLayersWithDefaults(checkedLayersOverPresets(args.presetLayers, callerLayers), targetScale, baseSizes),
    [callerLayers, args.presetLayers, targetScale, baseSizes],
  );

  const { config: sceneSlot, layers: sceneLayers } = useSceneSlotLayers({
    slot: merged.scene,
    scene,
    adapter,
    alphaFor,
    paintOverrides: args.paintOverrides,
    boundsOf: args.boundsOf,
    previewIds: args.previewIds,
    previewChanges: dispatcher.subscribe,
    ...(args.lodState ? { lodState: args.lodState } : {}),
    ...(args.tiles ? { tiles: args.tiles } : {}),
    ...(args.redrawOn ? { redrawOn: args.redrawOn } : {}),
  });
  // Takes the scene-wired slot, so a ghosted derived node still resolves its path.
  const previewLayer = usePreviewGhostLayer<TData, TLayer, TPose>({ scene, sceneSlot, dispatcher });
  const { poseTransition, reflowTransition } = args.props;
  const departures = useCanvasPoseTransitions(scene, poseTransition, reflowTransition);
  const departureLayer = useDepartureGhostLayer({ scene, sceneSlot, departures, capture: poseTransition?.exit !== undefined });
  const outlineReader = useDrawnOutlineReader(scene, merged.scene, args.planeOfNode);
  const effectSourcesLayer = useDrawnEffectSourcesLayer(scene, outlineReader);
  const gestureSlot = merged.dispatcherOverlay;
  const gestureStyle = gestureSlot && !isCustomEntry(gestureSlot) ? gestureSlot.style : undefined;
  const dispatcherOverlay = useDispatcherOverlayLayer({ dispatcher, ...(gestureStyle ? { style: gestureStyle } : {}) });

  const sizes = targetSizesPx(targetScale, baseSizes);
  const hitRadiusPx = args.selectTool?.handleHitRadius ?? sizes.handle;
  const edges = args.selectTool?.resize?.edgeHandles ?? true;
  const resizeHandles = useMemo<ResizeHandleLayout>(() => ({ edges, hitRadiusPx }), [edges, hitRadiusPx]);

  const { chromeAffordancesRef, slopsLayer, snapStore, snapReadoutLayer } = useReadoutLayers(args.snapReadoutStyle);
  const overlaySlot = merged.pathEditingOverlay;
  const overlayConfig = overlaySlot && !isCustomEntry(overlaySlot) ? overlaySlot : undefined;
  const pathEditingOverlayLayer = usePathEditOverlayLayer(pathEditState, {
    nodeOf: (id) => {
      const node = scene.get(id as NodeId);
      return node && drawnNodeOf(scene as never, node);
    },
    planeOfNode: args.planeOfNode,
    frameOf: (id) => nodeFrameOf(scene as never, scene.get(id as NodeId)),
    anchorHitPx: sizes.anchor,
    shapes: nodeShapesOf(scene),
  }, overlayConfig);

  const drawnScene = useMemo(() => drawnBoundsScene(scene), [scene]);
  const { layer: selectionOverlayLayer, rotationBadge, policy } = useSelectionOverlayLayer<TPose>(
    merged.selectionOverlay,
    pathEditState.getEditingIds,
    poseDescriptor,
    { measured: args.boundsIncludeStroke ? drawnScene : undefined, shapes: drawnScene },
    resizeHandles,
    args.selectionChrome,
  );

  const enteredFrameLayer = useEnteredGroupFrameLayer(args.enteredGroup, args.boundsOf, scene as never, outlineReader);
  const layers = useMemo<CanvasLayers>(() => {
    const { scene: _scene, ...slots } = merged;
    return {
      ...builtLayersOf(slots),
      selectionOverlay: selectionOverlayLayer ? { layer: selectionOverlayLayer } : null,
      enteredGroupFrame: { layer: enteredFrameLayer, before: 'selectionOverlay' },
      departureGhost: { layer: departureLayer, after: 'scene' },
      previewGhost: { layer: previewLayer, after: 'departureGhost' },
      effectSources: { layer: effectSourcesLayer, after: 'previewGhost' },
      dispatcherOverlay: gestureSlot === null || isCustomEntry(gestureSlot)
        ? withOverlayAnchor(gestureSlot, 'effectSources')
        : { layer: dispatcherOverlay, after: 'effectSources' },
      pathEditingOverlay: overlaySlot === null || isCustomEntry(overlaySlot)
        ? withOverlayAnchor(overlaySlot, 'selectionOverlay')
        : { layer: pathEditingOverlayLayer, after: 'selectionOverlay' },
      ...readoutEntries({
        pathEditing: overlaySlot !== null,
        snapReadout: args.snapReadout ? snapReadoutLayer : null,
        slops: slops ? slopsLayer : null,
      }),
    };
  }, [merged, selectionOverlayLayer, enteredFrameLayer, departureLayer, previewLayer, effectSourcesLayer, dispatcherOverlay, gestureSlot, pathEditingOverlayLayer, overlaySlot, snapReadoutLayer, args.snapReadout, slops, slopsLayer,
  ]);

  return { layers, sceneLayers, sceneSlot: merged.scene, rotationBadge, policy, resizeHandles, chromeAffordancesRef, snapStore, departures, selectionChrome: args.selectionChrome };
}

function useReadoutLayers(style: SceneCanvasLayersArgs<unknown, string, unknown>['snapReadoutStyle']) {
  const chromeAffordancesRef = useRef<readonly Affordance[]>([]);
  const slopsLayer = useMemo(
    () => createSlopsDebugLayer({ getAffordances: () => chromeAffordancesRef.current }),
    [],
  );

  const [snapStore] = useState(() => createSnapOutcomeStore());
  // Keyed on the style's values, so an inline `readoutStyle` literal keeps the layer.
  const { color, gapColor, lineWidth } = style ?? {};
  const snapReadoutLayer = useMemo(() => createSnapReadoutLayer(snapStore, {
    ...(color !== undefined ? { color } : {}),
    ...(gapColor !== undefined ? { gapColor } : {}),
    ...(lineWidth !== undefined ? { lineWidth } : {}),
  }), [snapStore, color, gapColor, lineWidth]);
  return { chromeAffordancesRef, slopsLayer, snapStore, snapReadoutLayer };
}

/** The snap readout and the slops halos, laid over the selection chrome and the anchor overlay, whichever are on.
 *  A custom anchored after `selectionOverlay` paints there even when that slot is off. */
export function readoutEntries(args: {
  pathEditing: boolean;
  snapReadout: RenderLayer<unknown> | null;
  slops: RenderLayer<unknown> | null;
}): Record<string, { layer: RenderLayer<unknown>; after: string }> {
  const anchor = args.pathEditing ? 'pathEditingOverlay' : 'selectionOverlay';
  return {
    ...(args.snapReadout ? { snapReadout: { layer: args.snapReadout, after: anchor } } : {}),
    ...(args.slops ? { slopsDebug: { layer: args.slops, after: args.snapReadout ? 'snapReadout' : anchor } } : {}),
  };
}

function useDrawnOutlineReader<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  slot: LayersMap<Node<TData, TLayer, TPose>, TPose>['scene'],
  planeOfNode: SceneCanvasLayersArgs<TData, TLayer, TPose>['planeOfNode'],
): DrawnOutlineReader<TPose> {
  const toPose = isCustomEntry(slot) ? undefined : slot?.toPose;
  return useMemo<DrawnOutlineReader<TPose>>(() => ({
    depOf: sceneDepLookup(scene, toPose),
    project: (path, owner, view) => {
      const map = planeToPlane(planeOfNode(owner, view), null);
      return map ? transformPath(path, planeMatrix(map), { expandCorners: true }) : path;
    },
  }), [scene, toPose, planeOfNode]);
}

function checkedLayersOverPresets<L extends Record<string, unknown>>(
  presetLayers: EnabledPresets['layers'], callerLayers: L | undefined,
) {
  const combined = layersOverPresets(presetLayers, callerLayers);
  for (const key of STANDARD_SLOTS) validateFixedLayer(key, getOwn(combined, key));
  return combined;
}

function withOverlayAnchor(entry: CustomLayerEntry | null, after: string): CustomLayerEntry | null {
  return entry && entry.before === undefined && entry.after === undefined ? { layer: entry.layer, after } : entry;
}
