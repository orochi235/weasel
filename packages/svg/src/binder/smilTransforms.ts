/**
 * An element's `transform` as clip targets, one per `<animateTransform>`. The import bakes
 * the document's transform into each leaf, so an animated one moves every leaf it reaches by the
 * change from that baked transform, carried in the leaf's pose: its box moved and its `transform`
 * turned, scaled or skewed about the box's center. Where several animated transforms reach one
 * leaf, their changes compose, the outer applied last, as the document nests them.
 */
import { createTarget, type Target, type TargetAxes } from '@weasel-js/animator';
import { boundsOfPath, transformPath, type NodeId, type Path, type PoseOverride } from '@weasel-js/core';
import { invert, multiply, rotate, transformPoint, type Affine, type PoseLinear } from '@weasel-js/geom';
import { parseTransform } from '../geometry/transform';
import { cssTransformMatrix, cssTransformRest, isCssTransformType } from '../cssAnimation/cssTransformTrack';
import type { AnimatedTransform } from '../types';
import type { SvgDraftPose } from '../unpack/draftPose';
import type { SvgClipScene } from './smilGeometry';
import { MOTION_HELD, NEUTRAL, neutralOf, transformKeyOf, transformTypeOf } from '../smil/smilValues';
import { createPlacements, type Mover, type Placements } from './smilPlacement';

/** A leaf transforms reach: its pose with no change applied, the map from the document's
 *  coordinates into its frame, its one ply, and the elements reaching it, outermost first. */
interface Leaf {
  readonly node: NodeId;
  rest: SvgDraftPose;
  /** The pose the targets last wrote, or found at binding, and the change in its frame it was written under. */
  written: SvgDraftPose;
  writtenBy: Affine;
  readonly frame: Affine;
  readonly frameInverse: Affine;
  readonly ply: PoseOverride<unknown, Record<string, unknown>>;
  readonly elements: Element[];
  /** A shape whose own transform is singular: its geometry through the transforms above it, which the leaf is drawn as. */
  unbaked?: Path;
}

/** An element whose transform is animated: the values committed and shown for each type, and its depth in the document. */
interface Element {
  readonly record: AnimatedTransform;
  readonly depth: number;
  readonly committed: Map<string, number[]>;
  readonly shown: Map<string, number[]>;
  readonly leaves: Leaf[];
}

const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];

const quiet = (): void => {};

/** A transform type's values as axes, with one more that is 0 where the animation has let go, the empty list. A value
 *  shorter than `neutral` takes the rest from it. */
function letGoAxes(neutral: readonly number[]): TargetAxes<number[]> {
  const n = neutral.length;
  return {
    count: n + 1,
    to: (v) => (v.length > 0 ? [...neutral.map((x, i) => v[i] ?? x), 1] : [...neutral, 0]),
    from: (a) => (a[n] >= 0.5 ? Array.from({ length: n }, (_, i) => a[i]) : []),
  };
}

/** `rest` moved by `by`, a map in its own frame's coordinates: its center carried and its linear part turned into its `transform`. */
function poseMovedBy(rest: SvgDraftPose, by: Affine): SvgDraftPose {
  const cx = rest.x + rest.width / 2;
  const cy = rest.y + rest.height / 2;
  const [x, y] = transformPoint(by, cx, cy);
  const turn = rest.rotation ? rotate(rest.rotation) : null;
  const [a, b, c, d] = rest.transform ?? [1, 0, 0, 1];
  let linear: Affine = multiply([by[0], by[1], by[2], by[3], 0, 0], turn ?? IDENTITY);
  if (turn) linear = multiply(invert(turn)!, linear);
  linear = multiply(linear, [a, b, c, d, 0, 0]);
  const transform: PoseLinear = [linear[0], linear[1], linear[2], linear[3]];
  return { ...rest, x: rest.x + x - cx, y: rest.y + y - cy, transform };
}

