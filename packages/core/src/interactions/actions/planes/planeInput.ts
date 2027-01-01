/**
 * Editing a node on a parallax plane.
 *
 * The dispatcher hands every action the camera's world. A node on a layer
 * carrying `parallax` stores its pose in its plane's world, which the camera's
 * reaches through a `PlaneMap` that changes with the camera. An editing action
 * pairs the pointer with the pose it edits, so the two have to be in one world.
 *
 * `inPlane` wraps an action so its input is carried into the plane of the
 * layer it edits before the action reads it, and the chrome it publishes back
 * comes out in the camera's world. A dep that answers in world points
 * (`nodeAtPoint`, `hitAt`, `snap`) keeps speaking the camera's world, and the seam
 * converts at its boundary.
 *
 * A selection can span planes. The edit is measured in one of them, and a
 * node on another is carried into it as the gesture starts and back out
 * through `planeOf` as it is now.
 *
 * The map is read afresh on every call: a camera panning under a held drag, or
 * a plane whose factors are being animated, moves the node with the pointer.
 * A point the dispatcher recorded earlier, the press or a trail sample, is
 * carried with the camera and layer factors in force when it arrived.
 */
import type {
  Action, ActionDeps, AffordanceHit, BindingOptions, DragSample, DragWatch, InvocationCtx, OngoingHandle,
  OngoingInvoker, OngoingOverlay, WorldPoint,
} from '@weasel-js/routing';
import type { Scene } from 'core/scene/types';
import { asNodeId } from 'core/scene/types';
import {
  deriveParallaxView, fromPlane, planeMap, planeToPlane, rectToPlane, toPlane,
  type ParallaxOptions, type PlaneMap,
} from 'core/viewport/parallax';
import type { View } from 'core/viewport/view';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { NodeAtPointDep, SnapDep, ViewApi } from '../depTypes/depSchema';
import { finiteThroughout } from '../transforms/finiteFrame';
import type { SnapBegin } from '../depTypes/snapDep';
import type { Point } from '@weasel-js/geom';
import { PlaneWatch } from './planeWatch';
import { overlayFromPlane } from './planeOverlay';
import type { ImmediateParams } from '@weasel-js/routing';

/** Which scene layer an invocation edits, read once as it starts. `undefined`
 *  means none: the action runs in the camera's world. `at` is the press, in the
 *  camera's world, when the invocation has one. */
export type EditedLayerOf = (deps: ActionDeps, affordance?: AffordanceHit, at?: WorldPoint) => string | undefined;

const layerOfNode = (deps: ActionDeps, id: string | null | undefined): string | undefined =>
  (id ? deps.scene?.get(asNodeId(id))?.layer : undefined);

/** The layer of the node a selection edit acts on: the affordance's target
 *  when the drag grabbed one, the first selected node otherwise. A selection
 *  spanning planes is edited in that one node's plane. */
export const selectionLayer: EditedLayerOf = (deps, affordance) => {
  for (const id of [...(affordance?.targetIds ?? []), ...(deps.operands?.get() ?? [])]) {
    const layer = layerOfNode(deps, id);
    if (layer !== undefined) return layer;
  }
  return undefined;
};

/** The layer the `insert` dep will put a new node pressed at `at` on: in a paged scene, the page under it decides. */
export const insertLayer: EditedLayerOf = (deps, _affordance, at) =>
  deps.insert?.layer?.(at);

/** The layer of the path in anchor-edit mode. */
export const editingLayer: EditedLayerOf = (deps) =>
  layerOfNode(deps, deps.editAnchors?.editingId);

/** How the world an invocation edits in maps into the world `layer`'s nodes
 *  are stored in, read now. Layer records supply their parallax when the view has no map of its own. */
export function planeOf(
  view: unknown, layer: string, layers?: readonly { readonly id: string; readonly parallax?: ParallaxOptions | undefined }[],
): PlaneMap | null {
  const api = view as ViewApi | undefined;
  if (!api) return null;
  if (api.planeOf) return api.planeOf(layer);
  const factors = layers?.find((entry) => entry.id === layer)?.parallax;
  if (factors === undefined) return null;
  const camera = api.get?.();
  return camera ? planeMap(camera, factors) : null;
}

/** `m` run backwards; null stays null. */
export function invertPlane(m: PlaneMap | null): PlaneMap | null {
  return m && planeToPlane(m, null);
}

/** `pose` carried through `m`. The map is axis-aligned, so remapping the
 *  pose's bounds carries it exactly when the map scales both axes alike. */
