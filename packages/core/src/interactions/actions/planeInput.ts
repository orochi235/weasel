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
 * (`nodeAtPoint`, `snap`) keeps speaking the camera's world, and the seam
 * converts at its boundary.
 *
 * A selection can span planes. The edit is measured in one of them, and a
 * node on another is carried into it as the gesture starts and back out
 * through `planeOf` as it is now.
 *
 * The map is read afresh on every call: a camera panning under a held drag, or
 * a plane whose factors are being animated, moves the node with the pointer.
 */
import type {
  Action, ActionDeps, AffordanceHit, BindingOptions, DragSample, InvocationCtx, OngoingHandle,
  OngoingOverlay, WorldPoint,
} from '@weasel-js/routing';
import type { Scene } from 'core/scene/types';
import { asNodeId } from 'core/scene/types';
import {
  deriveParallaxView, fromPlane, planeMap, planeToPlane, rectFromPlane, rectToPlane, toPlane,
  type ParallaxOptions, type PlaneMap,
} from 'core/viewport/parallax';
import type { View } from 'core/viewport/view';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { NodeAtPointDep, SnapDep, ViewApi } from './depSchema';
import { finiteThroughout } from './finiteFrame';
import type { SnapBegin } from './snapDep';
import { multiply, type Affine, type Point, type Rect } from '@weasel-js/geom';
import { getOwn } from '@weasel-js/registry';
import { insertPreviewExtent, type InsertPreviewOverlay } from '../../canvas/insertPreviewExtent';
import type { ImmediateParams } from '@weasel-js/routing';

/** Which scene layer an invocation edits, read once as it starts. `undefined`
 *  means none: the action runs in the camera's world. */
export type EditedLayerOf = (deps: ActionDeps, affordance?: AffordanceHit) => string | undefined;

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

/** The layer the `insert` dep will put a new node on. */
export const insertLayer: EditedLayerOf = (deps) =>
  deps.insert?.layer?.();

/** The layer of the path in anchor-edit mode. */
export const editingLayer: EditedLayerOf = (deps) =>
  layerOfNode(deps, deps.editAnchors?.editingId);

/** How the world an invocation edits in maps into the world `layer`'s nodes
 *  are stored in, read now. Null when they are the same world. */
export function planeOf(view: unknown, layer: string): PlaneMap | null {
  return (view as ViewApi | undefined)?.planeOf?.(layer) ?? null;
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

/** `action`, with its input carried into the plane of the layer `layerOf`
 *  names. An action in a scene with no `parallax` layer, or invoked with no
 *  scene or view to read a plane from, runs exactly as it would unwrapped.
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
    const plane = deps ? livePlane(deps, layerOf(deps, affordanceIn(params)), declared, null) : null;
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
          // The grabbed affordance names the layer as it does for an ongoing invocation.
          const plane = livePlane(deps, layerOf(deps, affordanceIn(params)), declared, null);
          if (plane === null) return inner.run(deps, params);
          const { world, press } = params ?? {};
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
  return {
    ...action,
    requires,
    ...(enabled ? { enabled } : {}),
    invoker: {
      ...inner,
      start(ctx: InvocationCtx, opts?: BindingOptions): OngoingHandle {
        // A press that is no finite number lands nowhere: nothing is under it to drag.
        if (!finiteThroughout(ctx.world) || !finiteThroughout(ctx.drag?.start)) return {};
        const plane = livePlane(
          ctx.deps, layerOf(ctx.deps, ctx.drag?.affordance), declared, ctx.drag?.start ?? null,
        );
        if (plane === null) return inner.start(ctx, opts);
        return planeHandle(inner.start(plane.carry(ctx), opts), plane);
      },
    },
  } as A;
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
  /** The invocation's deps, speaking the plane's world. */
  deps: ActionDeps;
  /** `ctx` in the plane's world. */
  carry(ctx: InvocationCtx): InvocationCtx;
}