/** The matrix of one SMIL function's values. */
const matrixOf = (type: string, v: number[]): Affine => parseTransform(`${type}(${v.join(' ')})`, quiet);

/** `record`'s transform under `values`, keyed by {@link transformKeyOf}: each animation in its stack added onto what
 *  comes before it or replacing it, and an `<animateMotion>`'s move (`motion`) and turn outside it all, in its parent's space. */
function transformUnder(record: AnimatedTransform, values: ReadonlyMap<string, number[]>): Affine {
  const motion = values.get('motion');
  const own = ownUnder(record, values);
  if (!motion || motion.length === 0) return own;
  const [x, y, angle = 0] = motion;
  const turned = angle === 0 ? own : multiply(matrixOf('rotate', [angle]), own);
  return multiply(matrixOf('translate', [x, y]), turned);
}

/** {@link transformUnder} without its motion. A CSS animation's value is the whole transform, over any SMIL ones. */
function ownUnder(record: AnimatedTransform, values: ReadonlyMap<string, number[]>): Affine {
  for (const [key, v] of values) if (v.length > 0 && isCssTransformType(key)) return cssTransformMatrix(key, v);
  if (!record.stack) {
    const moved = [...values].filter(([key]) => key !== 'motion');
    // An element only a motion moves keeps its own transform, unless that is the motion at rest.
    if (moved.length === 0) return record.moved && values.get('motion')?.length ? IDENTITY : record.own;
    return moved.reduce<Affine>((m, [key, v]) => (v.length > 0 ? multiply(m, matrixOf(transformTypeOf(key), v)) : m), IDENTITY);
  }
  let m = record.own;
  const seen = new Map<string, number>();
  for (const { type, sum } of record.stack) {
    const n = (seen.get(type) ?? 0) + 1;
    seen.set(type, n);
    // An empty list is the animation let go: the element's transform stands as what comes before it has it.
    const v = values.get(transformKeyOf(type, n));
    if (v && v.length > 0) m = sum ? multiply(m, matrixOf(type, v)) : matrixOf(type, v);
  }
  return m;
}

/** The change `values` make to `record`'s transform, in the document's coordinates; null for a singular one. */
function changeOf(record: AnimatedTransform, values: ReadonlyMap<string, number[]>): Affine | null {
  if (record.unbaked || !invert(record.own)) {
    // Its drafts' geometry is the unbaked shapes', which the transform it stands at moves even at rest.
    const aboveInverse = invert(record.above);
    return aboveInverse && multiply(record.above, multiply(values.size === 0 ? record.own : transformUnder(record, values), aboveInverse));
  }
  if (values.size === 0) return IDENTITY;
  const now = transformUnder(record, values);
  const ownInverse = invert(record.own);
  const aboveInverse = invert(record.above);
  if (!ownInverse || !aboveInverse) return null;
  return multiply(record.above, multiply(now, multiply(ownInverse, aboveInverse)));
}

/** What a transform target reaches: the leaf nodes under the element, and each one's frame (from the document's coordinates into the node's). */
export interface TransformReach {
  readonly nodes: readonly string[];
  readonly depth: number;
  frameOf(node: string): Affine | null;
  /** A node's geometry through the transforms above a singular one, where it holds it collapsed. */
  unbakedOf?(node: string): Path | undefined;
}

const committedOf = (e: Element): ReadonlyMap<string, number[]> => e.committed;
const nowOf = (e: Element): ReadonlyMap<string, number[]> => (e.shown.size === 0 ? e.committed : new Map([...e.committed, ...e.shown]));

