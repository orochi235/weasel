/**
 * The seam between a canvas surface and the views drawn on it.
 *
 * Traffic runs both ways: the surface attaches a handle onto its frame and its
 * layer stack, and each view registers what it contributes back — the viewport
 * node it paints into and the record the gesture dispatcher routes its events
 * to. Both sides are thunks, read at draw and dispatch time, so neither can
 * serve the other a frame that has already moved.
 */
import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react';
import type { Dims, RenderLayer } from 'core/layers/render';
import type { AffordanceHit } from '@weasel-js/routing';
import type { ChromeState } from 'core/selection/chromeState';
import { IDENTITY_VIEW, type View } from 'core/viewport/view';
import type { ViewportLayer } from 'domains/viewports/viewportLayer';
import type { DispatcherViewTarget } from '@weasel-js/routing/internal';
import { createViewResolver, viewContains, type ViewResolver } from 'domains/viewports/viewResolver';
import { createEmitter } from '@weasel-js/registry';
import { viewWorldToScreen } from '@weasel-js/geom';
import type { ViewAt } from '../extension/canvasExtension';
import { aimRectOf, isRectAim, rectAim, viewForAim, type ViewAim } from 'domains/viewports/aim';
import { createViewMarkerRegistry, type RegisteredMarker, type ViewMarkerRegistry } from './viewMarkers';
import { createViewIdClaims } from '../pixelReads/viewIdClaims';
import type { CanvasHelpers } from '../viewWiring/useViewHelpers';

export type ChromeLayerSlot = 'selectionOverlay' | 'pathEditingOverlay';

/**
 * What a view needs from the surface hosting it.
 *
 * @internal Attached by the surface, read by `<CanvasView>`.
 */
export interface SurfaceHandle {
  /** A client point in the surface's own world — the conversion the surface
   *  itself makes, its `clientToWorld` override included. Null where it has none. */
  clientToWorld(clientX: number, clientY: number): [number, number] | null;
  /** The outer camera. */
  view(): View;
  /** The canvas's CSS-pixel size. */
  dims(): Dims;
  layerData?(): unknown;
  /** The stack a view paints through its own camera, unless it narrows it. */
  layers(): readonly RenderLayer<unknown>[];
  requestRedraw(): void;
  /** The canvas's own view chrome — its selection, its overlay-aware bounds.
   *  What a `<CanvasView>` answers for itself, answered for view zero. */
  chromeState(): ChromeState;
  helpers?(): CanvasHelpers<unknown> | null;
  paintsChrome?(slot: ChromeLayerSlot, stack?: readonly RenderLayer<unknown>[]): boolean;
  /**
   * What a press at a world point takes in a frame: the topmost entry of `stack` that claims it, walked from the
   * top. A marker's layer answers through `marker`, which returns its grab, `null` for a miss, or `undefined` for a
   * layer that is no marker's; any other is asked its `hitTest` if it is one of the surface's slot or registered
   * layers. `view`, `dims` and `data` are the asking frame's; `data`'s `getIsVisible` is the chrome predicate.
   */
  pressIn(
    worldX: number,
    worldY: number,
    view: View,
    dims: Dims,
    data: unknown,
    /** The layers the asking frame paints, in the order it paints them, after its own layer gate. A layer asked
     *  on a frame it was not drawn in answers for the wrong pixels. */
    stack: readonly RenderLayer<unknown>[],
    marker: (layer: RenderLayer<unknown>) => AffordanceHit | null | undefined,
  ): AffordanceHit | null;
  /** {@link SurfaceHandle.pressIn} on the surface's own frame and its whole painted stack — slots, root markers,
   *  views and registered layers, after its `layerVisibility` and `layerOrder`. With `under`, the layer of a view
   *  it paints, only the entries painted over it. */
  pressAt(worldX: number, worldY: number, under?: RenderLayer<unknown>): AffordanceHit | null;
  /** The surface's complete painted stack, in paint order. */
  painted(): readonly RenderLayer<unknown>[];
  /** Whether a registered layer claims a canvas-local point on the surface's
   *  own frame, so that it is theirs even inside a view's rect. With `view`,
   *  the layer of a view the surface paints, only those painted over it. */
  claimsAbove(x: number, y: number, view?: RenderLayer<unknown>): boolean;
  /** The root camera's input write: clamped, forwarded when controlled, and ending a glide. */
  setView?(next: View): void;
  /** Whether {@link SurfaceHandle.setView} goes anywhere: `false` while the root camera is controlled with no
   *  `onViewChange`. Absent with `setView` means it always does. */
  canSetView?(): boolean;
}

