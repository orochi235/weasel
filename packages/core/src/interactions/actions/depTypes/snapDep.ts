/** The `snap` dep: what a drawn or dragged point locks to. */

import type { Path } from '@weasel-js/geom';
import type { ResizeAnchor, WorldPoint } from '@weasel-js/routing';
import type { PlaneMap } from 'core/viewport/parallax';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { SnapGesture, SnapMark, SnapSource } from 'domains/snap/types';

/** Geometry a gesture brings to snap to that is in no scene node: what stays
 *  put of a path whose anchors it is dragging. World coords. */
export interface SnapGeometry {
  paths?: readonly Path[];
  /** Points to snap to as anchors. */
  anchors?: readonly WorldPoint[];
}

/** What builds a gesture's input subspace while `snap.constrain` is held:
 *  an angle step in radians about `origin` (a rotate's every multiple of
 *  it, required; finite and nonzero, or the gesture throws), an axis or 45° lock about the press, or a resize's
 *  aspect. */
export type SnapConstrain = { step: number } | 'aspect' | 'axis';

/** The box a resize drags, as drawn, in its own frame. */
export interface SnapResizeBox {
  bounds: Bounds;
  /** Its frame into ctx coordinates, an affine map. Default: the identity. */
  toWorld?: (p: WorldPoint) => WorldPoint;
}

/** What a gesture tells the snap dep when it starts. Points are ctx
 *  coordinates: world in 2D. */
export interface SnapBegin {
  gesture: SnapGesture;
  press: WorldPoint;
  /** The subject, whose geometry offers no targets unless `exclude` says otherwise. */
  ids?: readonly string[];
  /** The nodes that offer no targets, with everything under them. Default `ids`; a clone,
   *  whose source stays where it was, passes none so its copy can line up with it. */
  exclude?: readonly string[];
  /** The container a subject not yet in the scene lands in: an insert's
   *  target. Absent for the top of the tree, or a gesture with `ids`. */
  parent?: string;
  /** Resize: the sides the drag pins. An axis left `free` is an edge handle. */
  handle?: ResizeAnchor;
  /** Resize: the box `handle` belongs to. Default: the subject's drawn box,
   *  axis-aligned. */
  box?: SnapResizeBox;
  /** Rotate, handle: the point the angle turns about. Default `press`. */
  pivot?: WorldPoint;
  /** Rotate: the subject's angle at press, radians. Default 0. */
  theta0?: number;
  /** Angle gestures: the reach as an angle, radians, in place of screen px
   *  through the press radius; it overrides each source's `reachPx` and is
   *  not capped. */
  reachRad?: number;
  /** Point gestures: the fixed end of what the gesture draws — a span's
   *  start, the previous anchor, the anchor a handle pulls from. Tangent and
   *  perpendicular targets are measured from it, a `constrain` step turns
   *  about it, and no point target on it is offered. */
  origin?: WorldPoint;
  also?: SnapGeometry;
  constrain?: SnapConstrain;
  /** Move: the one direction the subject moves in, in the host's world
   *  coordinates — two numbers in 2D, three in a 3D host. The session holds
   *  δ to the line through the press along it, whatever modifiers are held. */
  along?: readonly number[];
  /** How the camera's world maps into the parallax plane the gesture's points
   *  are in, read each frame; absent or null in the camera's own world. */
  plane?: () => PlaneMap | null;
  /** The view whose camera a host with several casts the gesture's points through, in place of the one its dep
   *  was built for; null for the surface's. Absent: the dep's own. A `<CanvasView>` names itself on every gesture
   *  run in it that names none. */
  viewId?: string | null;
  /** The asking view’s live layer visibility. Omitted when the host draws every layer. */
  layerIsPainted?: (layer: string) => boolean;
  /** Sources asked for this gesture only, after the canvas's own, under the
   *  same ranking; one sharing an id with a source still asked throws. Their
   *  points are 2D world coordinates, so a 3D host does not take them. */
  sources?: readonly SnapSource[];
  /** Ids of sources this gesture does not ask: listed, registered or a
   *  canvas default. */
  omit?: readonly string[];
}

/** The snap roles held this frame. */
export interface SnapMods {
  /** No source answers; the input subspace still applies. */
  suspend: boolean;
  constrain: boolean;
  /** Angle gestures: the angle stays at `theta0`, and no step or source
   *  is asked. */
  hold?: boolean;
}

/** Where a session put one frame's point, and the marks to draw for it. */
export interface SnapOutcome {
  point: WorldPoint;
  /** Whether some target holds the point. */
  held: boolean;
  marks: readonly SnapMark[];
  /**
   * The host's own exact reading of where the subject landed, in whatever
   * terms its poses use: a 3D host's world position, which `point`, a ctx
   * point, can only say to within rounding. Core never reads it. It holds for
   * this `point` only: a move hands it to the pose descriptor's `translate` for
   * the delta `point` makes, and an insert to `InsertEnds.landings` for an end
   * at `point`, and neither passes it on once a behavior has moved the point.
   */
  landing?: unknown;
}

/** One gesture's snapping, from press to release. */
export interface SnapSession {
  /** Where `p` lands. */
  at(p: WorldPoint, mods: SnapMods): SnapOutcome;
  /** Where the angle `theta` (radians, about `pivot`) lands. `radius` is the gesture's distance from `pivot` now,
   *  which sources read as `AngleCollect.radius`; leave it out where the gesture has none. */
  angle(theta: number, mods: SnapMods, radius?: number): { theta: number; marks: readonly SnapMark[] };
  /** Clears the gesture's marks. A later `at` or `angle` may claim them again. */
  end(): void;
}

/**
 * Snapping, for every gesture that snaps: each one begins a session at press
 * and asks it, frame by frame, where its point lands. Points are ctx
 * coordinates — world in 2D, screen in a 3D host.
 */
export interface SnapDep {
  /** Start a gesture's snap session. */
  begin(req: SnapBegin): SnapSession;
}

/** `dep` as a view hands it to the gestures run in it: a request naming no view names `viewId`. */
export function snapDepIn(dep: SnapDep, viewId: string, layerIsPainted?: SnapBegin['layerIsPainted']): SnapDep {
  return {
    begin: (req) => {
      if (req.viewId !== undefined && req.viewId !== viewId) return dep.begin(req);
      const gate = req.layerIsPainted ?? layerIsPainted;
      return dep.begin({ ...req, viewId, ...(gate ? { layerIsPainted: gate } : {}) });
    },
  };
}
