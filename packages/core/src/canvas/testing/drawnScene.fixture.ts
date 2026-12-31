/**
 * Scenes for holding every reader of a scene to the painter: the boxes of `pbt.fixture.ts` with what decides
 * whether, where and how often a node is drawn added to them. Every mark is a filled box with no stroke, and
 * every copy is a move with a quarter turn, so a drawn box stays a box. Test-only.
 *
 * A node's fill names it (see {@link colorOf}), so what any reader wrote can be traced back to the node.
 */
import type { Affine, Rect } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { IDENTITY_POSE_COMPOSITION, RECT_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import { OUTPUT_GRID_KEY } from 'core/scene/poseWrites/outputGrid';
import { createScene } from 'core/scene/scene';
import type { NodeLod } from 'core/scene/nodeState/nodeLod';
import type { Node, Scene } from 'core/scene/types';
import type { View } from 'core/viewport/view';
import { defaultDrawOne } from '../nodeDraw/defaultDrawOne';
import type { NodePaintCtx } from '../shapeTrait/nodeShapeTypes';
import { overChildren } from '../sceneSlot/overChildren';
import { LAYERS, clipBox, nodeIdOf, resolveParents, type LayerId, type LayerSpec, type NodeSpec } from './boxScene.fixture';

/** One copy: a turn of `turn` quarters about the container's corner, then a move. */
export interface CopySpec { turn: 0 | 1 | 2 | 3; dx: number; dy: number }

export interface DrawnLayerSpec extends LayerSpec { annotation: boolean; parallax: { pan: number; anchor: { x: number; y: number } } | null }

/** A node of a drawn scene. `group` says it can hold children: as a group, or with `consumes` as a mark
 *  that draws itself in place of them. `pose` is local where the scene composes. */
export interface DrawnNodeSpec extends NodeSpec {
  consumes: boolean;
  copies: CopySpec[];
  /** Paint over its children, as a label is. */
  badge: boolean;
  /** A group that paints no box of its own. */
  bare: boolean;
  /** Draws nothing under `none` px, its box under `box`, and in full from there up. */
  lod: { none: number; box: number } | null;
  poseOverride: Rect | null;
  dataOverride: boolean;
  /** What an override shows its `hidden` as. */
  hiddenOverride: boolean | null;
}

/** Whether `n`'s own flag hides it on screen. */
export const hiddenNow = (n: Pick<DrawnNodeSpec, 'hidden' | 'hiddenOverride'>): boolean => n.hiddenOverride ?? n.hidden;

/** A generated scene, and the view it is asked through. */
export interface DrawnSpec {
  layers: DrawnLayerSpec[];
  nodes: DrawnNodeSpec[];
  /** Children are stored in their parent's frame. */
  composes: boolean;
  /** The scene draws on an output grid, {@link GRID_SHIFT} off the stored pose. */
  grid: boolean;
  view: View;
}

/** How far the output grid draws a node from its stored pose. */
export const GRID_SHIFT = 1 / 64;

/** Where a generated scene's choices come from: a whole number from `min` to `max`. The smaller one is the simpler scene. */
export type DrawInt = (min: number, max: number) => number;

const oneIn = (int: DrawInt, n: number): boolean => int(1, n) === n;
const listOf = <T>(int: DrawInt, min: number, max: number, of: () => T): T[] => Array.from({ length: int(min, max) }, of);

const boxFrom = (int: DrawInt): Rect => ({ x: int(0, 180), y: int(0, 180), width: int(1, 120), height: int(1, 120) });

const copyFrom = (int: DrawInt): CopySpec => ({ turn: int(0, 3) as CopySpec['turn'], dx: int(-150, 150) || 7, dy: int(-150, 150) });

function nodeFrom(int: DrawInt): DrawnNodeSpec {
  const group = oneIn(int, 2);
  const consumes = group && oneIn(int, 3);
  return {
    group, consumes,
    parent: oneIn(int, 3) ? null : int(0, 13),
    layer: LAYERS[int(0, LAYERS.length - 1)]!,
    pose: boxFrom(int),
    hidden: oneIn(int, 10),
    locked: oneIn(int, 10),
    unpickable: oneIn(int, 10),
    faded: oneIn(int, 10),
    clip: !oneIn(int, 4),
    copies: group && oneIn(int, 3) ? listOf(int, 1, 2, () => copyFrom(int)) : [],
    bare: group && !consumes && oneIn(int, 3),
    badge: group && oneIn(int, 4),
    lod: oneIn(int, 4) ? { none: int(0, 30), box: int(31, 120) } : null,
    poseOverride: oneIn(int, 6) ? boxFrom(int) : null,
    dataOverride: oneIn(int, 6),
    hiddenOverride: oneIn(int, 8) ? oneIn(int, 3) : null,
  };
}

/**
 * A scene with every feature that decides what is drawn, and the view it is asked through, its choices made by `int`.
 * A property test draws one with `fc.gen().map((g) => drawnSpecFrom((min, max) => g(fc.integer, { min, max })))`.
 */
export function drawnSpecFrom(int: DrawInt): DrawnSpec {
  return {
    layers: LAYERS.map((id) => ({
      id,
      visible: !oneIn(int, 6),
      locked: oneIn(int, 10),
      annotation: oneIn(int, 8),
      parallax: oneIn(int, 6) ? { pan: 0.5, anchor: { x: int(-50, 50), y: int(-50, 50) } } : null,
    })),
    nodes: resolveParents(listOf(int, 2, 14, () => nodeFrom(int))),
    composes: oneIn(int, 2),
    grid: oneIn(int, 4),
    view: ((k: number) => ({ x: int(-100, 100), y: int(-100, 100), scale: { x: k, y: k } }))([1, 0.5, 2][int(0, 2)]!),
  };
}

/** What a scene can do to a node's drawing, each of which {@link without} takes back out. */
export const FEATURES = [
  'hidden', 'hiddenLayers', 'strays', 'consumes', 'copies', 'clips', 'lod', 'faded', 'poseOverrides', 'dataOverrides', 'hiddenOverrides',
  'parallax', 'composes', 'grid', 'badges', 'boxes', 'bare', 'annotations',
] as const;
export type Feature = (typeof FEATURES)[number];

const nodeEdits: Partial<Record<Feature, (n: DrawnNodeSpec) => DrawnNodeSpec>> = {
  hidden: (n) => ({ ...n, hidden: false, hiddenOverride: null }),
  hiddenOverrides: (n) => ({ ...n, hiddenOverride: null }),
  consumes: (n) => ({ ...n, consumes: false }),
  copies: (n) => ({ ...n, copies: [] }),
  clips: (n) => ({ ...n, clip: false }),
  lod: (n) => ({ ...n, lod: null }),
  faded: (n) => ({ ...n, faded: false }),
  poseOverrides: (n) => ({ ...n, poseOverride: null }),
  dataOverrides: (n) => ({ ...n, dataOverride: false }),
  badges: (n) => ({ ...n, badge: false }),
  boxes: (n) => ({ ...n, bare: n.group && !n.consumes }),
  bare: (n) => ({ ...n, bare: false }),
};

/** `spec` with `features` taken out: `'strays'` puts each child of a node whose layer is not exported on that
 *  layer too; `'annotations'` hides an annotation layer, as an export does. */
export function without(spec: DrawnSpec, ...features: readonly Feature[]): DrawnSpec {
  return features.reduce((s, f): DrawnSpec => {
    const edit = nodeEdits[f];
    if (edit) return { ...s, nodes: s.nodes.map(edit) };
    switch (f) {
      case 'hiddenLayers': return { ...s, layers: s.layers.map((l) => ({ ...l, visible: true })) };
      case 'annotations': return { ...s, layers: s.layers.map((l) => ({ ...l, visible: l.visible && !l.annotation })) };
      case 'parallax': return { ...s, layers: s.layers.map((l) => ({ ...l, parallax: null })) };
      case 'composes': return { ...s, composes: false };
      case 'grid': return { ...s, grid: false };
      case 'strays': {
        const nodes: DrawnNodeSpec[] = [];
        for (const n of s.nodes) {
          const p = n.parent === null ? undefined : nodes[n.parent]!;
          const l = p && s.layers.find((x) => x.id === p.layer)!;
          nodes.push(p && l && (!l.visible || l.annotation) ? { ...n, layer: p.layer } : n);
        }
        return { ...s, nodes };
      }
      default: return s;
    }
  }, spec);
}

/** What a fill says it is: a node's own paint, its paint over its children, or the box of a group that
 *  paints none, which {@link drawMarked} draws so a test can see where the group is. */
export const PARTS = ['self', 'over', 'frame'] as const;
export type Part = (typeof PARTS)[number];

const hex = (n: number) => n.toString(16).padStart(2, '0');

/** The fill of node `i`'s `part`; `shown` for the data an override shows it with. */
export const colorOf = (i: number, part: Part = 'self', shown = false): string => `#${shown ? '01' : '00'}${hex(PARTS.indexOf(part))}${hex(i + 1)}`;

/** The node, part and data a {@link colorOf} names, or null for a color that names none. */
export function nodeOfColor(color: unknown): { i: number; part: Part; shown: boolean } | null {
  const m = typeof color === 'string' ? /^#(0[01])(0[012])([0-9a-f]{2})$/i.exec(color) : null;
  return m ? { shown: m[1] === '01', part: PARTS[Number(m[2])]!, i: parseInt(m[3]!, 16) - 1 } : null;
}

export interface DrawnData {
  shape?: 'rect';
  fill: { paint: { kind: 'solid'; color: string } };
  background?: { paint: { kind: 'solid'; color: string } };
  i: number;
  badge: boolean;
  bare: boolean;
  copies: CopySpec[];
}
/** The scene {@link buildDrawnScene} makes. */
export type DrawnScene = Scene<DrawnData, LayerId, Rect>;
export type DrawnNode = Node<DrawnData, LayerId, Rect>;

const solid = (color: string) => ({ paint: { kind: 'solid' as const, color } });

export const dataOf = (n: DrawnNodeSpec, i: number, shown = false): DrawnData => {
  const fill = solid(colorOf(i, 'self', shown));
  return {
    ...(n.group && !n.consumes ? {} : { shape: 'rect' as const }),
    fill, ...(n.group && !n.consumes && !n.bare ? { background: fill } : {}),
    i, badge: n.badge, bare: n.bare, copies: n.copies,
  };
};

const QUARTERS = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]] as const;