/**
 * A client point in the surface's CSS pixels, from its top-left: the surface's
 * own world point put back through its camera, so a `clientToWorld` override
 * reaches every view declared on it. Null where the surface maps no point.
 *
 * @internal
 */
export function surfaceLocal(
  surface: Pick<SurfaceHandle, 'clientToWorld' | 'view'> | null,
  clientX: number,
  clientY: number,
): { x: number; y: number } | null {
  if (!surface) return { x: clientX, y: clientY };
  const world = surface.clientToWorld(clientX, clientY);
  return world && viewWorldToScreen(surface.view(), { x: world[0], y: world[1] });
}

/**
 * What one view contributes to the surface hosting it.
 *
 * @internal Written by `<CanvasView>`, read by the surface. Consumers declare
 *   a view, not a registration.
 */
export interface ViewRegistration {
  id: string;
  /** The view this one is nested in: listed, painted and hit after it, and
   *  its `layer` measures itself from that view's rect and camera. */
  parent?: string;
  /**
   * Paint and hit order, low to high. Views declared as props take their array
   * index; a view mounted as a child takes `Infinity`, so it lands after them
   * however React happens to order the mount effects.
   */
  order: number;
  /** The viewport node this view paints into. Its `resolvable` is what routes
   *  input here. */
  layer: ViewportLayer<unknown>;
  /** `false` keeps input over the view on the canvas beneath it. */
  interactive: boolean;
  /** Whether this view draws from another view and is skipped by source lookup. */
  followsView?(): boolean;
  /** Hold the camera within its limits for the current frame size. */
  reclamp?(): void;
  /** `false` leaves `layer` for a host to draw — a HUD window's interior — so
   *  the surface does not paint it too. */
  paint: boolean;
  /** Everything about dispatching to this view except its id. */
  target: Omit<DispatcherViewTarget, 'id'>;
  /** Whether a scene layer reaches the screen in this view. For input that
   *  reaches a view without a dispatch — hover — so it judges this view's
   *  paint rather than the surface's. */
  layerIsPainted(layerId: string): boolean;
  /** Where this view paints each scene layer, higher being nearer the top, or null for the document's order. */
  layerRanks(): ReadonlyMap<string, number> | null;
  /** The layers this view draws, in order — what a view nested in it paints
   *  from. */
  drawnLayers(): readonly RenderLayer<unknown>[];
  /** Where a point of this view's world sits on the canvas, in its CSS px from the top-left: where the DOM
   *  half of an overlay a gesture here posts (`<GestureReason>`) goes. */
  worldToCanvas(x: number, y: number): { x: number; y: number };
  /** Whether the view keeps its camera or its aim; the other is derived. */
  held: 'camera' | 'aim';
  /** What the view shows: the aim it holds, or its camera's. */
  aim(): ViewAim;
  /** `false` for an aim the view cannot read, or one with nowhere to go. */
  setAim(aim: ViewAim): boolean;
  /** Whether a write to the view's aim goes anywhere: `false` for a controlled or derived camera with no
   *  `onViewChange`, or a held aim with no `onAimChange`. Read live. */
  canSetAim(): boolean;
}

type SubscribeFrame = (fn: (time: number) => void) => () => void;

