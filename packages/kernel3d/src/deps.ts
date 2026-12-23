/**
 * The kit's deps, implemented against a 3D world.
 *
 * Every one of these takes its camera from a thunk rather than an argument,
 * `viewportOf(world, viewId)` for the view it was built for:
 * the dispatcher keeps handing actions two numbers, and what makes them mean
 * something in 3D is the camera each dep already closes over.
 */

import type { AreaSelectDep, PickingView, NodeAtPointDep, PoseDescriptor, SnapDep, SnapOutcomeStore, SnapSource } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/routing';
import { DEFAULT_SNAP_PX, createSnapOutcomeStore, assertSnapSourceIds, createEnteredGroupScope, pressTarget, type EnteredGroupApi } from '@weasel-js/core/engine';
import { isDev, type KitSettingsStore } from '@weasel-js/react';
import type { Aabb, Vec3 } from '@weasel-js/geom/3d';
import { aabbOfPose, type Pose3 } from './pose3';
import { unitUpFor } from './camera';
import { groundAxes } from './ground';
import { rayAt, rectOf, viewProjectionOf, type Viewport3d } from './project';
import { worldPickIndex } from './pickIndex';
import { projectAabbToScreen } from './screen';
import { draggedOnLevel, poseFromBounds, remappedPose } from './screenPose';
import { createSession3d } from './snap/session3d';
import { landing3dOf, shiftedBy } from './snap/landing';

import { lodStateOf, measuredBoxAt, viewportOf, type Node3d, type World3d } from './world';

export type { Viewport3d, ViewportSource } from './project';
export type { NodeBounds, Node3d, Scene3d, World3d } from './world';
export { worldPoseOf } from './world';

export { screenBoxOf } from './pickIndex';

/** Where a solid wholly behind the camera is: on no part of the screen, a box that is not finite, which core's
 *  region selects, pick index and unions already pass over, and its chrome does not draw. */
const OFF_SCREEN = Object.freeze({ x: NaN, y: NaN, width: NaN, height: NaN });

/**
 * The viewport a drag casts through. One whose camera stops casting rays mid-gesture keeps moving through the last
 * that did, rather than snapping the node back. Mid-gesture means the nodes under override when that viewport last
 * cast are under override still; a call with none, as a gesture's first frame and a nudge are, or with a preview on
 * other nodes only, starts afresh, so no gesture moves through an earlier one's camera.
 */
function createCastableViewportReader<TData, TLayer extends string>(
  world: World3d<TData, TLayer>, viewId: string | null | undefined,
): () => Viewport3d | null {
  let last: { vp: Viewport3d; held: readonly NodeId[] } | null = null;
  return () => {
    const vp = viewportOf(world, viewId);
    const rect = rectOf(vp);
    const { overrides } = world.scene;
    const held = overrides.ids();
    if (rayAt(vp, { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 })) {
      last = { vp, held: [...held] };
      return vp;
    }
    if (held.length === 0) last = null;
    return last && last.held.length > 0 && last.held.every((id) => overrides.read(id) !== undefined) ? last.vp : null;
  };
}

/**
 * Nearest node the camera draws along the ray the screen point names.
 *
 * The kit calls this with what it believes is a world point; a 3D host feeds
 * the dispatcher an identity `clientToWorld`, so it is the pane-relative screen
 * point, which is exactly what a ray needs.
 * `viewId` names the view whose camera casts the ray; a surface with several
 * 3D views gives each `<CanvasView deps>` its own. The same goes for every
 * factory here that takes one.
 */
export function createNodeAtPoint3dDep<TData, TLayer extends string>(
  world: World3d<TData, TLayer>,
  viewId?: string | null,
): NodeAtPointDep {
  return (point, exclude) => pickOnRay(world, viewId, point, exclude);
}

function pickOnRay<TData, TLayer extends string>(
  world: World3d<TData, TLayer>,
  viewId: string | null | undefined,
  point: { x: number; y: number },
  exclude?: Iterable<NodeId>,
  layerIsPainted?: (layer: string) => boolean,
): NodeId | null {
  const ray = rayAt(viewportOf(world, viewId), point);
  if (!ray) return null;
  // The ray spans near to far plane at t 0..1.
  return worldPickIndex(world).nearestOnRay(ray, exclude ? new Set(exclude) : null, 1, layerIsPainted, lodStateOf(world, viewId));
}

