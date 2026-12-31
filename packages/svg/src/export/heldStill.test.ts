/** A paint placed in the document's space stays where the canvas samples it, under every transform an export writes. */
import { describe, expect, it } from 'vitest';
import {
  addOnPages, createPageRun, createScene, type AddNodeSpec, type DerivePathFn, type NodeShapeEntry, type RectPose,
} from '@weasel-js/core';
import { invert, mat3, multiply, poseFrameOf, rectPath } from '@weasel-js/geom';
import { solidFill, type Paint } from '@weasel-js/paint';
import { svgLeafFromKit, svgNodesFromKit, type SvgKitTree, type SvgKitTreeNode } from './fromKit';
import { regionSvgNodes } from './regionSvgNodes';
import { contentOf, pagedScene, reopened, saved } from '../testing/documentScene';
import { applyMatrix } from '../geometry/transform';
import { serializeSvg } from '../write/serialize';
import type { Matrix, SvgNode, SvgPathNode, SvgTextNode } from '../types';

const STOPS = [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];
const LINEAR = { kind: 'linear-gradient', units: 'world', from: { x: 0, y: 0 }, to: { x: 100, y: 0 }, stops: STOPS } as Paint;
const RADIAL = { kind: 'radial-gradient', units: 'world', center: { x: 40, y: 30 }, radius: 25, stops: STOPS } as Paint;
const BOX = { x: 10, y: 20, width: 100, height: 50 };

type Leaf = SvgPathNode | SvgTextNode;

/** Each leaf with the map its content is drawn through, its own frame included for a text. */
const drawn = (nodes: readonly SvgNode[], above: Matrix = [1, 0, 0, 1, 0, 0]): { leaf: Leaf; at: Matrix }[] => nodes.flatMap((n) => {
  if (n.kind === 'group') return drawn(n.children, n.transform ? multiply(above, n.transform) as Matrix : above);
  if (n.kind === 'image') return [];
  const own = n.kind === 'text' ? poseFrameOf(n) : null;
  return [{ leaf: n, at: own ? multiply(above, own) as Matrix : above }];
});

type Gradient = Extract<Paint, { kind: 'linear-gradient' | 'radial-gradient' }>;
/** How far along its stops `p` is at a point: along its axis, or out from its center. */
function along(p: Gradient, x: number, y: number): number {
  if (p.kind === 'radial-gradient') return Math.hypot(x - p.center.x, y - p.center.y) / p.radius;
  const [dx, dy] = [p.to.x - p.from.x, p.to.y - p.from.y];
  return ((x - p.from.x) * dx + (y - p.from.y) * dy) / (dx * dx + dy * dy);
}

/** Points of the document no line holds, enough to tell one gradient from another however each is stated: a circle's
 *  radius may point anywhere, and a skewed axis is stated square to its color lines. */
const PROBES = [[0, 0], [100, 0], [0, 100], [40, 30], [65, 30], [40, 55], [90, 80]] as const;

/** How far along its stops the document shows `leaf`'s gradient at each probe, through its held map and `at`. */
function shown({ leaf, at }: { leaf: Leaf; at: Matrix }): number[] {
  const fill = leaf.fill as { paint: Paint; held?: Matrix };
  const held = leaf.kind === 'text' ? leaf.held : fill.held;
  const back = invert(held ? multiply(at, held) as Matrix : at)! as Matrix;
  return PROBES.map(([x, y]) => { const q = applyMatrix(back, x, y); return along(fill.paint as Gradient, q.x, q.y); });
}
const expectStill = (nodes: readonly SvgNode[], paint: Paint, count: number): void => {
  const leaves = drawn(nodes).filter(({ leaf }) => (leaf.fill as { kind?: string; paint?: Paint } | undefined)?.paint?.kind?.endsWith('gradient'));
  expect(leaves).toHaveLength(count);
  const points = PROBES.map(([x, y]) => along(paint as Gradient, x, y));
  for (const l of leaves) shown(l).forEach((v, i) => expect(v).toBeCloseTo(points[i]!, 6));
};

const treeOf = (nodes: Record<string, SvgKitTreeNode>): SvgKitTree => ({
  roots: Object.keys(nodes).filter((k) => !nodes[k]!.parent), get: (id) => nodes[id],
  childrenOf: (id) => Object.keys(nodes).filter((k) => nodes[k]!.parent === id),
});
const child = (paint: Paint, parent: string, extra: Partial<SvgKitTreeNode> = {}): SvgKitTreeNode =>
  ({ kind: 'mark', pose: BOX, parent, data: { path: rectPath(0, 0, 1, 1), fill: { paint } }, ...extra });
const copying = (...copies: Matrix[]): SvgKitTreeNode => ({ kind: 'group', data: {}, pose: BOX, copiesFromPose: () => copies });

