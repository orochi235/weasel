/**
 * `<SceneCanvas>` — `<Canvas>` wired to a `Scene` primitive. Bare, it only renders: behavior
 * comes from the `features` presets (`canvas/SceneCanvas/features.ts`), each of which turns on
 * its own actions, tools, ambient bindings, and chrome.
 *
 * A consumer needing custom tools can pass `tools={useTools(...)}` and SceneCanvas forwards it
 * as-is — the internal tool registry is ignored in that case.
 */
import { createActiveModeReader } from '@weasel-js/modes';
import { useLatest, useStableByContent } from '@weasel-js/react';
import { deepEqual } from '@weasel-js/registry';
import { DepRank, InputScope, useActionsRegistry } from '@weasel-js/routing/react';
import type { NodeId, Scene } from 'core/scene/types';
import { useCanvasCamera } from './SceneCanvas/useCanvasCamera';
import { useHeldModifiers } from './SceneCanvas/useHeldModifiers';
import { useCanvasIngestion } from 'domains/ingestion/useCanvasIngestion';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type React from 'react';
import { forwardRef, useMemo, useRef } from 'react';
import type { TileOptions } from 'core/layers/tiles';
import { DeviceProfileProvider, useDeviceProfile } from '../core/device/useDeviceProfile';
import { Canvas } from './Canvas';
import { canvasDebug, DevHuds } from './SceneCanvas/DevHuds';
import { GestureReason } from './GestureReason';
import { CanvasKitProviders } from './SceneCanvas/CanvasKitProviders';
import { canvasPassThrough } from './SceneCanvas/canvasPassThrough';
import { SceneCanvasInput, type ContentSource, type SceneCanvasInputOptions } from './SceneCanvas/SceneCanvasInput';
import type { BridgeAdapter, SceneCanvasProps } from './SceneCanvas/props';
import { useBakedScene } from './SceneCanvas/useBakedScene';
import { useCanvasDispatcher } from './SceneCanvas/useCanvasDispatcher';
import { useCanvasSelection } from './SceneCanvas/useCanvasSelection';
import { useEnabledFeatures } from './SceneCanvas/useCanvasTools';
import { useViewportWithoutView } from './SceneCanvas/useViewportWithoutView';
import { useIgnoredProps } from './SceneCanvas/useIgnoredProps';
import { contributionEntries } from './SceneCanvas/useContributionRoles';
import { SurfaceDeclarations } from './SceneCanvas/SurfaceDeclarations';
import { useAddedViews, useSceneCanvasHandle } from './SceneCanvas/useSceneCanvasHandle';
import { useSceneCanvasLayers } from './SceneCanvas/useSceneCanvasLayers';
import { useSceneCanvasPathEdit } from './SceneCanvas/useSceneCanvasPathEdit';
import { useSceneCanvasTools, type SceneCanvasToolProps } from './SceneCanvas/useSceneCanvasTools';
import { ToolsScope } from '@weasel-js/routing/react';
import { hiddenChromeOf, useSceneCanvasChrome } from './SceneCanvas/useSceneChrome';
import { useDebugOverride } from '../debug/override';
import { useSceneRedrawSources } from './SceneCanvas/useSceneRedrawSources';
import { useSceneWorkerSurface, type WorkerLod } from './SceneCanvas/useSceneWorkerSurface';
import { useScenePicking } from './SceneCanvas/useScenePicking';
import { useNodeKinds } from './SceneCanvas/useNodeKinds';
import { usePresetTraits } from './SceneCanvas/usePresetTraits';
import { useMagnificationCheck } from './SceneCanvas/useMagnificationCheck';
import { useStandInLayers } from './paintStandIns';
import { CHILD_DEP_RANK, PresetComponents } from './SceneCanvas/PresetComponents';
import { useSceneViewSampling, useSurfaceViewInputs } from './SceneCanvas/useSurfaceViewInputs';
import type { CanvasExtensionApi, SceneCanvasApi } from './canvasExtension';
import { ViewRegistryProvider } from './viewRegistry';
export { defaultDrawOne } from './defaultDrawOne';
export { rotateAboutAabbCenter } from './poseRotation';