/** How the leaves transforms reach are posed, shown and committed in `scene`, and answer for to their geometry. */
function leafMotion(scene: SvgClipScene, placements: Placements) {
  /** The change every element's values, as `pick` reads them, make to `leaf`, in the document's coordinates; null where
   *  a change is singular, or nothing has moved a leaf drawn as its draft. */
  const changeAt = (leaf: Leaf, pick: (e: Element) => ReadonlyMap<string, number[]>): Affine | null => {
    let by = IDENTITY;
    let moved = false;
    for (const e of leaf.elements) {
      const values = pick(e);
      if (values.size > 0) moved = true;
      const change = changeOf(e.record, values);
      if (!change) return null;
      by = multiply(by, change);
    }
    return moved || leaf.unbaked ? by : null;
  };
  /** `by`, a change in the document's coordinates, in `leaf`'s frame. */
  const inFrame = (leaf: Leaf, by: Affine): Affine => multiply(leaf.frame, multiply(by, leaf.frameInverse));
  /** `leaf`'s pose with no change applied. Where the node's pose is not the one last written, an edit since, it is
   *  taken back from that pose through the change last written, so the edit stands under every change after it. */
  const restOf = (leaf: Leaf): SvgDraftPose => {
    const now = scene.get(leaf.node)?.pose;
    if (now && now !== leaf.written) {
      const back = invert(leaf.writtenBy);
      if (back) leaf.rest = leaf.writtenBy === IDENTITY ? now : poseMovedBy(now, back);
      leaf.written = now;
    }
    return leaf.rest;
  };
  /** `leaf`'s pose with no change applied, in the box its geometry shows where it shows one. */
  const shownRestOf = (leaf: Leaf): SvgDraftPose => {
    const box = placements.boxes.get(leaf.node);
    return box ? { ...restOf(leaf), ...box } : restOf(leaf);
  };
  /** `leaf`'s pose under `by`. */
  const poseOf = (leaf: Leaf, by: Affine): SvgDraftPose => poseMovedBy(shownRestOf(leaf), inFrame(leaf, by));
  /** Shows `leaf` under the change its elements show now, or takes its ply off where none shows. */
  const reshow = (leaf: Leaf): void => {
    const live = leaf.elements.some((x) => x.shown.size > 0);
    const by = live && scene.get(leaf.node) ? changeAt(leaf, nowOf) : null;
    if (!by) {
      scene.overrides.clear(leaf.node, leaf.ply);
      return;
    }
    if (leaf.unbaked) leaf.ply.path = transformPath(leaf.unbaked, multiply(leaf.frame, by));
    else leaf.ply.pose = poseOf(leaf, by);
    if (!scene.overrides.has(leaf.node, leaf.ply)) scene.overrides.set(leaf.node, leaf.ply);
  };
  /** Answers for `leaf` to the geometry targets of its node, where it is drawn by its pose. */
  const moverOf = (leaf: Leaf): Mover => ({
    shownAt(box) {
      const rest = { ...restOf(leaf), ...box };
      const live = leaf.elements.some((x) => x.shown.size > 0);
      const by = live ? changeAt(leaf, nowOf) : null;
      if (by) return poseMovedBy(rest, inFrame(leaf, by));
      return leaf.writtenBy === IDENTITY ? rest : poseMovedBy(rest, leaf.writtenBy);
    },
    commitBox(box, write) {
      leaf.rest = { ...restOf(leaf), ...box };
      write(leaf.writtenBy === IDENTITY ? leaf.rest : poseMovedBy(leaf.rest, leaf.writtenBy));
      leaf.written = scene.get(leaf.node)?.pose ?? leaf.written;
    },
    reshow: () => reshow(leaf),
  });
  /** Commits `leaf` under `by`: its pose, or an unbaked leaf's path and the box it fills. A leaf deleted since is passed by. */
  const commit = (leaf: Leaf, by: Affine | null): void => {
    const n = scene.get(leaf.node);
    if (!n) return;
    if (!leaf.unbaked) {
      scene.setPose(leaf.node, by ? poseMovedBy(restOf(leaf), inFrame(leaf, by)) : restOf(leaf));
      leaf.written = scene.get(leaf.node)!.pose;
      leaf.writtenBy = by ? inFrame(leaf, by) : IDENTITY;
      return;
    }
    if (!by) return;
    const path = transformPath(leaf.unbaked, by);
    const box = boundsOfPath(transformPath(path, leaf.frame));
    scene.update(leaf.node, { data: { ...n.data, path } });
    scene.setPose(leaf.node, { ...n.pose, x: box.x, y: box.y, width: box.width, height: box.height });
  };

  return { changeAt, reshow, moverOf, commit };
}