export function carryPose<P>(d: PoseDescriptor<P>, pose: P, m: PlaneMap | null): P {
  if (m === null) return pose;
  const b = d.getBounds(pose);
  return d.remapBounds(pose, b, rectToPlane(m, b));
}

function invocationLayer(
  layerOf: EditedLayerOf, deps: ActionDeps, params: Readonly<Record<string, unknown>> | undefined, at?: WorldPoint,
): string | undefined {
  const press = params?.['press'] as WorldPoint | undefined;
  const world = params?.['world'] as WorldPoint | undefined;
  return layerOf(deps, affordanceIn(params), press ?? world ?? at);
}

/** `action`, with its input carried into the plane of the layer `layerOf`
 *  names. An action editing a layer with no `parallax`, or invoked with no
 *  scene or view to read a plane from, sees its input as it would unwrapped.
 *
 *  An immediate action's points are its params' `world` and `press`; each
 *  is carried when present. `enabled` is asked about its `at` in the plane. */
export function inPlane<A extends Action>(action: A, layerOf: EditedLayerOf): A {
  const inner = action.invoker;
  if (!inner) return action;
  const declared = action.requires ?? [];
  const requires = [...new Set([...declared, 'scene', 'operands', 'view'])];
  const gate = action.enabled;
  const enabled: Action['enabled'] = gate && ((deps, at, carried, params, ...rest) => {
    const plane = deps ? livePlane(deps, invocationLayer(layerOf, deps, params, at), declared, null) : null;
    if (plane === null) return gate(deps, at, carried, params, ...rest);
    return gate(plane.deps, at && toPlane(plane.map(), at), carried, params, ...rest);
  });
  if (inner.timing === 'immediate') {
    return {
      ...action,
      requires,
      ...(enabled ? { enabled } : {}),
      invoker: {
        timing: 'immediate',
        run(deps: ActionDeps, params?: Readonly<Pick<ImmediateParams, 'world' | 'press'>> & Record<string, unknown>): void | 'pass' {
          const { world, press } = params ?? {};
          // The grabbed affordance names the layer as it does for an ongoing invocation; the press picks the page.
          const plane = livePlane(deps, invocationLayer(layerOf, deps, params), declared, null);
          if (plane === null) return inner.run(deps, params);
          if (!world && !press) return inner.run(plane.deps, params);
          const m = plane.map();
          return inner.run(plane.deps, {
            ...params,
            ...(world ? { world: toPlane(m, world) } : {}),
            ...(press ? { press: toPlane(m, press) } : {}),
          });
        },
      },
    } as A;
  }
  const ongoing = inner as OngoingInvoker;
  return {
    ...action,
    requires,
    ...(enabled ? { enabled } : {}),
    invoker: {
      ...ongoing,
      watch(ctx: InvocationCtx): DragWatch | undefined {
        const own = ongoing.watch?.(ctx);
        const viewApi = ctx.deps.view as ViewApi | undefined;
        if (!viewApi) return own;
        return new PlaneWatch(() => viewApi.get(), ctx.deps.scene as Scene<unknown, string, unknown> | undefined, own, ctx.drag?.watch);
      },
      start(ctx: InvocationCtx, opts?: BindingOptions): OngoingHandle {
        // A press that is no finite number lands nowhere: nothing is under it to drag.
        if (!finiteThroughout(ctx.world) || !finiteThroughout(ctx.drag?.start)) return {};
        const watch = ctx.drag?.watch instanceof PlaneWatch ? ctx.drag.watch : undefined;
        const plane = livePlane(
          ctx.deps, layerOf(ctx.deps, ctx.drag?.affordance, ctx.drag?.start ?? ctx.world), declared,
          ctx.drag ? { at: ctx.drag.start, watch } : null,
        );
        if (plane === null) return watch ? rewatched(ongoing.start(rewatch(ctx), opts)) : ongoing.start(ctx, opts);
        return planeHandle(ongoing.start(plane.carry(ctx), opts), plane);
      },
    },
  } as A;
}

/** `c` as the wrapped action sees it: its own watch, not the wrapper's. */
function rewatch(c: InvocationCtx): InvocationCtx {
  const watch = c.drag?.watch;
  if (!(watch instanceof PlaneWatch)) return c;
  const drag = { ...c.drag! };
  if (watch.inner) drag.watch = watch.inner;
  else delete drag.watch;
  return { ...c, drag };
}

