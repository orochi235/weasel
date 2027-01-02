import { useLatest } from '@weasel-js/react';
import { createLongPressStore, type ActionsRegistry, type Dispatcher, type TraceRing, type WorldPoint } from '@weasel-js/routing';
import {
  useActionsRegistry, useDepRegistry, useGestureDispatcher, type DepRegistry, type HeldPointerFeed,
} from '@weasel-js/routing/react';
import { routedEntries } from '@weasel-js/routing/internal';
import type { Affordance } from 'affordances/types';
import type { SelectionChrome } from '../hitTargets/selectionChrome';
import { EMPTY_CHROME_STATE } from 'core/selection/chromeState';
import type { View } from 'core/viewport/view';
import type { RuleCtx } from 'domains/chrome-caps';
import type React from 'react';
import { useCallback, useLayoutEffect, useEffect, useInsertionEffect, useMemo, useState } from 'react';
import type { Contribution } from '../../tools/overlayBinding';
import type { ToolsApi } from '../../tools/overlayBinding';
import { useDispatchDepSources } from '../deps/dispatchSources';
import { anchorStateFrom, buildAffordanceAt, buildClassifyTarget, layerAffordance } from '../hitTargets/affordanceAt';
import { useChromeAffordances } from './useChromeAffordances';
import type { CanvasExtensionApi, SceneCanvasApi } from '../extension/canvasExtension';
import { useKitSettingsDepSource } from '../deps/kitSettings';
import { useOptionalViewRegistry, type ViewRegistry } from '../subviews/viewRegistry';
import { useSurfaceRouting } from './useSurfaceRouting';
import { FALLBACK_MAPPING, type CoordMapping, type CoordTraceEntry } from './coordTrace';
import type { SceneCanvasLongPress } from './props';
import { VIEW_MARKER_DRAG, VIEW_MARKER_ENTRY_ID } from '../../domains/viewports/viewMarkerDrag';

/** What `<SceneCanvas>` hands {@link useSceneGestureDispatcher}. */
export interface SceneGestureDispatcherInputs {
  canvasRef: React.RefObject<HTMLElement | null>;
  /** Handed the held pointers while the listeners are attached: what edge panning drives. */
  heldPointer?: (feed: HeldPointerFeed | null) => void;
  /** What the pointer's world point is held to, last: edge panning's limit on a drag. */
  clampWorld?: (world: { x: number; y: number }) => { x: number; y: number };
  /** Holds the full `CanvasExtensionApi` so the gesture dispatcher can call
   *  `requestRedraw()` between pointer events. */
  canvasApiRef: React.RefObject<CanvasExtensionApi | null>;
  tools: ToolsApi;
  /** Always-live entries the canvas installs beside `tools` — the selection's
   *  `move` / `transform` bindings. Ahead of the tools' ambient entries, so a
   *  tie at one specificity goes to the kit's. */
  contributions: readonly Contribution[];
  enabled: boolean;
  /** When false, the dispatcher leaves keyboard listeners unattached so
   *  keyboard-bound actions never fire. Wired to `enableKeybindings`. */
  keyboard: boolean;
  /** Take the keyboard on mount. Wired to `claimKeys`. */
  claimKeys: boolean;
  selectionRef?: React.RefObject<import('@weasel-js/routing').SelectionApi>;
  boundsOf?: (id: string) => import('core/viewport/fitViewToBounds').Bounds | null;
  /** The parallax plane a node is drawn through, under the surface's camera —
   *  so path anchors are hit where the plane draws them. */
  planeOfNode?: (id: string) => import('core/viewport/parallax').PlaneMap | null;
  pickEvery?: (world: WorldPoint) => string[];
  /** Single topmost hit (collapses parent/child via `topmostOf`), used to
   *  classify the body under the pointer. Must match the select tool's own
   *  resolution so a child node isn't misclassified by its parent's selection.
   *  Falls back to `pickEvery`'s last id when absent. */
  pickBest?: (world: WorldPoint) => string | null;
  /** Resolves a hit node id to its routing-trait kind, so the body
   *  classification carries `kind` alongside `bodyTarget` and the
   *  `kind:<k>` / `kind:<k>:selected` target forms can match. Absent when
   *  the consumer opted out of routing (`routing={[]}`). */
  kindOfNode?: (id: string) => string | undefined;
  /** The node a double-click on a hit names (`doubleClickTarget`), for the classification. */
  doubleClickNames?: (hitId: string) => string;
  viewRef?: React.RefObject<View>;
  /** Pre-created dispatcher to pump events into. When omitted,
   *  `useGestureDispatcher` creates one internally (legacy path). */
  dispatcher?: Dispatcher;
  resolverRef?: React.RefObject<SceneCanvasApi['resolveAll'] | null>;
  /** Where `clientToWorld` records its conversions; null records none. */
  coords: () => TraceRing<CoordTraceEntry> | null;
  /** Chrome-caps visibility resolver factory. Threaded into
   *  `buildAffordanceAt` so the hit-test pipeline gates corner / rotate /
   *  anchor affordances on the same chrome ids the renderer uses. */
  getIsVisibleForCanvas?: () => (id: string) => boolean;
  /** Live RuleCtx factory. Threaded into `useGestureDispatcher` so the
   *  dispatcher's eligibility filter sees the same mode/capabilities/selection
   *  view of the world that chrome-caps does. */
  getRuleCtx?: () => RuleCtx | undefined;
  /** `DeviceProfile.targetScale`, so the affordance grab zones resolve to the
   *  same sizes the chrome paints at. */
  targetScale?: number;
  /** Consumer override for the corner-handle grab radius
   *  (`selectTool.handleHitRadius`). Undefined takes the device-scaled size. */
  handleHitRadius?: number;
  /** `selectTool.resize.edgeHandles`: resize handles at the edge midpoints. Default true. */
  edgeHandles?: boolean;
  /** The rotate badge the selection overlay paints, grabbable where drawn. */
  policy?: import('../hitTargets/selectionChrome').SelectionAffordancePolicy | undefined;
  rotationBadge?: { distancePx: number; sizePx: number } | null;
  /** What says where the selection chrome is grabbed; absent, a press grabs only anchors and layers. */
  selectionChrome?: SelectionChrome;
  /** Receives the affordances this mounter hit-tests, for the slops overlay. */
  chromeAffordancesRef?: React.MutableRefObject<readonly Affordance[]>;
  /** Fires on every synthesized double click, in world coords. Backs the
   *  `onDoubleClick` prop — see the option's doc on
   *  `UseGestureDispatcherOptions` for why it's an observer, not a binding. */
  onDoubleClick?: (world: { x: number; y: number }, viewId: string | null) => void;
  /** Fires after every synthesized click. Backs the `onClick` prop. */
  onClick?: (world: { x: number; y: number }, viewId: string | null) => void;
  /** Backs `<SceneCanvas longPress>`. */
  longPress?: SceneCanvasLongPress;
}