/** @internal */
export interface ViewRegistry extends ViewMarkerRegistry {
  /** Returns an unregister. `owner` is one object per mounted view, the same across the registrations it rebuilds,
   *  which an id handed on in the same task goes back to. */
  register(reg: ViewRegistration, owner: object): () => void;
  /** Live registrations in paint order, each nested view after the view it
   *  is nested in. */
  list(): readonly ViewRegistration[];
  /** The live registration with `id`, if any. */
  get(id: string): ViewRegistration | undefined;
  /** The innermost view the current stack places under a canvas-local point, by its live bounds. */
  viewAt(at: { x: number; y: number }, opts?: { except?: string }): ViewAt;
  /** What view `id` shows (`null`: the surface's root), or `null` while there is no such view. */
  aimOf(id: string | null): ViewAim | null;
  /** Point view `id` at `aim`; `false` when it cannot. */
  setAim(id: string | null, aim: ViewAim): boolean;
  /** Whether a write to view `id`'s aim goes anywhere; see {@link ViewMarkerHost.canSetAim}. */
  canSetAim(id: string | null): boolean;
  /** Bumped whenever the list changes. Pair with {@link ViewRegistry.subscribe}
   *  for `useSyncExternalStore`. */
  getVersion(): number;
  subscribe(fn: () => void): () => void;
  /** Which view a client point belongs to, sticky for a captured pointer.
   *  One per surface: every caller that routes input — the dispatcher, pinch,
   *  hover — must agree about where a point landed. */
  readonly resolver: ViewResolver;
  /** The hosting surface, or `null` before one attaches. */
  surface(): SurfaceHandle | null;
  /** Returns a detach, which leaves a handle attached since alone. */
  attachSurface(handle: SurfaceHandle, subscribeFrame?: SubscribeFrame): () => void;
  /** Observe completed paints from whichever canvas is attached. */
  subscribeFrame: SubscribeFrame;
}

export const AddedViewRegistrationContext = createContext<((layer: ViewRegistration['layer'] | undefined) => void) | null>(null);

const ViewRegistryContext = createContext<ViewRegistry | null>(null);

function createSurfaceAttachment(surfaceRef: { current: SurfaceHandle | null }): Pick<
  ViewRegistry, 'surface' | 'subscribeFrame' | 'attachSurface'
> {
  const frames = createEmitter<[number]>();
  return {
    surface: () => surfaceRef.current,
    subscribeFrame: frames.subscribe,
    attachSurface: (handle, subscribeFrame) => {
      surfaceRef.current = handle;
      const off = subscribeFrame?.((time) => {
        if (surfaceRef.current === handle) frames.emit(time);
      });
      return () => {
        off?.();
        if (surfaceRef.current === handle) surfaceRef.current = null;
      };
    },
  };
}

/** A host-drawn view keeps its place among the views ordered by the surface. */
function viewsOnScreen(all: ViewRegistration[], surface: SurfaceHandle | null): ViewRegistration[] {
  if (!surface) return all;
  const byLayer = new Map(all.filter((r) => r.paint).map((r) => [r.layer as RenderLayer<unknown>, r]));
  const painted = surface.painted().flatMap((layer) => {
    const reg = byLayer.get(layer);
    return reg ? [reg] : [];
  });
  const shown = new Set(painted);
  let next = 0;
  return all.filter((r) => !r.paint || shown.has(r)).map((r) => (r.paint ? painted[next++]! : r));
}

/** Mounts the registry for one surface. `<SceneCanvas>` mounts one; a view
 *  declaring itself as a child must be inside it. */
