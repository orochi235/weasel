import type { ResizeHandleLayout } from 'interactions/gestures/resizeHandles';
import { useLatest } from '@weasel-js/react';
import type { Dispatcher } from '@weasel-js/routing';
import { useDepSource } from '@weasel-js/routing/react';
import type { HeldModifiers } from 'core/modifierState';
import type { Scene } from 'core/scene/types';
import type { SelectionApi } from '@weasel-js/routing';
import type { RuleCtx } from 'domains/chrome-caps';
import type { Affordance } from 'affordances/types';
import type { SelectionChrome } from '../hitTargets/selectionChrome';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import { useContext, useEffect, useInsertionEffect, useMemo, type MutableRefObject, type RefObject } from 'react';
import { SnapSourceRegistryContext } from 'domains/snap/registry';
import type { SnapOutcomeStore } from 'domains/snap/outcomeStore';
import type { SnapSource } from 'domains/snap/types';
import { dlog } from '../../debug/flag';
import { useDeviceProfile } from '../../core/device/useDeviceProfile';
import { useTestHook } from '../../test-hook/useTestHook';
import type { CanvasExtensionApi, SceneCanvasApi } from '../extension/canvasExtension';
import type { ChromeRulesDep } from '../deps/chromeRules';
import { useModeDefaultToolDepSource } from '../deps/modeDefaultTool';
import { useCanvasToolOptionValues } from '@weasel-js/routing/react';
import { useHitObserver } from '../hitTargets/useHitObserver';
import type { CanvasViewState } from '../viewWiring/useCanvasView';
import { GeometryProjectionRegistrar } from './poseRegistrars';
import { usePointerPublisher } from './PointerProviderIfRoot';
import type { BridgeAdapter, SceneCanvasProps } from './props';
import type { BestHitPicker } from './useBestHit';
import type { useSceneCanvasTools } from './useSceneCanvasTools';
import { useEdgePan } from './useEdgePan';
import { paintsOwnIn, useContentBounds } from './useContentBounds';
import type { LayersMap } from '../layers/layerSlots';
import type { GestureSource } from '../frame/gestureBounds';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { useSceneGestureDispatcher } from './useSceneGestureDispatcher';
import { useCanvasInspection } from '../deps/inspection';
import type { DebugFlags } from '../../debug/types';
import type { useScenePicking } from './useScenePicking';
import {
  useSceneStandardActions, type SceneStandardActionsInputs, type StandardActionsProps,
} from './useSceneStandardActions';
import { useSceneColorAt } from './useSceneColorAt';
import type { SceneSlotLayers } from '../layers/layerSlots';
import { useToolKeybindings } from './useToolKeybindings';

type Props = SceneCanvasProps<unknown, string, unknown>;
type Picking = ReturnType<typeof useScenePicking<unknown, string, unknown>>;

/** The `<SceneCanvas>` props its input wiring reads. */
export type SceneCanvasInputOptions = StandardActionsProps & Pick<
  Props,
  | 'selectTool' | 'geometryProjection' | 'enableGestureDispatcher' | 'enableKeybindings'
  | 'claimKeys' | 'longPress' | 'modes' | 'versionCheck' | 'onClick' | 'onDoubleClick' | 'routing'
  | 'sampleLayers' | 'layerVisibility' | 'layerOrder' | 'dpr' | 'toolOptionValues' | 'testHook' | 'layerGroups' | 'shaders' | 'flattenTolerance' | 'imageMinification'
>;

/** What the content's bounds are read from, and the camera's ref they are published to. */
export interface ContentSource {
  publish: (read: () => Bounds | null) => void;
  gestureSource: GestureSource | undefined;
  previewPoseExtra: ((id: string) => unknown) | undefined;
  picking: Pick<Picking, 'boundsOf' | 'boundsOfPose' | 'ownBoundsOf' | 'adapter'>;
  /** The scene slot the canvas paints through, and whether a worker paints it instead. */
  sceneSlot: LayersMap<{ id: string }, unknown>['scene'];
  inWorker: boolean;
}

