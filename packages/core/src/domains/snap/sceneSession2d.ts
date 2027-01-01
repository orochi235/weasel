import type { ResizeAnchor, WorldPoint } from '@weasel-js/routing';
import type { View } from '@weasel-js/geom';
import type { DebugSink } from '@weasel-js/routing';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { PlaneMap } from 'core/viewport/parallax';
import type { OriginProjection } from 'interactions/gestures/shared/originProjection';
import type { DrawnBoxes, DrawnBoxesSource } from 'interactions/actions/targets/drawnBoxes';
import { inkBoxes } from 'canvas/bounds/inkBoxes';
import type { SnapBegin, SnapConstrain, SnapGeometry, SnapResizeBox, SnapSession } from 'interactions/actions/depTypes/snapDep';
import { ownGeometryAt } from 'domains/paths/pathSnap/pathSnapSource';
import { snapSourcesFor, sourcesForRequest } from './gather';
import { createSnapOutcomeStore, type SnapOutcomeStore } from './outcomeStore';
import { buildProbes, subjectOf } from './probes2d';
import { sceneProbeReads, sceneRotations, sceneSnapFrames, withSubtrees } from './sceneReads';
import { pxPerUnit } from './screen';
import { snapDetail } from './detail';
import { createSession2d, DEFAULT_SNAP_PX } from './session2d';
import type { SnapAnchors, SnapGesture, SnapSource } from './types';
import type { AnyScene } from 'core/scene/anyScene';
import type { DrawnRungs } from 'core/scene/nodeState/nodeLod';

/** What a session over a scene runs on: its subject's probes and boxes come
 *  from `scene`, measured through `boxes`. */
export interface SceneSessionInputs {
  req: SnapBegin;
  scene: AnyScene;
  boxes: DrawnBoxes;
  sources: readonly SnapSource[];
  view(): View | null;
  reachPx: number;
  store: SnapOutcomeStore;
  /** Where a move's `geometry` probe sits. Default, when a source answering
   *  the gesture takes that role: the subject's own snap target nearest the press, then its
   *  nearest outline point, then the press. Targets and outline points must be drawn in the view
   *  and within the widest reach of those sources (each its own `reachPx`, else this one). */
  geometryAt?: (press: WorldPoint, ids: readonly string[]) => WorldPoint | null;
  /** How a pose's origin is read. Default `AUTO_ORIGIN_PROJECTION`. */
  originProjection?: OriginProjection<unknown>;
  /** How a node's rotation is read. Default `AUTO_POSE_DESCRIPTOR`. */
  poseDescriptor?: PoseDescriptor<unknown>;
  /** Each node's snap anchors, in its box frame: `SceneCanvasSnap.anchors`. */
  anchors?: SnapAnchors;
  /** Where each frame's candidates are recorded. */
  debug?: DebugSink;
  /** What the gesture's view draws each node as, read each frame. */
  lod?: () => DrawnRungs | undefined;
  layerIsPainted?: (layer: string) => boolean;
}

/** A 2D session whose probes are the subject's, read from the scene at press. */
export function createSceneSession2d(given: SceneSessionInputs): SnapSession {
  const layerIsPainted = given.req.layerIsPainted ?? given.layerIsPainted;
  const i = layerIsPainted === given.layerIsPainted ? given : { ...given, layerIsPainted };
  const geometryAt = i.geometryAt ?? defaultGeometryAt(i);
  const reads = sceneProbeReads({
    scene: i.scene, boxes: i.boxes,
    ...(geometryAt ? { geometryAt } : {}),
    ...(i.originProjection ? { originProjection: i.originProjection } : {}),
    ...(i.anchors ? { anchors: i.anchors } : {}),
  });
  const subject = subjectOf(i.req, reads);
  const excluded = i.req.exclude ?? i.req.ids;
  return createSession2d({
    req: i.req,
    sources: i.sources,
    probes: buildProbes(i.req, reads, subject),
    box: subject.box,
    resize: subject.resize,
    drawnBox: (id) => {
      const pose = reads.pose(id);
      return pose === undefined ? undefined : reads.drawnBox(id, pose);
    },
    ...(excluded ? { exclude: withSubtrees(i.scene, excluded) } : {}),
    view: i.view,
    reachPx: i.reachPx,
    scene: i.scene,
    rotationOf: sceneRotations(i.scene, i.poseDescriptor),
    frameOf: sceneSnapFrames(i.scene),
    store: i.store,
    ...(i.debug ? { debug: i.debug } : {}),
    ...(i.lod ? { lod: i.lod } : {}),
    ...(i.layerIsPainted ? { layerIsPainted: i.layerIsPainted } : {}),
  });
}

/** Where a move's `geometry` probe sits by default: the subject's outline nearest the press, searched as the
 *  sources taking that role ask, within the widest of their reaches and over what the view draws. */
function defaultGeometryAt(i: SceneSessionInputs): SceneSessionInputs['geometryAt'] {
  const geometry = snapSourcesFor(i.sources, i.req.gesture).filter((s) => s.roles.includes('geometry'));
  if (geometry.length === 0) return undefined;
  const reachPx = Math.max(...geometry.map((s) => s.reachPx ?? i.reachPx));
  return (press, ids) => ownGeometryAt(
    i.scene, press, withSubtrees(i.scene, ids), pxPerUnit(i.view(), i.req.plane?.() ?? null),
    reachPx, snapDetail(i).drawnAs,
  );
}