/**
 * `<SceneCanvas geometry={{ pickEvery }}>` over a 3D world: every node the ray
 * the point names enters, back to front with the nearest last, cast from the
 * camera of the view the pick is asked for, passing over the layers that view
 * does not paint. The canvas takes the nearest its own gates leave, so a front
 * solid it gates out leaves the one behind it pickable.
 */
export function createPickNearest<TData, TLayer extends string>(
  world: World3d<TData, TLayer>,
): (point: { x: number; y: number }, view?: PickingView) => NodeId[] {
  return (point, view) => {
    const ray = rayAt(viewportOf(world, view?.viewId), point);
    return ray ? worldPickIndex(world).onRay(ray, null, 1, layerGateOf(view), lodStateOf(world, view?.viewId)) : [];
  };
}

/** The asking view's layer gate, called as a method so it keeps its receiver. */
function layerGateOf(view: PickingView | undefined): ((layer: string) => boolean) | undefined {
  return view?.layerIsPainted ? (layer) => view.layerIsPainted!(layer) : undefined;
}

/** Options for `createAreaSelect3dDep`. */
export interface AreaSelect3dOptions {
  /** The entered group, as the canvas's `enteredGroup` dep has it. Given, a marquee reaches only what a press
   *  can and selects what a press on each hit selects: the outermost container above it that is not entered. */
  entered?: EnteredGroupApi;
}

/** Marquee: the nodes in reach whose projected box the screen rectangle touches, in render
 *  order, less those on a layer the view the marquee was drawn in does not paint.
 *  It casts through `viewId`'s camera when given, else through the asking view's. */
export function createAreaSelect3dDep<TData, TLayer extends string>(
  world: World3d<TData, TLayer>,
  selection: { get(): readonly NodeId[]; set(ids: NodeId[]): void },
  viewId?: string | null,
  opts: AreaSelect3dOptions = {},
): AreaSelectDep {
  const { scene } = world;
  const { entered } = opts;
  const scope = entered && createEnteredGroupScope({ entered, scene: scene as never });
  const tree = {
    getParent: (id: string) => scene.get(id as NodeId)?.parent ?? null,
    getNode: (id: string) => scene.get(id as NodeId),
  };
  return {
    hitTestArea: (bounds, view) => {
      const asking = viewId !== undefined ? viewId : view?.viewId;
      const hits = worldPickIndex(world).inScreenRect(viewportOf(world, asking), bounds, layerGateOf(view), lodStateOf(world, asking));
      return scope ? hits.filter((id) => scope.isPointerInteractive(id)) : hits;
    },
    ...(entered ? { targetOf: (id: string) => pressTarget(tree, id, entered.get()) } : {}),
    getSelection: () => [...selection.get()],
    setSelection: (ids) => selection.set([...ids]),
  };
}

/** Options for `createSnap3dDep`. */
export interface Snap3dOptions {
  /** What a gesture snaps to, in order: earlier wins a full tie. Two sharing
   *  an id throw. Default none, which leaves only the gesture's own constraint. */
  sources?: readonly SnapSource<Vec3>[];
  /** The reach of a source that sets none, in screen px. Overrides the kit
   *  setting `targets.snapPx`. */
  reachPx?: number;
  /** Where `targets.snapPx` is read, when each gesture begins. Absent, and
   *  with no `reachPx`, reach is `DEFAULT_SNAP_PX`. */
  kitSettings?: KitSettingsStore;
  /** Where the marks of the snap in flight are written, for a host to draw
   *  with `projectSnapMarks`. */
  store?: SnapOutcomeStore<Vec3>;
  /** The view whose camera a gesture is cast through, unless the gesture's `SnapBegin.viewId` names one. Default the
   *  surface's. */
  viewId?: string | null;
}

let warnedGestureSources = false;

function warnGestureSources(): void {
  if (warnedGestureSources || !isDev()) return;
  warnedGestureSources = true;
  console.warn(
    '[kernel3d] a gesture passed snap `sources`, which are 2D and are not asked in a 3D host. ' +
    'List 3D sources in createSnap3dDep({ sources }).',
  );
}

/**
 * The `snap` dep over a 3D world. A gesture's `omit` is honored; its 2D
 * `sources` are not asked. A move snaps its subject's world box on the
 * plane it already moves on, or along `along` when the gesture names one; an
 * insert snaps the pointer on the ground. Each answers with a screen point and,
 * as its `landing`, the exact world point (`Landing3d`) that `translate` and
 * `createInsert3dDep` store, so a snap to a grid line stores the line's own coordinate.
 */