function livePlane(
  bag: ActionDeps,
  layer: string | undefined,
  /** What the wrapped action declared. The dispatcher's dev deps bag throws
   *  on any other read, so the seam converts only the deps it can see. */
  declared: readonly string[],
  /** The drag's press point in the camera's world, when there is a drag. */
  pressedAt: WorldPoint | null,
): LivePlane | null {
  const scene = bag.scene as Scene<unknown, string, unknown> | undefined;
  const viewApi = bag.view as ViewApi | undefined;
  if (layer === undefined || !scene || !viewApi) return null;
  if (!scene.layers.some((l) => l.parallax !== undefined)) return null;
  const parallaxOf = (id: string): ParallaxOptions | undefined => scene.layers.find((l) => l.id === id)?.parallax;
  const parallax = (): ParallaxOptions | undefined => parallaxOf(layer);

  const IDENTITY: PlaneMap = { scale: { x: 1, y: 1 }, offset: { x: 0, y: 0 } };
  const map = (): PlaneMap => {
    const p = parallax();
    return p ? planeMap(viewApi.get(), p) : IDENTITY;
  };

  // A screen-pixel tolerance, and anything else an action reads off the
  // camera, has to be read at the plane's scale.
  const planeView = Object.defineProperties(Object.create(viewApi), {
    get: {
      value: (): View => {
        const p = parallax();
        const camera = viewApi.get();
        return p ? deriveParallaxView(camera, p) : camera;
      },
    },
    plane: { value: map },
    planeOf: {
      value: (id: string): PlaneMap | null => {
        const edited = parallax();
        const own = parallaxOf(id);
        const camera = viewApi.get();
        return planeToPlane(edited ? planeMap(camera, edited) : null, own ? planeMap(camera, own) : null);
      },
    },
  }) as ViewApi;

  // Over the dispatcher's bag rather than a copy of it, so every other read
  // still goes through whatever checks the bag makes.
  const deps = Object.create(bag) as typeof bag;
  const override = (name: string, value: unknown) =>
    Object.defineProperty(deps, name, { value, enumerable: true });
  override('view', planeView);
  const nodeAtPoint = declared.includes('nodeAtPoint')
    ? bag.nodeAtPoint as NodeAtPointDep | undefined
    : undefined;
  if (nodeAtPoint) {
    override('nodeAtPoint', ((p, exclude) => nodeAtPoint(fromPlane(map(), p), exclude)) as NodeAtPointDep);
  }
  const snap = declared.includes('snap') ? bag.snap as SnapDep | undefined : undefined;
  if (snap) {
    // A session runs in the plane; a target the camera draws, a grid or a
    // ruler guide, is carried into it.
    override('snap', { begin: (req: SnapBegin) => snap.begin({ ...req, plane: map }) } satisfies SnapDep);
  }

  // The drag's origin, and a handle's fixed point, are fixed in the plane at
  // the moment it was pressed, whatever the camera does after.
  const pressMap = pressedAt ? map() : null;
  const start0 = pressedAt && pressMap ? toPlane(pressMap, pressedAt) : null;
  const trail = trailCarrier();

  return {
    map,
    deps,
    carry(c) {
      const m = map();
      const out: InvocationCtx = { ...c, world: toPlane(m, c.world) };
      if (c.gatePoint) out.gatePoint = toPlane(m, c.gatePoint);
      if (c.drag) {
        const start = start0 ?? toPlane(m, c.drag.start);
        const current = toPlane(m, c.drag.current);
        const aff = c.drag.affordance;
        out.drag = {
          ...c.drag,
          start,
          current,
          delta: { x: current.x - start.x, y: current.y - start.y },
          ...(c.drag.points ? { points: trail(c.drag.points, m) } : {}),
          ...(aff?.fixedPoint ? { affordance: { ...aff, fixedPoint: toPlane(pressMap ?? m, aff.fixedPoint) } } : {}),
        };
      }
      // The dispatcher hands `onMove` and `onEnd` an empty bag; only `start`'s is carried.
      if (c.deps === bag) out.deps = deps;
      return out;
    },
  };
}

/** The drag trail in the plane, for one drag: only the samples added since
 *  the last call are mapped, each with the map in force when it arrived. A
 *  sample marks the plane point under the pointer then, as `start` does, and a
 *  camera moving after does not slide it. The dispatcher may hand over a fresh
 *  array (its release and cancel pass a copy), so the trail is told by length,
 *  never by array identity; one shorter than what was mapped starts over. */
function trailCarrier(): (points: DragSample[], m: PlaneMap) => DragSample[] {
  let out: DragSample[] = [];
  return (points, m) => {
    if (points.length < out.length) out = [];
    for (let i = out.length; i < points.length; i++) {
      out.push({ ...points[i], ...toPlane(m, points[i]) });
    }
    // A copy, so a snapshot taken on `onEnd` is not the live accumulator.
    return out.slice();
  };
}