type AffordanceInputs = Pick<
  SceneGestureDispatcherInputs,
  | 'canvasApiRef' | 'selectionRef' | 'boundsOf' | 'planeOfNode' | 'viewRef' | 'getIsVisibleForCanvas'
  | 'targetScale' | 'handleHitRadius' | 'edgeHandles' | 'rotationBadge' | 'policy' | 'selectionChrome' | 'chromeAffordancesRef'
>;

/** What a press on the canvas grabs: a registered layer's widget, else a piece of the
 *  selection chrome. */
function useAffordanceAt(inputs: AffordanceInputs, depRegistry: DepRegistry, viewRegistry: ViewRegistry | null) {
  const {
    canvasApiRef, selectionRef, boundsOf, planeOfNode, viewRef, getIsVisibleForCanvas,
    targetScale, handleHitRadius, edgeHandles, rotationBadge, policy, selectionChrome, chromeAffordancesRef,
  } = inputs;
  // `getAnchorState` thunk for `buildAffordanceAt` — reads the live
  // `editAnchors` dep from the registry at call time.
  const depRegistryRef = useLatest(depRegistry);
  const planeOfNodeRef = useLatest(planeOfNode);
  const getAnchorState = useMemo(() => anchorStateFrom(
    () => depRegistryRef.current,
    (id) => planeOfNodeRef.current?.(id) ?? null,
  ), [depRegistryRef, planeOfNodeRef]);

  // Build the `affordanceAt` thunk. Takes world coords and delegates to
  // `buildAffordanceAt` for handle hit-testing.
  const affordances = useChromeAffordances({ targetScale, handleHitRadius, edgeHandles, rotationBadge, policy, getAnchorState, selectionChrome });
  useInsertionEffect(() => {
    if (chromeAffordancesRef) chromeAffordancesRef.current = affordances;
  });
  const affordanceAt = useMemo(() => {
    if (!selectionRef || !boundsOf || !viewRef) return undefined;
    return buildAffordanceAt({
      // The canvas's own view chrome, built once by its helpers — not a
      // second construction here that has to agree with the painted one.
      getChromeState: () => viewRegistry?.surface()?.chromeState() ?? EMPTY_CHROME_STATE,
      // Radii are declared in screen pixels and converted against this view.
      getView: () => viewRef.current ?? { x: 0, y: 0, scale: { x: 1, y: 1 } },
      affordances,
      paintsChrome: (slot) => viewRegistry?.surface()?.paintsChrome?.(slot) ?? true,
      // Chrome-caps resolver: keep the affordance hit-test in sync with what
      // the renderer is actually painting. Without this, a click on a (no
      // longer visible) resize handle position still classifies as a resize
      // handle — e.g. an anchor drag in path-edit mode resizes the path's
      // bounding box instead of moving the anchor.
      ...(getIsVisibleForCanvas ? { getIsVisible: () => getIsVisibleForCanvas() } : {}),
    });
  }, [selectionRef, boundsOf, viewRef, affordances, getIsVisibleForCanvas, viewRegistry]);

  return useMemo(() => {
    // Note this is NOT gated on `affordanceAt` being built: registered layers
    // produce affordances of their own, and a consumer with no selection
    // chrome (a canvas that is nothing but a HUD, say) still needs those.
    return (worldPoint: { x: number; y: number }) => {
      // What the frame paints gets first refusal, topmost first: slot and
      // registered layers by their hit-tests, root markers by their grabs, in
      // the order and under the gate the surface paints them. A layer's hit
      // becomes an `AffordanceHit` whose kind names the layer, carrying
      // whatever its hit-test resolved — which is how `@weasel-js/hud` routes
      // a press on one of its widgets to its own action instead of the active
      // tool. The kit's own selection chrome is asked last.
      const surface = viewRegistry?.surface();
      if (surface) {
        const top = surface.pressAt(worldPoint.x, worldPoint.y);
        if (top) return top;
      } else {
        const extra = canvasApiRef.current?.hitTestExtras?.(worldPoint.x, worldPoint.y);
        if (extra) return layerAffordance(extra.layerId, extra.hit);
      }
      return affordanceAt ? affordanceAt(worldPoint) : null;
    };
  }, [affordanceAt, canvasApiRef, viewRegistry]);
}

