/** Where a scene export draws a derived path under a container that moves, turns, or scales it: where the canvas does. */
import { describe, expect, it } from 'vitest';
import {
  createScene, IDENTITY_POSE_COMPOSITION, type AddNodeSpec, type DerivePathFn, type NodeShapeEntry,
  type PoseComposition, type RectPose,
} from '@weasel-js/core';
import { boundsOfPath, multiply, transformPoint, type Affine, rectPath, type Path } from '@weasel-js/geom';
import { solidFill, solidStroke } from '@weasel-js/paint';
import { documentSvgNodes } from './documentSvgNodes';
import { regionSvgNodes } from './regionSvgNodes';
import { id } from '../testing/documentScene';
import type { SvgNode, SvgPathNode } from '../types';

type Spec = AddNodeSpec<Record<string, unknown>, 'main', RectPose>;
const ALL = { x: -1000, y: -1000, width: 3000, height: 3000 };

/** A line between the centers of the two nodes it depends on. */
const join: DerivePathFn<RectPose> = (_node, deps) => ({
  kind: 'polygon', commands: new Uint8Array([0, 1]),
  coords: new Float32Array(deps.flatMap((d) => [d!.pose.x + d!.pose.width / 2, d!.pose.y + d!.pose.height / 2])),
}) as Path;

const mark = (nodeId: string, x: number, y: number): Spec => ({
  id: id(nodeId), kind: 'mark', layer: 'main', parent: id('g'), pose: { x, y, width: 10, height: 20 },
  data: { path: rectPath(0, 0, 10, 20), fill: solidFill('#ff0000') },
});

function joined(group: Partial<RectPose>, composition?: PoseComposition<RectPose>) {
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], registry: { derivePath: { join } }, ...(composition ? { composition } : {}),
  });
  scene.batch('Load', () => {
    scene.add({ id: id('g'), kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 60, ...group }, data: {} });
    scene.add(mark('a', 0, 0));
    scene.add(mark('b', 80, 30));
    scene.add({
      id: id('c'), kind: 'mark', layer: 'main', parent: id('g'), pose: { x: 0, y: 0, width: 1, height: 1 },
      data: { stroke: solidStroke('#0000ff', 2) }, dependsOn: [id('a'), id('b')], derivePath: join,
    } as Spec);
  });
  return scene;
}

/** Each path with the transform of the groups above it. */
const placed = (nodes: readonly SvgNode[], above: Affine = [1, 0, 0, 1, 0, 0]): { path: SvgPathNode; m: Affine }[] =>
  nodes.flatMap((n) => (n.kind === 'path' ? [{ path: n, m: above }]
    : n.kind === 'group' ? placed(n.children, n.transform ? multiply(above, n.transform) : above) : []));

/** The two ends of the line `nodes` draw, and the centers of the marks it joins, whole. */
function endsAndCenters(nodes: readonly SvgNode[]) {
  const all = placed(nodes);
  const line = all.find((p) => p.path.stroke)!;
  const { coords } = line.path.path as Extract<Path, { kind: 'polygon' }>;
  const near = (p: readonly number[]) => p.map((v) => Math.round(v * 100) / 100 + 0);
  return {
    ends: [near(transformPoint(line.m, coords[0]!, coords[1]!)), near(transformPoint(line.m, coords[2]!, coords[3]!))],
    centers: all.filter((p) => !p.path.stroke).map(({ path, m }) => {
      const b = boundsOfPath(path.path);
      return near(transformPoint(m, b.x + b.width / 2, b.y + b.height / 2));
    }),
  };
}

const CASES: [string, Partial<RectPose>, PoseComposition<RectPose>?][] = [
  ['moved', { x: 200, y: 100 }],
  ['turned', { x: 200, y: 100, rotation: Math.PI / 3 }],
  ['scaled', { x: 200, y: 100, transform: [2, 0, 0, 0.5] }],
  ['moved, where poses do not compose', { x: 200, y: 100 }, IDENTITY_POSE_COMPOSITION as PoseComposition<RectPose>],
];

describe.each(CASES)('a connector in a group that is %s', (_name, group, composition) => {
  it('meets the marks it joins, in a document and in a region', () => {
    const scene = joined(group, composition);
    for (const nodes of [documentSvgNodes(scene), regionSvgNodes(scene, ALL)]) {
      const { ends, centers } = endsAndCenters(nodes);
      expect(ends).toEqual(centers);
    }
  });

  it('is handed to a painter where it meets them', () => {
    const painter: NodeShapeEntry<unknown, RectPose> = {
      id: 'test:line', matches: (n) => n.id === 'c',
      paint: (_n, _p, ctx) => [{ kind: 'path', path: ctx!.derivedPath!, stroke: solidStroke('#00ff00', 1) }],
    };
    const { ends, centers } = endsAndCenters(regionSvgNodes(joined(group, composition), ALL, { painters: [painter] }));
    expect(ends).toEqual(centers);
  });
});