/** `handle`, handed each callback's context with the wrapped action's own watch. */
function rewatched(handle: OngoingHandle): OngoingHandle {
  const out: OngoingHandle = { ...handle };
  if (handle.onMove) out.onMove = (c) => handle.onMove!(rewatch(c));
  if (handle.onEnd) out.onEnd = (c, reason) => handle.onEnd!(rewatch(c), reason);
  if (handle.onWheel) out.onWheel = (c) => handle.onWheel!(rewatch(c));
  return out;
}

/** The affordance an immediate invocation's params carry (`ImmediateParams.affordance`), when they carry one. */
function affordanceIn(params: Readonly<Record<string, unknown>> | undefined): AffordanceHit | undefined {
  const a = params?.['affordance'];
  return a !== null && typeof a === 'object' && typeof (a as { kind?: unknown }).kind === 'string'
    ? a as AffordanceHit
    : undefined;
}

interface LivePlane {
  map(): PlaneMap;
  /** Whether the edit runs in a plane: the edited layer has `parallax`, or had it earlier in this run. Until then the
   *  input passes through as it came. */
  active(): boolean;
  /** The invocation's deps, speaking the plane's world. */
  deps: ActionDeps;
  /** `ctx` in the plane's world; for an `onEnd` when `ending`, whose trail is its own to keep. */
  carry(ctx: InvocationCtx, ending?: boolean): InvocationCtx;
}

const IDENTITY: PlaneMap = { scale: { x: 1, y: 1 }, offset: { x: 0, y: 0 } };

/** `viewApi` as the plane of `layer` shows it: a screen-pixel tolerance, and anything else an action reads off the
 *  camera, read at the plane's scale. */
function planeViewOf(
  viewApi: ViewApi,
  parallaxOf: (layer: string) => ParallaxOptions | undefined,
  layer: string,
): ViewApi {
  const parallax = (): ParallaxOptions | undefined => parallaxOf(layer);
  return Object.defineProperties(Object.create(viewApi), {
    get: {
      value: (): View => {
        const p = parallax();
        const camera = viewApi.get();
        return p ? deriveParallaxView(camera, p) : camera;
      },
    },
    // Where the scene gives neither plane a `parallax`, a plane the view handed in already answers (an enclosing
    // seam's, or a host's), as it did unwrapped.
    plane: {
      value: (): PlaneMap | null => {
        const p = parallax();
        return p ? planeMap(viewApi.get(), p) : viewApi.plane?.() ?? IDENTITY;
      },
    },
    planeOf: {
      value: (id: string): PlaneMap | null => {
        const edited = parallax();
        const own = parallaxOf(id);
        if (!edited && !own) return viewApi.planeOf?.(id) ?? null;
        const camera = viewApi.get();
        return planeToPlane(edited ? planeMap(camera, edited) : null, own ? planeMap(camera, own) : null);
      },
    },
  }) as ViewApi;
}

/** `bag` speaking the plane's world: its view replaced by `view`, and each point-taking dep the action `declared`
 *  carried out of the plane through `map`. Over the dispatcher's bag rather than a copy of it, so every other read
 *  still goes through whatever checks the bag makes; the dispatcher's dev bag throws on an undeclared read. */
function planeDeps(bag: ActionDeps, declared: readonly string[], view: ViewApi, map: () => PlaneMap): ActionDeps {
  const deps = Object.create(bag) as typeof bag;
  const override = (name: string, value: unknown) =>
    Object.defineProperty(deps, name, { value, enumerable: true });
  override('view', view);
  const nodeAtPoint = declared.includes('nodeAtPoint') ? bag.nodeAtPoint as NodeAtPointDep | undefined : undefined;
  if (nodeAtPoint) {
    override('nodeAtPoint', ((p, exclude) => nodeAtPoint(fromPlane(map(), p), exclude)) as NodeAtPointDep);
  }
  const hitAt = declared.includes('hitAt') ? bag['hitAt'] as ((world: Point) => unknown) | undefined : undefined;
  if (hitAt) {
    // A hit test classifies a point of the camera's world.
    override('hitAt', (p: Point) => hitAt(fromPlane(map(), p)));
  }
  const snap = declared.includes('snap') ? bag.snap as SnapDep | undefined : undefined;
  if (snap) {
    // A session runs in the plane; a target the camera draws, a grid or a
    // ruler guide, is carried into it.
    override('snap', { begin: (req: SnapBegin) => snap.begin({ ...req, plane: map }) } satisfies SnapDep);
  }
  return deps;
}