/** Markers take presses only while the surface binds the marker drag, in the
 *  routed tools or beside a takeover: `actions={null}` leaves it out. */
function useMarkerGate(
  viewRegistry: ViewRegistry | null, ambient: readonly Contribution[], contributions: readonly Contribution[],
  actions: ActionsRegistry | null,
): void {
  const installed = [...ambient, ...contributions].some((entry) => entry.id === VIEW_MARKER_ENTRY_ID);
  const installedRef = useLatest(installed);
  const actionsRef = useLatest(actions);
  // A muted drag action lists as absent, and a marker that cannot be dragged must not take the press.
  useEffect(() => viewRegistry?.gateMarkers(() => installedRef.current
    && (actionsRef.current?.list().some((a) => a.id === VIEW_MARKER_DRAG) ?? true)), [viewRegistry, installedRef, actionsRef]);
}

/** Which body a world point lands on, its selection state, and its routing kind. */
function useClassifyTarget(
  inputs: Pick<SceneGestureDispatcherInputs, 'selectionRef' | 'pickEvery' | 'pickBest' | 'viewRef' | 'doubleClickNames'>,
  kindOfNodeRef: { readonly current: SceneGestureDispatcherInputs['kindOfNode'] },
) {
  const { selectionRef, pickEvery, pickBest, viewRef } = inputs;
  // Stable refs for the optional thunk inputs so the thunks themselves are
  // stable function identities across renders (no need to pass them as deps).
  const pickEveryRef = useLatest(pickEvery);
  const pickBestRef = useLatest(pickBest);
  const doubleClickNamesRef = useLatest(inputs.doubleClickNames);
  // Build the `classifyTarget` thunk. Takes world coords and delegates to
  // `buildClassifyTarget`.
  return useMemo(() => {
    if (!selectionRef || !pickEvery || !viewRef) return undefined;
    return buildClassifyTarget(
      () => selectionRef.current?.current ?? [],
      // Use the select tool's own topmost-hit resolution (`topmostOf`,
      // which collapses parent/child) so a child body is classified by ITS
      // OWN selection — not its parent's.
      (world: WorldPoint) => {
        if (pickBestRef.current) return pickBestRef.current(world);
        const ids = pickEveryRef.current?.(world) ?? [];
        return ids.length > 0 ? ids[ids.length - 1] : null;
      },
      // Node kind comes from the routing trait — the same classifier that
      // names `Hit.kind` — so `target: 'kind:text'` on a binding speaks the
      // vocabulary the consumer already declared in `routing`, rather than a
      // second one invented for bindings. `routing={[]}` opts out and leaves
      // every `kind:` target unmatchable.
      (id: string) => kindOfNodeRef.current?.(id),
      (id: string) => doubleClickNamesRef.current?.(id) ?? id,
    );
  }, [selectionRef, pickEvery, viewRef, pickBestRef, pickEveryRef, kindOfNodeRef, doubleClickNamesRef]);
}

