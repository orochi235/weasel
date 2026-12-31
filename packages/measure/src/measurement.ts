import { type MarkNode, type SceneNode, type RectPose, sceneMagnification, type ScopedScene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { rectBetween, type Point } from '@weasel-js/geom';

/** A world-space point. */
export type MeasurePoint = Point;

/**
 * The frame each end of a measurement landed in: the node declaring a unit
 * scope it was placed inside (`createUnitFrameLookup`), or `null` for the top of the
 * tree. The measurement reads in the scope chain the two frames share, so ends
 * in one frame, or in frames declaring equal scopes, read that frame's
 * modeled length, and ends whose frames disagree read the innermost frame
 * holding both, which is world when only the root does.
 */
export interface MeasureFrames {
  readonly start: NodeId | null;
  readonly end: NodeId | null;
}

/**
 * The offset from `start` to `end`, in world units. `dx` and `dy` are on the
 * world's own axes, where y grows downward; `angle` reads like a protractor
 * instead, counterclockwise-positive on screen, so a line rising up and to
 * the right at 30° reads +30°. The canvas's own rotations are
 * clockwise-positive: a rotate that follows the line turns by `-angle`.
 */
export interface Measurement {
  readonly start: MeasurePoint;
  readonly end: MeasurePoint;
  readonly dx: number;
  readonly dy: number;
  readonly distance: number;
  /** `atan2(-dy, dx)`, in `(-π, π]`. Zero for a zero-length measurement. */
  readonly angle: number;
  /** The frames its ends landed in. Absent, it reads in world. */
  readonly frames?: MeasureFrames;
}

/** Measure from `start` to `end`, landed in `frames`. */
export function measureBetween(start: MeasurePoint, end: MeasurePoint, frames?: MeasureFrames): Measurement {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  return {
    start: { x: start.x, y: start.y },
    end: { x: end.x, y: end.y },
    dx,
    dy,
    distance: Math.hypot(dx, dy),
    // `|| 0` drops the sign of a negated zero, which would read a leftward line as -π.
    angle: dx === 0 && dy === 0 ? 0 : Math.atan2(-dy || 0, dx),
    ...(frames ? { frames: { start: frames.start, end: frames.end } } : {}),
  };
}

/** How large the frame `frames` share is drawn in world: a measurement's
 *  world lengths divided by it are its modeled lengths. 1 without frames. */
export function measureMagnification(scene: ScopedScene, frames: MeasureFrames | undefined): number {
  if (!frames || frames.start === null || frames.end === null) return 1;
  return sceneMagnification(scene, [frames.start, frames.end], { inclusive: true });
}

/** What a measurement node keeps in `data`: its two ends, in world units, and
 *  the frames they landed in. A `label` beside it names the node in a layer
 *  list. `created` counts up over the measurements drawn on a layer, so the
 *  newest is known whatever they are restacked into; one without it counts as
 *  older than any with it. */
export interface MeasureData {
  measure: { start: MeasurePoint; end: MeasurePoint; frames?: MeasureFrames };
  label?: string;
  created?: number;
}

/** Where an end placed at a world point lands: what a `createUnitFrameLookup` lookup answers. */
export type MeasureFrameAt = (p: MeasurePoint) => NodeId | null;

/** Which end of a measurement. */
export type MeasureEnd = 'start' | 'end';


/** Whether `a` and `b` are the same point: two ends there make a measurement with no length, which is never kept. */
export function samePoint(a: MeasurePoint, b: MeasurePoint): boolean {
  return a.x === b.x && a.y === b.y;
}

/** Whether two measurements' ends sit at the same points, landed in the same frames. */
export function sameMeasure(a: MeasureData['measure'], b: MeasureData['measure']): boolean {
  return samePoint(a.start, b.start) && samePoint(a.end, b.end)
    && (a.frames?.start ?? null) === (b.frames?.start ?? null)
    && (a.frames?.end ?? null) === (b.frames?.end ?? null);
}

const isPoint = (p: unknown): p is MeasurePoint =>
  typeof p === 'object' && p !== null
  && Number.isFinite((p as { x?: unknown }).x) && Number.isFinite((p as { y?: unknown }).y);

const isFrame = (f: unknown): boolean => f === null || typeof f === 'string';

/** The ends `node` measures between, or null when it is not a measurement: its `data.measure` must hold `start`
 *  and `end` points with finite numeric `x` and `y`, and `frames`, when present, a node id or null for each end.
 *  Anything else under `measure` is some other data, and the node is left to its own painter. */
export function measureEndsOf(node: Pick<SceneNode<unknown, string, unknown>, 'data'> | undefined): MeasureData['measure'] | null {
  const m: unknown = (node?.data as { measure?: unknown } | null | undefined)?.measure;
  if (typeof m !== 'object' || m === null) return null;
  const { start, end, frames } = m as { start?: unknown; end?: unknown; frames?: unknown };
  if (!isPoint(start) || !isPoint(end)) return null;
  if (frames !== undefined) {
    if (typeof frames !== 'object' || frames === null) return null;
    const f = frames as { start?: unknown; end?: unknown };
    if (!isFrame(f.start) || !isFrame(f.end)) return null;
  }
  return m as MeasureData['measure'];
}

/** `node`'s creation number (`MeasureData.created`): -Infinity for one with none, older than every one with it. */
export function measureCreated(node: Pick<SceneNode<unknown, string, unknown>, 'data'> | undefined): number {
  const n = (node?.data as { created?: unknown } | null | undefined)?.created;
  return typeof n === 'number' && Number.isFinite(n) ? n : -Infinity;
}

/** The measurement `node` holds, or null when it is not one. */
export function measurementOf(node: Pick<SceneNode<unknown, string, unknown>, 'data'> | undefined): Measurement | null {
  const ends = measureEndsOf(node);
  return ends ? measureBetween(ends.start, ends.end, ends.frames) : null;
}

/** The box a measurement's pose holds: its two ends' bounds, which is what
 *  culling, area queries, and fitting the view read. */
export function measurePose(start: MeasurePoint, end: MeasurePoint): RectPose {
  return rectBetween(start.x, start.y, end.x, end.y);
}

/** A measurement node on `layer`, ready to insert, or to list in a scene's
 *  `initial` nodes: typed with that layer and a `RectPose`. */
export function measureNode<TLayer extends string>(
  id: NodeId,
  layer: TLayer,
  start: MeasurePoint,
  end: MeasurePoint,
  frames?: MeasureFrames,
): MarkNode<MeasureData, TLayer, RectPose> {
  const data: MeasureData = { measure: { start: { ...start }, end: { ...end }, ...(frames ? { frames: { ...frames } } : {}) } };
  return { id, kind: 'mark', layer, parent: null, pose: measurePose(start, end), data };
}

/** `node`'s data and pose with its `which` end moved to `to`, landed in
 *  `frame`. Without `frame` the end keeps the one it had. */
export function withMeasureEnd(
  node: SceneNode<unknown, string, unknown>,
  which: MeasureEnd,
  to: MeasurePoint,
  frame?: NodeId | null,
): { data: MeasureData; pose: RectPose } | null {
  const ends = measureEndsOf(node);
  if (!ends) return null;
  const next = { ...ends, [which]: { x: to.x, y: to.y } };
  if (frame !== undefined) next.frames = { start: ends.frames?.start ?? null, end: ends.frames?.end ?? null, [which]: frame };
  const data: MeasureData = { ...(node.data as MeasureData), measure: next };
  return { data, pose: measurePose(next.start, next.end) };
}