function livePlane(
  bag: ActionDeps,
  layer: string | undefined,
  /** What the wrapped action declared. The dispatcher's dev deps bag throws
   *  on any other read, so the seam converts only the deps it can see. */
  declared: readonly string[],
  /** The drag's press point in the camera's world, and the watch keeping the camera of each of its samples, when
   *  there is a drag. */
  press: { at: WorldPoint; watch: PlaneWatch | undefined } | null,
): LivePlane | null {
  const scene = bag.scene as Scene<unknown, string, unknown> | undefined;
  const viewApi = bag.view as ViewApi | undefined;
  if (layer === undefined || !scene || !viewApi) return null;
  const parallaxOf = (id: string): ParallaxOptions | undefined => scene.layers.find((l) => l.id === id)?.parallax;
  const parallax = (): ParallaxOptions | undefined => parallaxOf(layer);

  const mapAt = (camera: View, p: ParallaxOptions | undefined): PlaneMap => p ? planeMap(camera, p) : IDENTITY;
  const map = (): PlaneMap => mapAt(viewApi.get(), parallax());
  const deps = planeDeps(bag, declared, planeViewOf(viewApi, parallaxOf, layer), map);

  const watch = press?.watch;
  const pressSample = watch?.samples[0];
  const pressMap = pressSample ? mapAt(pressSample.camera, pressSample.layers.get(layer)) : press ? map() : IDENTITY;
  const start0 = press && toPlane(pressMap, press.at);
  let entered = false;
  const active = (): boolean => entered || parallax() !== undefined || watch?.parallaxLayers.has(layer) === true;

  const trailOut: DragSample[] = [];
  let lastSample: PlaneWatch['samples'][number] | undefined;
  let lastMap = IDENTITY;
  const trail = (points: DragSample[], ending: boolean): DragSample[] => {
    // The dispatcher may hand over a fresh array (its release and cancel pass a copy), so the trail is told by
    // length, never by array identity; one shorter than what was carried starts over.
    if (points.length < trailOut.length) { trailOut.length = 0; lastSample = undefined; }
    for (let i = trailOut.length; i < points.length; i++) {
      const sample = watch?.samples[i];
      if (sample !== lastSample) {
        lastSample = sample;
        if (sample) lastMap = mapAt(sample.camera, sample.layers.get(layer));
      }
      trailOut.push({ ...points[i]!, ...toPlane(sample ? lastMap : map(), points[i]!) });
    }
    // `onMove` reads the live trail, as the dispatcher hands it; an `onEnd` keeps its own copy.
    return ending ? trailOut.slice() : trailOut;
  };

  return {
    map,
    active,
    deps,
    carry(c, ending = false) {
      if (!active()) {
        const out = rewatch(c);
        // The dispatcher hands `onMove` and `onEnd` an empty bag; only `start`'s is carried.
        return c.deps === bag ? { ...out, deps } : out;
      }
      entered = true;
      const m = map();
      const out: InvocationCtx = { ...rewatch(c), world: toPlane(m, c.world) };
      if (c.gatePoint) out.gatePoint = toPlane(m, c.gatePoint);
      if (out.drag) {
        const d = out.drag;
        const start = start0 ?? toPlane(m, d.start);
        const current = toPlane(m, d.current);
        const aff = d.affordance;
        out.drag = {
          ...d,
          start,
          current,
          delta: { x: current.x - start.x, y: current.y - start.y },
          ...(d.points ? { points: trail(d.points, ending) } : {}),
          ...(aff?.fixedPoint ? { affordance: { ...aff, fixedPoint: toPlane(pressMap, aff.fixedPoint) } } : {}),
        };
      }
      if (c.deps === bag) out.deps = deps;
      return out;
    },
  };
}

function planeHandle(handle: OngoingHandle, plane: LivePlane): OngoingHandle {
  const out: OngoingHandle = { ...handle };
  if (handle.onMove) out.onMove = (c) => handle.onMove!(plane.carry(c));
  if (handle.onEnd) out.onEnd = (c, reason) => handle.onEnd!(plane.carry(c, true), reason);
  if (handle.onWheel) out.onWheel = (c) => handle.onWheel!(plane.carry(c));
  if (handle.overlay) {
    out.overlay = () => {
      const ov = handle.overlay!();
      if (!ov || !plane.active()) return ov;
      const m = plane.map();
      return Array.isArray(ov)
        ? (ov as readonly OngoingOverlay[]).map((o) => overlayFromPlane(o, m))
        : overlayFromPlane(ov as OngoingOverlay, m);
    };
  }
  return out;
}