/** Runs this canvas's gesture dispatcher over its tools, contributions, and chrome. */
export function useSceneGestureDispatcher(inputs: SceneGestureDispatcherInputs): void {
  const {
    canvasRef, canvasApiRef, tools, contributions, enabled, keyboard, claimKeys,
    kindOfNode, dispatcher, coords, getRuleCtx, onDoubleClick, onClick,
    longPress: { duration: longPressDuration, haptics: longPressHaptics } = {},
  } = inputs;
  const registry = useActionsRegistry();
  const depRegistry = useDepRegistry();
  const viewRegistry = useOptionalViewRegistry();
  const entriesById = useMemo<ReadonlyMap<string, Contribution>>(() => {
    const routed = routedEntries<Contribution>({ tools: tools.registry, contributions, ambient: tools.ambient });
    return new Map([...routed].map(([id, { entry }]) => [id, entry]));
  }, [tools.registry, tools.ambient, contributions]);

  const kindOfNodeRef = useLatest(kindOfNode);
  useMarkerGate(viewRegistry, tools.ambient, contributions, registry);

  const affordanceWithLayers = useAffordanceAt(inputs, depRegistry, viewRegistry);
  const classifyTarget = useClassifyTarget(inputs, kindOfNodeRef);

  // Through the handle, so a `clientToWorld` override on the canvas applies.
  const clampWorldRef = useLatest(inputs.clampWorld);
  const clientToWorld = useCallback((clientX: number, clientY: number): { x: number; y: number } | null => {
    const api = canvasApiRef.current;
    const ring = coords();
    const recording = ring?.recording();
    let mapping: CoordMapping = FALLBACK_MAPPING;
    const at = api ? api.clientToWorld(clientX, clientY, recording ? (used) => { mapping = used; } : undefined)
      : [clientX, clientY] as const;
    if (!at) return null;
    const world = { x: at[0], y: at[1] };
    if (recording && ring) ring.push({ ts: Date.now(), clientX, clientY, ...mapping, world });
    return clampWorldRef.current?.(world) ?? world;
  }, [canvasApiRef, coords, clampWorldRef]);

  // Stable callback that asks the canvas to redraw. Reads via ref so the
  // identity stays stable while the underlying API binds after mount.
  const requestRedraw = useCallback(() => {
    canvasApiRef.current?.requestRedraw?.();
  }, [canvasApiRef]);

  // The painted tier's channel, read live for the same reason — the handle it
  // lives on binds after mount.
  const paintedCursor = useCallback(() => canvasApiRef.current?.paintedCursor, [canvasApiRef]);
  const cursorSink = useCallback(() => canvasApiRef.current?.cursorSink, [canvasApiRef]);

  // The pending long-press, published as the `longPress` dep for feedback.
  const [longPressState] = useState(createLongPressStore);
  const longPress = useMemo(() => ({
    state: longPressState,
    ...(longPressDuration !== undefined ? { duration: longPressDuration } : {}),
    ...(longPressHaptics !== undefined ? { haptics: longPressHaptics } : {}),
  }), [longPressState, longPressDuration, longPressHaptics]);

  const routing = useSurfaceRouting(viewRegistry);

  // Hover cursors live in `useGestureDispatcher`'s hover-cursor pump:
  // affordance hits carry `AffordanceHit.cursor` (set by `buildAffordanceAt`),
  // and everything else is predicted via `Dispatcher.resolveOnly` +
  // `Action.cursor`. Nothing SceneCanvas-specific remains here.
  const resolveAll = useGestureDispatcher({
    canvasRef,
    actions: registry!,
    entriesById,
    enabled,
    keyboard,
    claimKeys,
    affordanceAt: affordanceWithLayers,
    classifyTarget,
    dispatcher,
    clientToWorld,
    requestRedraw,
    paintedCursor,
    cursorSink,
    getRuleCtx,
    onClick,
    onDoubleClick,
    longPress,
    heldPointer: inputs.heldPointer,
    ...routing,
  });
  const { resolverRef } = inputs;
  useLayoutEffect(() => {
    if (!resolverRef) return;
    resolverRef.current = resolveAll;
    return () => { resolverRef.current = null; };
  }, [resolverRef, resolveAll]);
  useDispatchDepSources(longPressState, classifyTarget, kindOfNodeRef);
  useKitSettingsDepSource();
}