export function createSnap3dDep<TData, TLayer extends string>(
  world: World3d<TData, TLayer>, opts: Snap3dOptions = {},
): SnapDep {
  const store = opts.store ?? createSnapOutcomeStore<Vec3>();
  const listed = opts.sources ?? [];
  assertSnapSourceIds(listed);
  return {
    begin: (req) => {
      if (req.sources?.length) warnGestureSources();
      const omit = new Set(req.omit);
      const sources = listed.filter((s) => !omit.has(s.id));
      return createSession3d({
        req, world, sources, store, viewId: req.viewId !== undefined ? req.viewId : opts.viewId,
        reachPx: opts.reachPx ?? opts.kitSettings?.get('targets.snapPx') ?? DEFAULT_SNAP_PX,
      });
    },
  };
}

/**
 * `PoseDescriptor` over a 3D pose, with `Bounds` read as the screen box the
 * node covers.
 *
 * `forNode` is what lets a sphere bound itself as a sphere: the shape lives
 * on `node.data`. Unspecialized — the kit calling with only a pose in hand —
 * it answers with the default local box, which is the looser of the two.
 *
 * `remapBounds` and `fromBounds` take a screen rectangle, which names a pose
 * only once something supplies a depth: the one the pose they were handed
 * has, measured to its position. Each answers the pose at that depth whose
 * screen box is the rectangle asked for, as nearly as a uniform resize or an
 * unrotated box can be.
 */
export function createPoseDescriptor<TData, TLayer extends string>(
  world: World3d<TData, TLayer>, viewId?: string | null,
): PoseDescriptor<Pose3, Node3d<TData, TLayer>> {
  const specialized = new WeakMap<object, PoseDescriptor<Pose3, Node3d<TData, TLayer>>>();

  const castableViewport = createCastableViewportReader(world, viewId);

  function build(worldBox: (pose: Pose3) => Aabb): PoseDescriptor<Pose3, Node3d<TData, TLayer>> {
    const boundsIn = (vp: Viewport3d, pose: Pose3) =>
      projectAabbToScreen(worldBox(pose), viewProjectionOf(vp), rectOf(vp));
    const boundsOf = (pose: Pose3) => boundsIn(viewportOf(world, viewId), pose);

    const descriptor: PoseDescriptor<Pose3, Node3d<TData, TLayer>> = {
      forNode(node) {
        let d = specialized.get(node);
        if (!d) {
          // The pose arriving here is often an in-flight override rather than
          // `node.pose`, so the consumer is asked about that pose on this node
          // rather than about the node as committed.
          d = build((pose) => measuredBoxAt(world, node, pose));
          specialized.set(node, d);
        }
        return d;
      },

      getBounds(pose) {
        return boundsOf(pose) ?? OFF_SCREEN;
      },

      remapBounds(pose, src, dst) {
        const vp = castableViewport();
        return vp ? remappedPose(vp, worldBox, pose, src, dst) : pose;
      },

      fromBounds(bounds, template) {
        const vp = castableViewport();
        return vp ? poseFromBounds(vp, bounds, template) : template;
      },

      /**
       * Screen-space deltas resolve against the plane the node already sits on. That
       * plane differs per node, so in a move of several each takes the lead's change
       * whole (it kept its height already), and the group moves as one body. A snap
       * session's landing (`Landing3d`) is taken as it is, so what it snapped to is
       * stored exactly. */
      translate(pose, dx, dy, lead, landing) {
        const landed = landing3dOf(landing);
        if (landed) return { ...pose, position: shiftedBy(pose.position, landed.from, landed.to) };
        if (lead) return { ...pose, position: shiftedBy(pose.position, lead.from.position, lead.to.position) };
        const vp = castableViewport();
        const box = vp && boundsIn(vp, pose);
        // Read per call, as the camera reads it: a host may turn the world's up between gestures.
        const up = unitUpFor(world.up);
        return vp && box ? draggedOnLevel(vp, box, pose, { x: dx, y: dy }, up, groundAxes(up).up) : pose;
      },

      supportsRotation() {
        return false;
      },
    };

    return descriptor;
  }

  return build((pose) => aabbOfPose(pose));
}