/** What `<SceneCanvas>` hands {@link SceneCanvasInput}. */
export interface SceneCanvasInputProps {
  props: SceneCanvasInputOptions;
  scene: Scene<unknown, string, unknown>;
  selection: SelectionApi;
  descriptor: PoseDescriptor<unknown>;
  picking: Pick<
    Picking, 'pickEvery' | 'pickBest' | 'boundsOf' | 'planeOfNode' | 'kindOfNode' | 'doubleClickNames' | 'viewLayerGate' | 'lodNow' | 'alphaOf' | 'enteredGroup' | 'reachable' | 'selectRange'
  > & { adapter: BridgeAdapter };
  /** The node a hit resolves to, for the `onClick` / `onDoubleClick` observers. */
  nodeAtPointRef: MutableRefObject<BestHitPicker | undefined>;
  tools: ReturnType<typeof useSceneCanvasTools>;
  viewOn: boolean;
  heldModifiers: HeldModifiers;
  camera: { viewState: CanvasViewState; viewAnimation: SceneStandardActionsInputs['viewAnimation'] };
  content: ContentSource;
  dispatcher: Dispatcher;
  resolverRef: MutableRefObject<SceneCanvasApi['resolveAll'] | null>;
  pathEdit: {
    state: SceneStandardActionsInputs['editAnchorsExternalState'];
  };
  chrome: {
    getIsVisible: () => (id: string) => boolean;
    getRuleCtx: () => RuleCtx | undefined;
    chromeRules: ChromeRulesDep;
  };
  /** The selection overlay's rotate badge, and where the dispatcher reports the affordances
   *  it hit-tests, for the slops overlay. */
  overlay: {
    policy?: import('../hitTargets/selectionChrome').SelectionAffordancePolicy | undefined;
    rotationBadge: { distancePx: number; sizePx: number } | null | undefined;
    /** The resize-handle layout the overlay paints, so the hit-test grabs exactly those. */
    resizeHandles: ResizeHandleLayout;
    chromeAffordancesRef: MutableRefObject<readonly Affordance[]>;
    /** What says where the selection chrome is grabbed. */
    selectionChrome?: SelectionChrome;
    /** The built scene slot, whose layers the `colorAt` dep samples by default. */
    sceneLayers: SceneSlotLayers | undefined;
  };
  canvas: {
    elementRef: MutableRefObject<HTMLElement | null>;
    apiRef: RefObject<CanvasExtensionApi | null>;
    ready: boolean;
  };
  ingestionClipboard: SceneStandardActionsInputs['ingestionClipboard'];
  ingestionHandlers: SceneStandardActionsInputs['ingestionHandlers'];
  /** The enabled presets' snap sources. */
  snapSources: readonly SnapSource[];
  /** The outcome store the canvas's readout layer draws. */
  snapStore: SnapOutcomeStore;
  /** The `debug` in effect, and the setter for the flags an inspector lays over it. */
  debug: { debug: DebugFlags | false | undefined; setOverride(flags: DebugFlags | null): void };
}

/**
 * The canvas's input wiring: the pointer publisher, the standard actions and their deps, the
 * gesture dispatcher, and the tool keybindings, in that order, then the test hook.
 *
 * A component of its own, mounted ahead of `<SceneCanvas>`'s children, rather than hooks in the
 * canvas's body: dep sources and actions stack newest-live in effect order, and a parent's
 * effects run after its children's, so a child overriding a kit dep would lose to it.
 */
