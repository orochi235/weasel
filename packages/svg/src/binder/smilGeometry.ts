/**
 * A shape's geometry attributes as clip targets: `r`, `cx`, `width`, `points`, `d` and the rest a
 * shape takes. A sampled value is lowered as the parse lowered the shape, through the same matrix,
 * then into the node's frame; a node the import left in a frame of its own, a stroked path under a
 * skew (`framedPath`), takes it back through that frame's linear part first. A node draws its stored path fitted to its pose's box, so the value
 * on screen is shown as an override's `path`, drawn where it is, and a committed one writes the
 * path and the box together.
 */
import { getOwn, setOwn } from '@weasel-js/registry';
import { createTarget, type Target, type TargetAxes } from '@weasel-js/animator';
import { type DataTargetScene, type PoseOverride } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import {
  multiply, poseFrameInverseOf, poseFrameOf, poseLinearOf, type Affine, type Rect, boundsOfPath, transformPath,
  type Path,
} from '@weasel-js/geom';
import { storedFrameOf } from '../geometry/framedPath';
import { shapePath, sizeDisables, type ShapeGeometry } from '../read/lowerLeaf';
import type { AnimatedShape } from '../types';
import type { SvgDraftPose } from '../unpack/draftPose';
import { pathPartsOf, sameCommands, writePathData, type PathParts } from '../smil/smilPathData';
import { parsePoints } from '../read/shapes';
import { createPlacements, type Placements } from './smilPlacement';

/** The part of a scene `svgClipBinder` reads and writes. A `Scene` of the drafts' poses satisfies it. */
export interface SvgClipScene extends DataTargetScene<Record<string, unknown>> {
  get(id: NodeId): { pose: SvgDraftPose; data: Record<string, unknown>; hidden?: boolean } | undefined;
  setPose(id: NodeId, pose: SvgDraftPose): void;
  setHidden(id: NodeId, hidden: boolean): void;
}

type Value = number | number[] | string;

/** One element's geometry as its targets move it: committed attribute values, the ones shown, and the one ply showing them. */
interface Shape {
  readonly committed: Record<string, number | string>;
  readonly shown: Map<string, Value>;
  readonly ply: PoseOverride<unknown, Record<string, unknown>>;
  /** From the document's coordinates, where the parse put the path, into the node's frame. */
  readonly frame: Affine;
  /** The linear part of the frame the node holds its path in, where the import left it one; null for none. */
  readonly linear: Affine | null;
}

/** `path`, in the document's coordinates, as a node drawn under `linear` stores it. */
function storedIn(path: Path, linear: Affine | null): Path {
  const to = linear && storedFrameOf(path, linear);
  return to ? transformPath(path, to) : path;
}

/** `path`, in the document's coordinates, as an override shows it on a node at `pose`: in the node's frame, and for
 *  one the import left in a frame of its own, taken back through the one `pose` draws in now. */
function shownIn(path: Path, s: Shape, pose: SvgDraftPose | undefined): Path {
  const back = s.linear && pose && poseFrameInverseOf(pose);
  return transformPath(path, back ? multiply(back, s.frame) : s.frame);
}

/** The linear part of the frame `pose` holds a path in, where it holds one beyond a turn. */
function linearOf(pose: SvgDraftPose): Affine | null {
  return poseLinearOf(pose) ? poseFrameOf(pose) : null;
}

/** Path strings' numbers as axes, put back into their own commands: what moves a `d` as SMIL interpolates one.
 *  `template` and each of `keys` with commands of its own make a set of commands, named by the last axis, whose
 *  values ride the other axes; a value with commands none of them has is kept whole and named by the last axis too. */
export function pathDataAxes(template: string, keys: readonly string[] = []): TargetAxes<string> {
  const known: PathParts[] = [];
  for (const d of [template, ...keys]) {
    const p = pathPartsOf(d);
    if (!known.some((k) => sameCommands(k, p))) known.push(p);
  }
  const n = Math.max(...known.map((k) => k.numbers.length));
  const others: string[] = [];
  return {
    count: n + 1,
    to(d) {
      const p = pathPartsOf(d);
      const at = known.findIndex((k) => sameCommands(k, p));
      if (at >= 0) return [...p.numbers, ...new Array<number>(n - p.numbers.length).fill(0), at];
      if (!others.includes(d)) others.push(d);
      return [...new Array<number>(n).fill(0), known.length + others.indexOf(d)];
    },
    from(a) {
      const at = Math.round(a[n]);
      const parts = known[at];
      return parts ? writePathData(parts, Array.from(a).slice(0, parts.numbers.length)) : others[at - known.length];
    },
  };
}

/** A list of numbers as `count` axes and one more for its length, so a list steps to one of another length, as a
 *  `points` animation's values may. */
function listAxes(count: number): TargetAxes<number[]> {
  return {
    count: count + 1,
    to: (v) => [...v.slice(0, count), ...new Array<number>(Math.max(0, count - v.length)).fill(0), Math.min(v.length, count)],
    from: (a) => Array.from(a).slice(0, Math.round(a[count])),
  };
}

/** How much `to` is `from` scaled, alike on both axes; null where `from` has no size. */
export function scaleBetween(from: { width: number; height: number }, to: { width: number; height: number }): number | null {
  return from.width > 0 ? to.width / from.width : from.height > 0 ? to.height / from.height : null;
}

/** The map from `path`'s own bounds to `box`, scaled alike on both axes, as an import places a shape; by `scale`
 *  where the path has no size to tell. */