/** The surface's input element and camera, sized by its props until it mounts. */
function useSurfaceCamera(
  props: Pick<SceneCanvasProps<never, never, never>, 'view' | 'defaultView' | 'onViewChange' | 'viewBounds' | 'width' | 'height'>,
) {
  const internalCanvasRef = useRef<HTMLElement | null>(null);
  const canvasApiRef = useRef<CanvasExtensionApi | null>(null);
  const declaredSize = useLatest({ width: props.width ?? 0, height: props.height ?? 0 });
  const camera = useCanvasCamera({
    view: props.view, defaultView: props.defaultView, onViewChange: props.onViewChange, viewBounds: props.viewBounds,
    dims: () => canvasApiRef.current?.getSurfaceRect() ?? declaredSize.current,
    requestRedraw: () => { canvasApiRef.current?.requestRedraw(); },
  });
  return { ...camera, internalCanvasRef, canvasApiRef };
}

function SceneCanvasInner<TData, TLayer extends string, TPose>(
  props: SceneCanvasProps<TData, TLayer, TPose>,
  ref: React.ForwardedRef<SceneCanvasApi>,
) {
  const { selectTool: selectToolOpts, selectable = true, viewport, modes } = props;
  const debugOverride = useDebugOverride(props.debug);
  // An override over `false` or the URL is plain `DebugFlags`, which has no `slops` and so reads as it off.
  const debug: SceneCanvasProps<TData, TLayer, TPose>['debug'] = debugOverride.debug;
  const descriptor = (props.poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<TPose>;
  const deviceProfile = useDeviceProfile();
  const scene = useBakedScene(props.scene, props.composition);
  const getActiveMode = useMemo(() => (modes ? createActiveModeReader(modes) : undefined), [modes]);
  const heldModifiers = useHeldModifiers();

  const { viewState, viewAnimation, camera, publishContent, internalCanvasRef, canvasApiRef } = useSurfaceCamera(props);
  const { viewRef } = viewState;
  const enabled = useEnabledFeatures(props.features, selectToolOpts?.rotate !== false);
  const traits = usePresetTraits(enabled, scene, props);
  const kinds = useNodeKinds(scene, traits.routing);
  const selection = useCanvasSelection({ scene, props, selectable, kindOf: kinds.kindOf, factory: enabled.selection });
  useViewportWithoutView(viewport, enabled);
  useIgnoredProps(props);
  const { pathEditState, selectToolWithDefaults, setPathEdit } = useSceneCanvasPathEdit({
    host: props.pathEdit, opening: props.defaultPathEdit, getActiveMode, scene, selection,
    extensions: enabled.pathEdit, selectTool: selectToolOpts,
  });
  const workerLodRef = useRef<WorkerLod | null>(null);
  const picking = useScenePicking({ scene, selection, descriptor, props, viewRef, selectTool: selectToolWithDefaults, kinds, canvasApiRef, workerLodRef });
  const { adapter, boundsOf, planeOfNode } = picking;
  const getNodeAtPointRef = useLatest(picking.getNodeAtPoint);
  const tools = useSceneCanvasTools({
    props: props as SceneCanvasToolProps, move: picking.moveOptions, enabled, traits,
    build: { scene, adapter, poseDescriptor: descriptor, picking, selection, selectTool: selectToolWithDefaults, canvasApiRef, insertNodeFactories: traits.props.insertNodeFactories },
  });

  // The wrapper's `<InputScope>` provides it.
  const actionsRegistry = useActionsRegistry();
  const { dispatcher, resolveAll, resolverRef, gestureSource, previewIdsExtra, previewPoseExtra } = useCanvasDispatcher(actionsRegistry, scene as Scene<unknown, string, unknown>);
  useMagnificationCheck(scene as Scene<unknown, string, unknown>);

  // An inline `layers` object is new each render; a new one rebuilds the overlays, which drops their caches.
  const givenLayers = useStableByContent(props.layers, deepEqual);
  const layers = useStandInLayers(scene, internalCanvasRef, givenLayers);
  const layered = useSceneCanvasLayers({
    layers, presetLayers: enabled.layers, targetScale: deviceProfile.targetScale, scene, adapter, poseDescriptor: descriptor,
    enteredGroup: picking.enteredGroup, alphaFor: props.alphaFor, paintOverrides: props.animator, boundsOf, planeOfNode,
    poseTransition: props.poseTransition, previewIds: previewIdsExtra, dispatcher, snapReadout: props.snap?.readout !== false, snapReadoutStyle: props.snap?.readoutStyle, pathEditState,
    slops: debug !== undefined && debug !== false && debug.slops === true,
    boundsIncludeStroke: props.geometry?.boundsIncludeStroke ?? true, selectTool: selectToolOpts, selectionChrome: enabled.selectionChrome, lodState: picking.lodState, tiles: props.tiles as Readonly<Record<string, TileOptions>> | undefined, redrawOn: props.redrawOn,
  });
  const workerSurface = useSceneWorkerSurface(props, scene as Scene<unknown, string, unknown>, previewIdsExtra, layered.sceneSlot, workerLodRef);
  const redrawOn = useSceneRedrawSources({ props, scene, heldModifiers, departures: layered.departures });

  const chrome = useSceneCanvasChrome({
    source: {
      getMode: getActiveMode, getFocused: props.getFocused, getModifiers: heldModifiers.get,
      resizable: selectToolOpts?.resize?.resizable,
      editingAnchors: () => pathEditState.getEditingId() !== '', device: deviceProfile,
      getHiddenChrome: () => hiddenChromeOf(tools.tools),
    },
    rules: { enabled, selectable, chromeVisibility: props.chromeVisibility },
    hover: {
      canvasApiRef, nodeAtPointRef: getNodeAtPointRef, scene, subscribeView: viewState.subscribeView,
      ...(props.onHover ? { onChange: props.onHover } : {}),
    },
    selection: selection.current as readonly NodeId[], viewRef, dispatcher,
  });

  const { ingest, clipboard: ingestionClipboard, handlers: ingestionHandlers } = useCanvasIngestion(adapter, () => actionsRegistry, props.ingestion, enabled.contentHandlers);
  const { views: addedViews, addView, viewAt, aimOf, setAim } = useAddedViews();
  // The consumer's handle extends the primitive's with `ingest`, which needs the action stack.
  const { handleRef, ready: canvasReady } = useSceneCanvasHandle({
    ref, elementRef: internalCanvasRef, apiRef: canvasApiRef, onElement: chrome.trackHoverOn,
    ingest, resolveAll, viewAnimation, camera, addView, viewAt, aimOf, setAim, setPathEdit,
  });
  const sampling = useSceneViewSampling(layered.layers.scene, scene, props);
  const viewInputs = useSurfaceViewInputs({ picking, scene: scene as Scene<unknown, string, unknown>, selection, resizeHandles: layered.resizeHandles, selectionChrome: enabled.selectionChrome,
    descriptor: descriptor as PoseDescriptor<unknown>, chromeCaps: chrome.chromeCaps, rotationBadge: layered.rotationBadge, sampling,
  });

  return (
    <CanvasKitProviders viewInputs={viewInputs}>
      <Canvas<TPose>
        ref={handleRef} adapter={adapter} selection={selection} poseDescriptor={descriptor}
        tools={tools.painted} layers={layered.layers}
        // The chrome's bounds are the picker's: a node on a parallax plane is
        // boxed where the plane draws it, and a `geometry.boundsOf` reaches both.
        boundsOf={boundsOf} boundsOfPose={picking.boundsOfPose}
        getIsVisible={chrome.getIsVisible}
        // The gesture surface behind `helpersRef.getGestureBounds()` /
        // `subscribeGestures()` — Canvas has no dispatcher of its own.
        gestureSource={gestureSource}
        previewPoseExtra={previewPoseExtra} drawnNow={picking.drawnNow}
        {...(debug !== undefined ? { debug: canvasDebug(debug) } : {})}
        contentVersion={scene.getVersion} layerVisibility={props.layerVisibility} layerOrder={props.layerOrder}
        viewState={viewState} redrawOn={redrawOn} worker={workerSurface}
        {...canvasPassThrough(props)}
      />
      <DevHuds
        cursorCoords={props.cursorCoordsHud} pick={props.pickHud} modality={props.modalityHud}
        canvasRef={internalCanvasRef} canvasApiRef={canvasApiRef}
        detachedInput={props.paintInto ? props.inputElement ?? null : undefined}
        viewRef={viewRef} pickEvery={picking.pickEveryIn} pickBest={picking.pickBestIn} version={scene.getVersion}
      />
      <GestureReason dispatcher={dispatcher} canvasRef={internalCanvasRef} viewRef={viewRef} canvasApi={canvasReady ? canvasApiRef.current : null} atPointer={props.clientToWorld !== undefined} />
      <SceneCanvasInput
        props={{ ...props, ...traits.props } as SceneCanvasInputOptions} scene={scene as Scene<unknown, string, unknown>}
        selection={selection} descriptor={descriptor as PoseDescriptor<unknown>}
        picking={{ ...picking, adapter: adapter as unknown as BridgeAdapter }} nodeAtPointRef={getNodeAtPointRef}
        tools={tools} heldModifiers={heldModifiers} viewOn={enabled.has('view')} camera={{ viewState, viewAnimation }}
        dispatcher={dispatcher} resolverRef={resolverRef} pathEdit={{ state: pathEditState }} content={{ publish: publishContent, gestureSource, previewPoseExtra, picking, sceneSlot: layered.sceneSlot, inWorker: props.worker !== undefined } as ContentSource}
        chrome={chrome} overlay={layered} ingestionClipboard={ingestionClipboard} ingestionHandlers={ingestionHandlers} debug={debugOverride}
        canvas={{ elementRef: internalCanvasRef, apiRef: canvasApiRef, ready: canvasReady }} snapSources={enabled.snapSources} snapStore={layered.snapStore}
      />
      <SurfaceDeclarations views={props.views} entries={contributionEntries(tools.tools)} added={addedViews} />
      <PresetComponents parts={enabled.components} scene={scene as Scene<unknown, string, unknown>} canvasRef={internalCanvasRef} paintsInto={!!props.paintInto} canvas={tools.buildCtx} />
      <DepRank rank={CHILD_DEP_RANK}>{props.children}</DepRank>
    </CanvasKitProviders>
  );
}

const SceneCanvasInnerForwardRef = forwardRef(SceneCanvasInner);

// The canvas's input scope sits above `SceneCanvasInner`, whose own hooks
// (`useTools` among them) must already read this canvas's tool and registries.
// Its device profile too, so the canvas and everything under it share one.
function SceneCanvasWrapper<TData, TLayer extends string, TPose>(
  { device, ...props }: SceneCanvasProps<TData, TLayer, TPose>, ref: React.ForwardedRef<SceneCanvasApi>,
) {
  return (
    <InputScope yoke={props.yoke}>
      <DeviceProfileProvider value={device}>
        <ViewRegistryProvider>
          <ToolsScope>
            <SceneCanvasInnerForwardRef {...(props as SceneCanvasProps<unknown, string, unknown>)} ref={ref} />
          </ToolsScope>
        </ViewRegistryProvider>
      </DeviceProfileProvider>
    </InputScope>
  );
}

// Marked pure so a bundle that never mounts a canvas drops it.
/**
 * The canvas component: renders a `Scene` and wires the interaction stack
 * around it.
 *
 * Mounted bare it renders the scene, keeps a selection no input sets, and
 * runs a gesture dispatcher for whatever bindings the consumer adds. The
 * `features` presets turn the kit's behavior on — `features={[presets.draw]}`
 * is the whole editor: navigation, tools, standard actions and their keys,
 * selection chrome. Only the presets it is handed reach its bundle. This is
 * the intended entry point; the lower-level primitives it composes are not
 * part of the public surface.
 *
 * Its ref exposes a `SceneCanvasApi` for the imperative operations that do not
 * fit a prop (view control, hit queries, redraw requests).
 */
export const SceneCanvas = /* @__PURE__ */ forwardRef(SceneCanvasWrapper) as <
  TData, TLayer extends string, TPose,
>(
  props: SceneCanvasProps<TData, TLayer, TPose> & { ref?: React.Ref<SceneCanvasApi> },
) => ReturnType<typeof SceneCanvasInner>;

export { DEFAULT_HANDLE_SIZE } from './SceneCanvas/props';
export { VIEW_TOOLS } from './SceneCanvas/builtinToolSets';
export { mergeLayersWithDefaults } from './SceneCanvas/mergeLayers';
export type {
  SceneCanvasProps, SceneCanvasHit, SceneCanvasLayers, SceneCanvasLongPress, BuiltinToolId,
} from './SceneCanvas/props';
export type { CoordTraceEntry } from './SceneCanvas/coordTrace';