/** The transform of copy `c` of a container at `pose`. */
export function copyAt(c: CopySpec, pose: Rect): Affine {
  const [a, b, cc, d] = QUARTERS[c.turn];
  return [a, b, cc, d, pose.x + c.dx - (a * pose.x + cc * pose.y), pose.y + c.dy - (b * pose.x + d * pose.y)];
}

const clipFromPose = (p: Rect) => ({ kind: 'rect' as const, ...clipBox(p) });
const copiesFromPose = (pose: Rect, node: { data: DrawnData }) => node.data.copies.map((c) => copyAt(c, pose));

/** The functions a drawn scene's nodes carry, by key: what a copy of it in a worker resolves them against. */
export const drawnSceneOptions = {
  registry: { clipFromPose: { box: clipFromPose }, copiesFromPose: { copies: copiesFromPose } },
  quantize: { drawn: ({ pose }: { pose: Rect }) => ({ ...pose, x: pose.x + GRID_SHIFT, y: pose.y + GRID_SHIFT }) },
};

const lodOf = (l: NonNullable<DrawnNodeSpec['lod']>): NodeLod => [{ as: 'none', fromPx: 0 }, { as: 'box', fromPx: l.none }, { as: 'full', fromPx: l.box }];

/** The scene `spec` describes. */
export function buildDrawnScene(spec: DrawnSpec): DrawnScene {
  const scene = createScene<DrawnData, LayerId, Rect>({
    systemLayers: spec.layers.map((l) => ({ id: l.id, annotation: l.annotation, ...(l.parallax ? { parallax: l.parallax } : {}) })),
    composition: (spec.composes ? RECT_POSE_COMPOSITION : IDENTITY_POSE_COMPOSITION) as never,
    ...(drawnSceneOptions as object),
    initial: spec.nodes.map((n, i) => ({
      id: nodeIdOf(i),
      kind: n.group && !n.consumes ? 'group' : 'mark',
      layer: n.layer,
      pose: n.pose,
      data: dataOf(n, i),
      ...(n.parent !== null ? { parent: nodeIdOf(n.parent) } : {}),
      ...(n.unpickable ? { pickable: false } : {}),
      ...(n.group && n.clip ? { clipFromPose } : {}),
      ...(n.copies.length > 0 ? { copiesFromPose } : {}),
      ...(n.consumes ? { consumesChildren: true } : {}),
      ...(n.lod ? { lod: lodOf(n.lod) } : {}),
    })) as never,
  });
  if (spec.grid) scene.doc.set(OUTPUT_GRID_KEY, { pitch: 1 / 16, origin: { x: 0, y: 0 } });
  // Flags after every add: a lock refuses the edits that follow it.
  spec.nodes.forEach((n, i) => {
    if (n.hidden) scene.setHidden(nodeIdOf(i), true);
    if (n.faded || n.poseOverride || n.dataOverride || n.hiddenOverride !== null) {
      scene.overrides.set(nodeIdOf(i), {
        ...(n.faded ? { alpha: 0 } : {}),
        ...(n.hiddenOverride !== null ? { hidden: n.hiddenOverride } : {}),
        ...(n.poseOverride ? { pose: n.poseOverride } : {}),
        ...(n.dataOverride ? { data: () => dataOf(n, i, true) } : {}),
      } as never);
    }
  });
  spec.nodes.forEach((n, i) => { if (n.locked) scene.setLocked(nodeIdOf(i), true); });
  for (const l of spec.layers) {
    if (!l.visible) scene.setLayerVisible(l.id, false);
    if (l.locked) scene.setLayerLocked(l.id, true);
  }
  scene.overrides.commit();
  return scene;
}

const filled = (pose: Rect, color: string): DrawCommand =>
  ({ kind: 'path', path: { kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height }, fill: solid(color) }) as DrawCommand;

/** The kit's painter, with a `badge`'s paint over the children and a bare group's box made visible. */
export function drawMarked(node: DrawnNode, pose: Rect, view: View, ctx?: NodePaintCtx): DrawCommand[] {
  const own = defaultDrawOne(node, pose, view, ctx);
  if (ctx?.rung !== undefined && ctx.rung !== 'full') return own;
  const { i, badge, bare, fill } = node.data;
  const shown = nodeOfColor(fill.paint.color)!.shown;
  return [
    ...own,
    ...(bare ? [filled(pose, colorOf(i, 'frame', shown))] : []),
    ...(badge ? [overChildren([filled(pose, colorOf(i, 'over', shown))])] : []),
  ];
}