function planeHandle(handle: OngoingHandle, plane: LivePlane): OngoingHandle {
  const out: OngoingHandle = { ...handle };
  if (handle.onMove) out.onMove = (c) => handle.onMove!(plane.carry(c));
  if (handle.onEnd) out.onEnd = (c, reason) => handle.onEnd!(plane.carry(c), reason);
  if (handle.onWheel) out.onWheel = (c) => handle.onWheel!(plane.carry(c));
  if (handle.overlay) {
    out.overlay = () => {
      const ov = handle.overlay!();
      if (!ov) return ov;
      const m = plane.map();
      return Array.isArray(ov)
        ? (ov as readonly OngoingOverlay[]).map((o) => overlayFromPlane(o, m))
        : overlayFromPlane(ov as OngoingOverlay, m);
    };
  }
  return out;
}

/** An overlay drawn in the plane, in the camera's world: what every painter
 *  reads an overlay as. */
function overlayFromPlane(ov: OngoingOverlay, m: PlaneMap): OngoingOverlay {
  const pt = (p: Point) => fromPlane(m, p);
  switch (ov.kind) {
    case 'marquee':
      return { ...ov, start: pt(ov.start), current: pt(ov.current) };
    case 'lasso':
      return { ...ov, vertices: ov.vertices.map(pt), current: pt(ov.current) };
    case 'polyline':
    case 'brush':
      return { ...ov, points: ov.points.map(pt) };
    case 'reason':
      return { ...ov, at: pt(ov.at) };
    case 'insertPreview': {
      const lands = ov.lands ?? radialLandsUnder(ov, m);
      return {
        ...ov,
        bounds: rectFromPlane(m, ov.bounds),
        extras: insertExtrasFromPlane(ov.shape, ov.extras, m),
        ...(lands ? { lands: rectFromPlane(m, lands) } : {}),
        ...(ov.anchorPoint ? { anchorPoint: pt(ov.anchorPoint) } : {}),
        ...(ov.copies ? { copies: ov.copies.map((a) => affineFromPlane(m, a)) } : {}),
      };
    }
  }
}

/** Where a radial insert drawn in the plane lands, when `m` scales the plane's
 *  axes apart: one radius cannot carry that, so the preview is fitted to it. */
function radialLandsUnder(ov: InsertPreviewOverlay, m: PlaneMap): Rect | undefined {
  if (m.scale.x === m.scale.y || (ov.shape !== 'polygon' && ov.shape !== 'star')) return undefined;
  return insertPreviewExtent(ov).bounds;
}

/** `a`, an affine of the plane's world, as the one of the camera's world that
 *  draws the same: into the plane, through `a`, and back out. */
function affineFromPlane(m: PlaneMap, a: Affine): Affine {
  const into: Affine = [m.scale.x, 0, 0, m.scale.y, m.offset.x, m.offset.y];
  const out: Affine = [1 / m.scale.x, 0, 0, 1 / m.scale.y, -m.offset.x / m.scale.x, -m.offset.y / m.scale.y];
  return multiply(multiply(out, a), into);
}

/** Which `extras` keys each kit insert shape carries geometry in: points, and radii. */
type PlaneExtraKey = 'a' | 'b' | 'center' | 'radius' | 'outerRadius';
const PLANE_EXTRAS: Readonly<Record<string, { points: readonly PlaneExtraKey[]; radii: readonly PlaneExtraKey[] }>> = {
  line: { points: ['a', 'b'], radii: [] },
  polygon: { points: ['center'], radii: ['radius'] },
  star: { points: ['center'], radii: ['outerRadius'] },
  pencil: { points: [], radii: [] },
};

/** The geometry the kit's insert kinds carry in `extras`, in the camera's
 *  world. A consumer kind's extras are opaque, and pass through. */
function insertExtrasFromPlane(shape: string, extras: unknown, m: PlaneMap): unknown {
  const keys = getOwn(PLANE_EXTRAS, shape);
  if (!keys || extras === null || typeof extras !== 'object') return extras;
  const e = extras as Partial<Record<PlaneExtraKey | 'samples', unknown>>;
  const pt = (p: unknown) => fromPlane(m, p as Point);
  // Under a map scaling the axes apart, `radialLandsUnder` fits the shape.
  const r = (v: unknown) => (typeof v === 'number' ? v / ((m.scale.x + m.scale.y) / 2) : v);
  const out: Partial<Record<PlaneExtraKey | 'samples', unknown>> = { ...e };
  for (const key of keys.points) if (e[key]) out[key] = pt(e[key]);
  for (const key of keys.radii) if (Object.hasOwn(e, key)) out[key] = r(e[key]);
  if (shape === 'pencil' && Array.isArray(e['samples'])) {
    out['samples'] = (e['samples'] as DragSample[]).map((s) => ({ ...s, ...pt(s) }));
  }
  return out;
}