type Spec = AddNodeSpec<Record<string, unknown>, 'main', RectPose>;
const PAGES = [{ id: 'p1', width: 600, height: 600 }];
const ALL = { x: -500, y: -500, width: 2000, height: 2000 };
const square: DerivePathFn<RectPose> = () => rectPath(0, 0, 60, 60);
const spec = (id: string, extra: Partial<Spec> = {}): Spec =>
  ({ id: id as never, kind: 'mark', layer: 'main', parent: null, pose: BOX, data: { path: rectPath(0, 0, 1, 1), fill: solidFill('#ff0000') }, ...extra });
function sceneOf(...specs: Spec[]) {
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: { derivePath: { square } } as never });
  scene.batch('Load', () => { createPageRun(scene, PAGES); addOnPages(scene, specs); });
  return scene;
}

describe('a paint in the document’s space', () => {
  it.each([['linear', LINEAR], ['radial', RADIAL]] as const)('stays put in a copy, moved or stretched: %s', (_n, paint) => {
    const tree = treeOf({ g: copying([1, 0, 0, 1, 200, 0], [2, 0, 0.5, 1, 0, 80]), a: child(paint, 'g'), t: child(paint, 'g', { data: { text: 'Hi', fill: { paint } } }) });
    expectStill(svgNodesFromKit(tree), paint, 6);
  });

  it('stays put in a copy of a copy, on a turned mark as on a plain one', () => {
    const tree = treeOf({
      g: copying([0, 1, -1, 0, 200, 0]), h: { ...copying([1, 0, 0, 3, 0, 50]), parent: 'g' },
      a: child(RADIAL, 'h'), t: child(RADIAL, 'h', { pose: { ...BOX, rotation: 0.4 }, data: { text: 'Hi', fill: { paint: RADIAL } } }),
    });
    expectStill(svgNodesFromKit(tree), RADIAL, 8);
  });

  it('keeps a radial one a circle on text its pose stretches or skews, on a run as on the text', () => {
    for (const transform of [[2, 0, 0, 1], [1, 0.5, 0, 1]] as const) {
      const pose = { ...BOX, rotation: 0.3, transform };
      const node = svgLeafFromKit({ text: 'Hi', runs: [{ text: 'H', fill: { paint: RADIAL } }, { text: 'i' }], fill: { paint: RADIAL } }, pose)! as SvgTextNode;
      expectStill([node], RADIAL, 1);
      expect(node.runs![0]!.fill!.paint).toEqual(RADIAL);
      expect(serializeSvg([node]).match(/<radialGradient[^>]*gradientTransform=/g)).toHaveLength(1);
    }
  });

  it('stays put on a derived mark its pose turns', () => {
    const scene = sceneOf(spec('src'), spec('c', { pose: { ...BOX, rotation: Math.PI / 2 }, dependsOn: ['src' as never], derivePath: square, data: { fill: { paint: LINEAR } } }));
    expectStill(regionSvgNodes(scene, ALL), LINEAR, 1);
  });

  it('stays put in what a painter draws, under its pose and a group of its own', () => {
    const painter: NodeShapeEntry<unknown, RectPose> = {
      id: 'test:held', matches: (n) => n.id === 'm',
      paint: (_n, p) => [{ kind: 'group', transform: mat3.fromAffine([2, 0, 0, 1, 5, 6]), children: [{ kind: 'path', path: rectPath(p.x, p.y, 10, 10), fill: { paint: RADIAL as never } }] }],
    };
    const scene = sceneOf(spec('m', { pose: { ...BOX, rotation: 0.5 } }));
    expectStill(regionSvgNodes(scene, ALL, { painters: [painter] }), RADIAL, 1);
  });

  it('reopens on a stretched text as the gradient it was, beside one placed in its box', async () => {
    const pose = { ...BOX, transform: [2, 0, 0, 1] as const };
    const local = { ...LINEAR, units: 'bounds', from: { x: 0, y: 0 }, to: { x: 1, y: 0 } } as Paint;
    const scene = pagedScene(PAGES, [spec('t', { pose, data: { text: 'Hi', runs: [{ text: 'H', fill: { paint: local } }, { text: 'i' }], fill: { paint: RADIAL } } }) as never]);
    const [node] = contentOf(reopened(await saved(scene)));
    const data = node!.data as unknown as { fill: { paint: Paint }; runs: { fill?: { paint: Paint } }[] };
    expect(data.fill.paint).toMatchObject({ kind: 'radial-gradient', units: 'world', center: { x: 40, y: 30 }, radius: 25 });
    const run = data.runs[0]!.fill!.paint as Extract<Paint, { kind: 'linear-gradient' }>;
    expect(run.units).toBe('bounds');
    expect([run.from.x, run.to.x].map((v) => Math.round(v * 1e3) / 1e3)).toEqual([0, 1]);
  });
});