/** Options for {@link createSnapSession2d}. */
export interface SnapSession2dOptions {
  scene: AnyScene;
  /** The camera the reach is measured through. */
  view: View;
  sources: readonly SnapSource[];
  gesture: SnapGesture;
  /** World coords. */
  press: WorldPoint;
  /** The subject, whose geometry offers no targets unless `exclude` says otherwise. */
  ids?: readonly string[];
  /** The nodes that offer no targets. Default `ids`. */
  exclude?: readonly string[];
  /** The container a subject not yet in the scene lands in. */
  parent?: string;
  /** Point gestures: the previous anchor, a line's start. */
  origin?: WorldPoint;
  constrain?: SnapConstrain;
  /** Move: the one direction the subject moves in, as `SnapBegin.along`. */
  along?: readonly number[];
  /** Ids of `sources` this gesture does not ask. */
  omit?: readonly string[];
  /** Resize: the sides the drag pins. */
  handle?: ResizeAnchor;
  /** Rotate: the point the angle turns about. */
  pivot?: WorldPoint;
  /** Rotate: the subject's angle at press. */
  theta0?: number;
  /** Angle gestures: the reach as an angle, radians. */
  reachRad?: number;
  /** Resize: the box `handle` belongs to. Default: the subjects' drawn box. */
  box?: SnapResizeBox;
  also?: SnapGeometry;
  /** The reach of a source that sets none, in screen px. Default `DEFAULT_SNAP_PX`. */
  reachPx?: number;
  /** Where the session writes its marks. Default: a store of its own. */
  store?: SnapOutcomeStore;
  /** How poses are read. Default `AUTO_POSE_DESCRIPTOR`. */
  poseDescriptor?: PoseDescriptor<unknown>;
  /** Whether drawn boxes include the stroke. Default `true`. */
  boundsIncludeStroke?: boolean;
  /** How each node's drawn box is measured: the host's `drawnBoxes` dep,
   *  when its actions read one. Default `inkBoxes`, as `<SceneCanvas>` sources. */
  drawnBoxes?: DrawnBoxesSource;
  /** How a pose's origin, the point a grid or a guide snaps, is read.
   *  Default `AUTO_ORIGIN_PROJECTION`: a rect's `{x, y}`, a path's bounds. */
  originProjection?: OriginProjection<unknown>;
  /** Points of each node a move snaps, in its own box frame, as
   *  `SceneCanvasSnap.anchors`. */
  anchors?: SnapAnchors;
  /** How `view`'s world maps into the parallax plane the gesture's points
   *  are in. Default: they are in `view`'s own world. */
  plane?: PlaneMap | null;
  /** What `view` draws each node as. Default: everything in full. */
  lod?: DrawnRungs;
}

/**
 * One gesture's snapping over a scene: the session a canvas's `snap` dep
 * begins (exported only to tests, as `createSnapSession2dForTests`), built from the same probes and
 * drawn boxes. Call `at` with each world point the gesture reaches, and
 * `end` when it lets go. Throws if two of `sources` share an id, as a canvas does.
 */
export function createSnapSession2d(opts: SnapSession2dOptions): SnapSession {
  const view = opts.view;
  const req: SnapBegin = {
    gesture: opts.gesture,
    press: opts.press,
    ...(opts.ids ? { ids: opts.ids } : {}),
    ...(opts.exclude ? { exclude: opts.exclude } : {}),
    ...(opts.parent !== undefined ? { parent: opts.parent } : {}),
    ...(opts.origin ? { origin: opts.origin } : {}),
    ...(opts.constrain ? { constrain: opts.constrain } : {}),
    ...(opts.along ? { along: opts.along } : {}),
    ...(opts.handle ? { handle: opts.handle } : {}),
    ...(opts.pivot ? { pivot: opts.pivot } : {}),
    ...(opts.theta0 !== undefined ? { theta0: opts.theta0 } : {}),
    ...(opts.reachRad !== undefined ? { reachRad: opts.reachRad } : {}),
    ...(opts.box ? { box: opts.box } : {}),
    ...(opts.also ? { also: opts.also } : {}),
    ...(opts.plane ? { plane: () => opts.plane ?? null } : {}),
  };
  return createSceneSession2d({
    req,
    scene: opts.scene,
    boxes: (opts.drawnBoxes ?? inkBoxes)({
      scene: opts.scene,
      view: { get: () => view, set: () => {} },
      ...(opts.poseDescriptor ? { poseDescriptor: opts.poseDescriptor } : {}),
      ...(opts.boundsIncludeStroke !== undefined ? { boundsIncludeStroke: opts.boundsIncludeStroke } : {}),
    }),
    sources: sourcesForRequest(opts.sources, opts.omit ? { omit: opts.omit } : {}),
    view: () => view,
    reachPx: opts.reachPx ?? DEFAULT_SNAP_PX,
    store: opts.store ?? createSnapOutcomeStore(),
    ...(opts.originProjection ? { originProjection: opts.originProjection } : {}),
    ...(opts.poseDescriptor ? { poseDescriptor: opts.poseDescriptor } : {}),
    ...(opts.anchors ? { anchors: opts.anchors } : {}),
    ...(opts.lod ? { lod: () => opts.lod } : {}),
  });
}