function frameOf(path: Path, box: Rect, scale: () => number): Affine {
  const b = boundsOfPath(path);
  const s = scaleBetween(b, box) ?? scale();
  return [s, 0, 0, s, box.x - b.x * s, box.y - b.y * s];
}

const quiet = (): void => {};

/** What a shape committed at a geometry SVG draws nothing for stores. */
const EMPTY: Path = { kind: 'polygon', commands: new Uint8Array(0), coords: new Float32Array(0), fillRule: 'nonzero' };

/**
 * A maker of geometry targets for the shapes of one import: `target(nodeId, shape, attribute)`
 * is the target of one attribute of the shape drafted as node `nodeId`, the same one each call.
 * Undefined where the node is gone or the shape does not take the attribute. `scale` is how much the import
 * scaled its boxes, for a shape of no size. `keys` are the values the clip's tracks move the attribute through. A
 * node whose transform animates as well is placed where that transform's change puts the box, through `placements`.
 */
export function createGeometryTargets(
  scene: SvgClipScene, scale: () => number, placements: Placements = createPlacements(),
): (id: string, shape: AnimatedShape, attribute: string, keys?: readonly unknown[]) => Target<Value> | undefined {
  const shapes = new Map<string, Shape>();
  const targets = new Map<string, Target<Value>>();

  const lowered = (shape: AnimatedShape, g: ShapeGeometry): Path | null => {
    const path = sizeDisables(shape.tag, g) ? null : shapePath(shape.tag, g, shape.matrix, quiet);
    return path?.kind === 'polygon' && shape.evenodd ? { ...path, fillRule: 'evenodd' } : path;
  };

  const reshow = (id: NodeId, s: Shape, shape: AnimatedShape): void => {
    const mover = placements.movers.get(id);
    if (s.shown.size === 0) {
      scene.overrides.clear(id, s.ply);
      if (placements.boxes.delete(id)) mover?.reshow();
      return;
    }
    const g: Record<string, number | string> = { ...s.committed };
    for (const [k, v] of s.shown) setOwn(g, k, Array.isArray(v) ? v.join(' ') : v);
    const path = lowered(shape, g);
    // Geometry SVG draws nothing for is shown as nothing, not as what was there before.
    if (path) {
      const shown = shownIn(path, s, scene.get(id)?.pose);
      if (mover) {
        // The box at rest, which the transform's change carries: the path goes with it, and the pose beside it.
        const box = boundsOfPath(shown);
        placements.boxes.set(id, box);
        mover.reshow();
        const pose = mover.shownAt(box);
        s.ply.pose = pose;
        s.ply.path = transformPath(shown, [1, 0, 0, 1, pose.x - box.x, pose.y - box.y]);
      } else {
        s.ply.path = shown;
      }
      delete s.ply.alpha;
    } else {
      delete s.ply.path;
      delete s.ply.pose;
      if (placements.boxes.delete(id)) mover?.reshow();
      s.ply.alpha = 0;
    }
    if (!scene.overrides.has(id, s.ply)) scene.overrides.set(id, s.ply);
  };

  return (id, shape, attribute, keys = []) => {
    const nid = id as NodeId;
    const key = `${id}\u0000${attribute}`;
    const held = targets.get(key);
    if (held && (held.active || scene.get(nid))) return held;
    const node = scene.get(nid);
    const data = node?.data as { path?: Path } | undefined;
    if (!node || !data?.path || !Object.hasOwn(shape.geometry, attribute)) return undefined;
    const state = shapes.get(id) ?? {
      committed: { ...shape.geometry }, shown: new Map(), ply: {}, frame: frameOf(data.path, node.pose, scale), linear: linearOf(node.pose),
    };
    shapes.set(id, state);
    placements.replacers.set(id, () => { if (state.shown.size > 0) reshow(nid, state, shape); });
    const start = getOwn(state.committed, attribute)!;
    const asValue = (v: number | string): Value => (attribute === 'points' ? parsePoints(String(v)).flatMap(({ x, y }) => [x, y]) : v);
    const target: Target<Value> = createTarget<Value>({
      get: () => asValue(getOwn(state.committed, attribute)!),
      set(value) {
        setOwn(state.committed, attribute, Array.isArray(value) ? value.join(' ') : value);
        const n = scene.get(nid);
        if (!n) return;
        const drawn = lowered(shape, state.committed);
        const path = drawn ? storedIn(drawn, state.linear) : EMPTY;
        const box = path === EMPTY ? { x: n.pose.x, y: n.pose.y, width: 0, height: 0 } : boundsOfPath(transformPath(path, state.frame));
        const mover = placements.movers.get(id);
        scene.untracked(() => {
          scene.update(nid, { data: { ...n.data, path } });
          const rest = { x: box.x, y: box.y, width: box.width, height: box.height };
          if (mover) mover.commitBox(rest, (pose) => scene.setPose(nid, pose));
          else scene.setPose(nid, { ...n.pose, ...rest });
        });
      },
      axes: (attribute === 'd' && typeof start === 'string' ? pathDataAxes(start, keys.filter((k): k is string => typeof k === 'string'))
        : attribute === 'points' ? listAxes(Math.max(...keys.map((k) => (Array.isArray(k) ? k.length : 0)), (asValue(start) as number[]).length))
          : undefined) as TargetAxes<Value> | undefined,
      show(value) {
        if (target.active) state.shown.set(attribute, value);
        else state.shown.delete(attribute);
        reshow(nid, state, shape);
      },
      publish: () => scene.overrides.commit(),
    });
    targets.set(key, target);
    return target;
  };
}