export function ViewRegistryProvider({ children }: { children: ReactNode }) {
  const entriesRef = useRef(new Map<ViewRegistration, number>());
  const seqRef = useRef(0);
  const ownerOrderRef = useRef(new WeakMap<object, number>());
  const versionRef = useRef(0);
  const surfaceRef = useRef<SurfaceHandle | null>(null);
  const markersRef = useRef(new Set<RegisteredMarker>());

  const surfaceAttachment = useMemo(() => createSurfaceAttachment(surfaceRef), [surfaceRef]);
  const registry = useMemo<ViewRegistry>(() => {
    const listeners = createEmitter();
    const changed = (): void => {
      versionRef.current++;
      listeners.emit();
    };
    const ordered = (): ViewRegistration[] => nestedOrder([...entriesRef.current.keys()].sort((a, b) => (
      a.order - b.order || entriesRef.current.get(a)! - entriesRef.current.get(b)!
    )));
    const onScreen = () => viewsOnScreen(ordered(), surfaceRef.current);
    const get = (id: string): ViewRegistration | undefined => {
      for (const r of entriesRef.current.keys()) if (r.id === id) return r;
      return undefined;
    };
    const excludedFromLookup = (r: ViewRegistration, except: string | undefined): boolean => {
      const seen = new Set<ViewRegistration>();
      for (let at: ViewRegistration | undefined = r; at && !seen.has(at); at = at.parent === undefined ? undefined : get(at.parent)) {
        if (at.id === except || at.followsView?.()) return true;
        seen.add(at);
      }
      return false;
    };
    const resolver = createViewResolver({
      views: () => {
        const surface = surfaceRef.current;
        const view = surface?.view() ?? IDENTITY_VIEW;
        const dims = surface?.dims() ?? UNMEASURED_DIMS;
        return onScreen().filter((r) => r.interactive).map((r) => r.layer.resolvable(view, dims));
      },
      root: () => surfaceRef.current?.view() ?? IDENTITY_VIEW,
      toLocal: (clientX, clientY) => surfaceLocal(surfaceRef.current, clientX, clientY),
      occluded: (x, y, { id }) => {
        const over = get(id);
        return surfaceRef.current?.claimsAbove(x, y, over?.paint ? over.layer as RenderLayer<unknown> : undefined) ?? false;
      },
    });
    const registry: ViewRegistry = {
      resolver,
      register: createViewIdClaims({
        get,
        add: (reg, owner) => {
          let order = ownerOrderRef.current.get(owner);
          if (order === undefined) {
            order = seqRef.current++;
            ownerOrderRef.current.set(owner, order);
          }
          entriesRef.current.set(reg, order);
          changed();
        },
        remove: (reg) => entriesRef.current.delete(reg),
        changed,
      }),
      list: ordered,
      get,
      viewAt: ({ x, y }, opts) => {
        const surface = surfaceRef.current;
        const view = surface?.view() ?? IDENTITY_VIEW;
        const dims = surface?.dims() ?? UNMEASURED_DIMS;
        const list = onScreen();
        for (let i = list.length - 1; i >= 0; i--) {
          const r = list[i]!;
          if (excludedFromLookup(r, opts?.except)) continue;
          const { layer } = r;
          const v = layer.resolveAt ? layer.resolveAt(view, dims, x, y) : layer.resolvable(view, dims);
          if (v && viewContains(v, x, y)) return { id: v.id, view: v.view, rect: v.rect };
        }
        return { id: null, view, rect: { x: 0, y: 0, width: dims.width, height: dims.height } };
      },
      aimOf: (id) => {
        if (id !== null) return get(id)?.aim() ?? null;
        const surface = surfaceRef.current;
        return surface ? rectAim(null, aimRectOf(surface.view(), surface.dims())) : null;
      },
      setAim: (id, aim) => {
        if (id !== null) return get(id)?.setAim(aim) ?? false;
        const surface = surfaceRef.current;
        if (!isRectAim(aim) || !surface?.setView || !registry.canSetAim(null)) return false;
        surface.setView(viewForAim(aim.extent, surface.dims(), 'exact'));
        return true;
      },
      canSetAim: (id) => {
        if (id !== null) return get(id)?.canSetAim() ?? false;
        const surface = surfaceRef.current;
        return !!surface?.setView && (surface.canSetView?.() ?? true);
      },
      ...createViewMarkerRegistry(markersRef.current, {
        host: {
          aimOf: (id) => registry.aimOf(id), setAim: (id, aim) => registry.setAim(id, aim), canSetAim: (id) => registry.canSetAim(id),
        },
        surface: () => surfaceRef.current,
        resolve: (id, outer, dims) => get(id)?.layer.resolvable(outer, dims),
        changed,
      }),
      getVersion: () => versionRef.current,
      subscribe: listeners.subscribe,
      ...surfaceAttachment,
    };
    return registry;
  }, [surfaceAttachment]);

  return <ViewRegistryContext.Provider value={registry}>{children}</ViewRegistryContext.Provider>;
}

/** The surface's view registry, or `null` outside one. */
export function useOptionalViewRegistry(): ViewRegistry | null {
  return useContext(ViewRegistryContext);
}

/** Each view followed by the views nested in it, in the order given. A view
 *  whose parent is not registered keeps its place; one caught in a cycle
 *  goes last. */
function nestedOrder(sorted: readonly ViewRegistration[]): ViewRegistration[] {
  const ids = new Set(sorted.map((r) => r.id));
  const out: ViewRegistration[] = [];
  const placed = new Set<ViewRegistration>();
  const place = (r: ViewRegistration): void => {
    if (placed.has(r)) return;
    placed.add(r);
    out.push(r);
    for (const child of sorted) if (child.parent === r.id) place(child);
  };
  for (const r of sorted) if (r.parent === undefined || !ids.has(r.parent)) place(r);
  for (const r of sorted) place(r);
  return out;
}

/** The `Dims` a surface reports before it has measured itself. */
export const UNMEASURED_DIMS: Dims = { width: 0, height: 0 };