export function SceneCanvasInput(p: SceneCanvasInputProps) {
  const { props, scene, selection, picking, chrome, overlay, canvas } = p;
  const { viewState } = p.camera;
  const { publish, picking: source, sceneSlot, inWorker, ...gestures } = p.content;
  const { getView } = viewState;
  const paintsOwn = useMemo(() => paintsOwnIn(sceneSlot, inWorker, getView), [sceneSlot, inWorker, getView]);
  const contentBounds = useContentBounds({ scene, ...source, ...gestures, paintsOwn, getView, layerIsPainted: picking.viewLayerGate?.layerIsPainted });
  useInsertionEffect(() => { publish(contentBounds); });
  const { enableKeybindings = true } = props;
  const snapRegistry = useContext(SnapSourceRegistryContext);
  useEffect(() => {
    dlog('scene-canvas', 'mount');
    return () => dlog('scene-canvas', 'unmount');
  }, []);
  usePointerPublisher(canvas.elementRef, canvas.apiRef);
  useDepSource('chromeRules', () => chrome.chromeRules);
  useDepSource('heldModifiers', () => p.heldModifiers);
  useDepSource('selectRange', () => picking.selectRange);
  useModeDefaultToolDepSource(props.modes, p.tools.tools);
  useCanvasToolOptionValues(props.toolOptionValues);
  useSceneStandardActions({
    props, viewOn: p.viewOn,
    selection, enteredGroup: picking.enteredGroup, scene, adapter: picking.adapter, standardActions: p.tools.standardActions,
    currentViewRef: viewState.viewRef, onViewChange: viewState.setViewFromInput, canSetView: viewState.writable,
    poseDescriptor: p.descriptor, dispatcher: p.dispatcher,
    pickEvery: picking.pickEvery, layerGate: picking.viewLayerGate,
    viewAnimation: p.camera.viewAnimation, contentBounds, editAnchorsExternalState: p.pathEdit.state,
    canvasRef: canvas.elementRef, canvasApiRef: canvas.apiRef, ingestionClipboard: p.ingestionClipboard,
    ingestionHandlers: p.ingestionHandlers,
    snap: { sources: [...(props.snap?.sources ?? []), ...p.snapSources], registry: snapRegistry, store: p.snapStore, lod: picking.lodNow },
  });
  useSceneColorAt({
    sampleLayers: props.sampleLayers, sceneSlot: overlay.sceneLayers, scene, layerVisibility: props.layerVisibility, layerOrder: props.layerOrder,
    viewRef: viewState.viewRef, apiRef: canvas.apiRef, dpr: props.dpr, shaders: props.shaders, flattenTolerance: props.flattenTolerance,
    imageMinification: props.imageMinification, layerGroups: props.layerGroups,
  });

  // Rides the gesture dispatcher as an OBSERVER rather than an Action binding because the
  // prop is a notification, not a behavior: as a binding it would lose first-match-wins to
  // `enterPathEdit` on every body hit and silently stop firing.
  const onDoubleClick = useHitObserver(props.onDoubleClick, p.nodeAtPointRef, viewState.viewRef);
  const onClick = useHitObserver(props.onClick, p.nodeAtPointRef, viewState.viewRef);
  const selectionRef = useLatest(selection);
  const { targetScale } = useDeviceProfile();
  const inspection = useCanvasInspection({
    scene, selection: selection.current as readonly string[] | undefined, tools: p.tools.tools,
    contributions: p.tools.contributions, routing: props.routing,
    debug: p.debug.debug, setDebugOverride: p.debug.setOverride,
  });
  const edgePanProp = props.viewport?.edgePan;
  const edgePan = useEdgePan({
    options: p.viewOn && edgePanProp !== false ? (edgePanProp === true || edgePanProp === undefined ? {} : edgePanProp) : false,
    dispatcher: p.dispatcher, element: () => canvas.elementRef.current,
    layoutSize: () => canvas.apiRef.current?.getSurfaceRect() ?? null,
    getView: viewState.getView, setView: viewState.setViewFromInput, content: contentBounds,
  });
  useSceneGestureDispatcher({
    canvasRef: canvas.elementRef, canvasApiRef: canvas.apiRef, heldPointer: edgePan.heldPointer, clampWorld: edgePan.clampWorld,
    tools: p.tools.tools, contributions: p.tools.contributions, resolverRef: p.resolverRef,
    enabled: props.enableGestureDispatcher ?? true, keyboard: enableKeybindings,
    claimKeys: props.claimKeys ?? false,
    selectionRef,
    boundsOf: picking.boundsOf, planeOfNode: picking.planeOfNode,
    pickEvery: picking.pickEvery, pickBest: picking.pickBest, kindOfNode: picking.kindOfNode,
    doubleClickNames: picking.doubleClickNames,
    viewRef: viewState.viewRef, dispatcher: p.dispatcher, coords: inspection.coords,
    getIsVisibleForCanvas: chrome.getIsVisible, getRuleCtx: chrome.getRuleCtx,
    targetScale, handleHitRadius: overlay.resizeHandles.hitRadiusPx,
    edgeHandles: overlay.resizeHandles.edges,
    rotationBadge: overlay.rotationBadge, policy: overlay.policy, chromeAffordancesRef: overlay.chromeAffordancesRef,
    ...(overlay.selectionChrome ? { selectionChrome: overlay.selectionChrome } : {}),
    onDoubleClick, onClick, longPress: props.longPress,
  });
  useToolKeybindings({
    internalTools: p.tools.internal,
    toolsTakeover: p.tools.takeover ?? undefined,
    surface: p.tools.surface,
    enableKeybindings,
    modes: props.modes,
    canvasApi: canvas.ready ? canvas.apiRef.current : null,
    versionCheck: props.versionCheck,
  });
  useTestHook({
    getScene: () => scene as never,
    getSelectionIds: () => (selection.current as readonly string[] | undefined) ?? [],
    getView: () => viewState.viewRef.current,
    getActiveToolId: () => p.tools.tools.active ?? null,
    probes: inspection.probes,
  }, props.testHook ?? true);

  // Mounted only when passed: an empty default registered with the deps above would land
  // after, and over, a dep it registered (child effects run first). Absent
  // `geometryProjection` leaves the dep undefined.
  return props.geometryProjection ? <GeometryProjectionRegistrar projection={props.geometryProjection} /> : null;
}
