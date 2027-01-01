/**
 * The marker half of a surface's view registry: which markers are live, the
 * layers they draw, and which one a press lands on.
 */
import type { Dims, RenderLayer } from 'core/layers/render';
import type { AffordanceHit } from '@weasel-js/routing';
import { aimSpace2d, type AimOutline, type AimSpace } from 'domains/viewports/aim';
import type { ResolvableView, ViewRect } from 'domains/viewports/viewResolver';
import type { View } from 'core/viewport/view';
import {
  clipAimOutline, createViewMarkerLayer, frameOutline, grabViewMarker, type ViewMarkerHost, type ViewMarkerLayer, type ViewMarkerProps,
} from 'domains/viewports/viewMarker';
import { viewMarkerAffordance } from 'domains/viewports/viewMarkerDrag';

/** @internal Composed into `ViewRegistry`. */
export interface ViewMarkerRegistry {
  /** Returns an unregister. `props` is read at every draw, but its `target` only
   *  here: a retargeted marker registers again. A marker whose id an earlier one
   *  holds, at registration or after its `props` change, logs an error and is
   *  skipped until that marker leaves or changes id. */
  registerMarker(props: () => ViewMarkerProps): () => void;
  /** The layers of the markers drawn in `target`'s frame, in mount order. */
  markerLayers(target: string | null): readonly RenderLayer<unknown>[];
  /** What a press at `world` (a point in `target`'s world) does to the marker drawn in `target` by `layer`: its
   *  grab, as the affordance the press routes, or `null` when it does not grab there. `undefined` when `layer` is
   *  no live marker's in `target`, so a walk over a painted stack asks the layer itself. Which marker is asked first
   *  is the walk's: the stack's paint order, after its layer gate. */
  markerHit(target: string | null, layer: RenderLayer<unknown>, world: { x: number; y: number }): AffordanceHit | null | undefined;
  /** Move the subscription of the marker registered with `props` onto the source its props name now: called after
   *  each commit of a marker, so one handed a new source object hears that source from then on. */
  resubscribeMarker(props: () => ViewMarkerProps): void;
  /** Lets `markerHit` grab while `open()` says the surface binds a marker drag;
   *  until then it answers `null`, so a press falls through. Returns an undo. */
  gateMarkers(open: () => boolean): () => void;
}

/** @internal One registration of a marker: its props, its layer, and the frame it was registered to draw in. A stack lists it by that
 *  target, not a live read, so every stack agrees until the marker registers again under a new one. */
export interface RegisteredMarker {
  props: () => ViewMarkerProps;
  layer: ViewMarkerLayer;
  target: string | null;
}

/** What the marker half reads off the rest of the registry. */
export interface ViewMarkerRegistryDeps {
  host: ViewMarkerHost;
  /** The surface's camera and size, or `null` before one attaches. */
  surface(): { view(): View; dims(): Dims } | null;
  /** View `id` resolved against the surface, or `undefined` while there is none. */
  resolve(id: string, outer: View, dims: Dims): ResolvableView | undefined;
  changed(): void;
}

function ellipseOutline({ x, y, width, height }: ViewRect): AimOutline {
  if (width <= 0 || height <= 0) return [];
  return Array.from({ length: 64 }, (_, i) => {
    const angle = i * Math.PI / 32;
    return { x: x + width * (1 + Math.cos(angle)) / 2, y: y + height * (1 + Math.sin(angle)) / 2 };
  });
}

function visibleFrame(view: ResolvableView, dims: Dims): AimOutline {
  const { rect, clip, shape, within = [] } = view;
  let visible = shape === 'round' ? ellipseOutline(rect) : frameOutline(rect);
  visible = clipAimOutline(visible, frameOutline({ x: 0, y: 0, ...dims }));
  if (clip) visible = clipAimOutline(visible, frameOutline(clip));
  for (const r of within) visible = clipAimOutline(visible, ellipseOutline(r));
  return visible.map(({ x, y }) => ({ x: x - rect.x, y: y - rect.y }));
}

/** @internal */
export function createViewMarkerRegistry(
  markers: Set<RegisteredMarker>,
  deps: ViewMarkerRegistryDeps,
): ViewMarkerRegistry {
  let gate: (() => boolean) | null = null;
  const targetSpace = (target: string | null): { space: AimSpace; visible?: AimOutline } | null => {
    const surface = deps.surface();
    if (!surface) return null;
    if (target === null) return { space: aimSpace2d(null, surface.view(), surface.dims()) };
    const dims = surface.dims();
    const v = deps.resolve(target, surface.view(), dims);
    return v ? { space: aimSpace2d(target, v.view, v.rect), visible: visibleFrame(v, dims) } : null;
  };
  /** Markers already reported for a taken id, so a skipped one logs once. */
  const reported = new WeakSet<RegisteredMarker>();
  const report = (marker: RegisteredMarker, id: string): void => {
    if (reported.has(marker)) return;
    reported.add(marker);
    console.error(`[weasel] registerMarker: marker "${id}" is already on this surface, so this one is skipped until that one goes away. Marker ids are unique per surface; rename one.`);
  };
  /** The markers drawn and hit, in mount order: the first to hold an id; later ones wait for it. */
  const live = () => {
    const held = new Set<string>();
    const out: { props: ViewMarkerProps; registration: RegisteredMarker }[] = [];
    for (const marker of markers) {
      const props = marker.props();
      if (held.has(props.id)) { report(marker, props.id); continue; }
      held.add(props.id);
      reported.delete(marker);
      out.push({ props, registration: marker });
    }
    return out;
  };
  return {
    registerMarker: (props) => {
      const { id, target } = props();
      const marker: RegisteredMarker = { props, layer: createViewMarkerLayer(props, deps.host), target };
      for (const held of markers) if (held.props().id === id) report(marker, id);
      markers.add(marker);
      deps.changed();
      return () => { if (markers.delete(marker)) deps.changed(); };
    },
    resubscribeMarker: (props) => {
      for (const marker of markers) if (marker.props === props) marker.layer.resubscribe();
    },
    markerLayers: (target) => live().filter((m) => m.registration.target === target).map((m) => m.registration.layer),
    markerHit: (target, layer, world) => {
      const marker = live().find((m) => m.registration.layer === layer && m.registration.target === target);
      if (!marker) return undefined;
      if (!gate?.()) return null;
      const frame = targetSpace(target);
      const at = frame?.space.project(world);
      if (!frame || !at) return null;
      const { props } = marker;
      // The drag asks after its marker on each move: unregistered, retargeted or given up its id, it writes nothing.
      const current = (): ViewMarkerProps | null =>
        live().find((m) =>
          m.registration.props === marker.registration.props && m.props.id === props.id && m.registration.target === target,
        )?.props ?? null;
      const grab = grabViewMarker(props, deps.host, frame.space, at, current, frame.visible);
      return grab ? viewMarkerAffordance(grab) : null;
    },
    gateMarkers: (open) => {
      gate = open;
      return () => { if (gate === open) gate = null; };
    },
  };
}