/**
 * A maker of transform targets: `target(element, name, record, reach)` is the target of one
 * `<animateTransform>` of `element`, named by its type (`translate`, `scale`, `rotate`, `skewX`, `skewY`) and, past
 * the first of that type, its place (`translate.2`), or a CSS
 * animation's whole transform (a `css:` type, `cssTransformTrack`),
 * moving the leaves `reach` names. Undefined where none of them is still in the scene. A leaf's box at rest is the
 * one its geometry targets give it, through `placements`.
 */
export function createTransformTargets(
  scene: SvgClipScene, placements: Placements = createPlacements(),
): (element: string, type: string, record: AnimatedTransform, reach: TransformReach) => Target<number[]> | undefined {
  const targets = new Map<string, Target<number[]>>();
  const elements = new Map<string, Element>();
  const leaves = new Map<string, Leaf>();

  const leafOf = (id: string, frameOf: TransformReach['frameOf']): Leaf | undefined => {
    const held = leaves.get(id);
    if (held) return held;
    const n = scene.get(id as NodeId);
    const frame = frameOf(id);
    const frameInverse = frame && invert(frame);
    if (!n || !frame || !frameInverse) return undefined;
    const leaf: Leaf = { node: id as NodeId, rest: n.pose, written: n.pose, writtenBy: IDENTITY, frame, frameInverse, ply: {}, elements: [] };
    leaves.set(id, leaf);
    return leaf;
  };

  const { changeAt, reshow, moverOf, commit } = leafMotion(scene, placements);
  return (element, name, record, reach) => {
    const key = `${element}\u0000${name}`;
    const held = targets.get(key);
    if (held) return held;
    const css = isCssTransformType(name);
    const type = css ? name : transformTypeOf(name);
    if (!css && !Object.hasOwn(NEUTRAL, type)) return undefined;
    const neutral = css ? cssTransformRest(type, record.own) : type === 'motion' ? [...MOTION_HELD] : neutralOf(type);
    let e = elements.get(element);
    if (!e) {
      e = { record, depth: reach.depth, committed: new Map(), shown: new Map(), leaves: [] };
      for (const id of reach.nodes) {
        const leaf = leafOf(id, reach.frameOf);
        if (!leaf) continue;
        const unbaked = record.unbaked ?? reach.unbakedOf?.(id);
        if (unbaked) leaf.unbaked = unbaked;
        if (leaf.unbaked) placements.movers.delete(id);
        else if (!placements.movers.has(id)) placements.movers.set(id, moverOf(leaf));
        leaf.elements.push(e);
        leaf.elements.sort((a, b) => a.depth - b.depth);
        e.leaves.push(leaf);
      }
      elements.set(element, e);
    }
    const el = e;
    if (el.leaves.length === 0) return undefined;
    const target: Target<number[]> = createTarget<number[]>({
      axes: letGoAxes(neutral),
      get: () => el.committed.get(name) ?? neutral,
      set(value) {
        if (value.length > 0) el.committed.set(name, value);
        else el.committed.delete(name);
        scene.untracked(() => {
          for (const leaf of el.leaves) commit(leaf, changeAt(leaf, committedOf));
        });
        for (const leaf of el.leaves) placements.replacers.get(leaf.node)?.();
      },
      show(value) {
        if (target.active) el.shown.set(name, value);
        else el.shown.delete(name);
        for (const leaf of el.leaves) {
          reshow(leaf);
          placements.replacers.get(leaf.node)?.();
        }
      },
      publish: () => scene.overrides.commit(),
    });
    targets.set(key, target);
    return target;
  };
}
