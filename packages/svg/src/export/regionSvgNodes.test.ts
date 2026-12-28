/** What `regionSvgNodes` writes for a region: derived marks, painters, clips, and copies, as the canvas draws them. */
import { describe, expect, it } from 'vitest';
import {
  addOnPages, createPageRun, createScene, INHERIT, rectPath,
  type AddNodeSpec, type DerivePathFn, type NodeShapeEntry, type Path, type RectPose,
} from '@weasel-js/core';
import { boundsOfPath, translate } from '@weasel-js/geom';
import { solidFill, solidStroke } from '@weasel-js/paint';
import { svgNodesFromKit } from './fromKit';
import { regionSvgNodes } from './regionSvgNodes';
import { id } from '../testing/documentScene';
import type { SvgGroupNode, SvgNode, SvgPathNode } from '../types';

type Spec = AddNodeSpec<Record<string, unknown>, 'main', RectPose>;
const PAGES = [{ id: 'p1', width: 600, height: 600 }];
const ALL = { x: -1000, y: -1000, width: 3000, height: 3000 };

/** A horizontal line from (0, 50) to (100, 50), whatever it depends on. */
const line: DerivePathFn<RectPose> = () => ({
  kind: 'polygon', commands: new Uint8Array([0, 1]), coords: new Float32Array([0, 50, 100, 50]),
}) as Path;

function sceneOf(specs: readonly Spec[], registry: Record<string, unknown> = {}) {
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], registry: { derivePath: { line }, ...registry } as never,
  });
  scene.batch('Load', () => {
    createPageRun(scene, PAGES);
    addOnPages(scene, specs);
  });
  return scene;
}

const box = (nodeId: string, x: number, y: number, extra: Partial<Spec> = {}, w = 10, h = 10): Spec => ({
  id: id(nodeId), kind: 'mark', layer: 'main', parent: null,
  pose: { x, y, width: w, height: h }, data: { path: rectPath(0, 0, w, h), fill: solidFill('#ff0000') }, ...extra,
});

const connector = (extra: Partial<Spec> = {}): Spec => ({
  ...box('c', 0, 0, { data: { stroke: solidStroke('#0000ff', 2) } }),
  dependsOn: [id('src')], derivePath: line, ...extra,
});

const pathsIn = (nodes: readonly SvgNode[]): SvgPathNode[] =>
  nodes.flatMap((n) => (n.kind === 'path' ? [n] : n.kind === 'group' ? pathsIn(n.children) : []));

/** Each path with the transforms of the groups above it, outermost first. */
function framedPaths(nodes: readonly SvgNode[], above: readonly number[][] = []): { path: SvgPathNode; frames: number[][] }[] {
  return nodes.flatMap((n) => {
    if (n.kind === 'path') return [{ path: n, frames: [...above] }];
    if (n.kind !== 'group') return [];
    return framedPaths(n.children, n.transform ? [...above, [...n.transform]] : above);
  });
}

/** The clips `nodes` put on what is under them, outermost first. */
const clipsIn = (nodes: readonly SvgNode[]): Path[] =>
  nodes.flatMap((n) => (n.kind === 'group' ? [...(n.clip ? [n.clip] : []), ...clipsIn(n.children)] : []));
const PAGE_BOX = { kind: 'rect', x: 0, y: 0, width: 600, height: 600 };

describe('regionSvgNodes on a derived mark', () => {
  it('strokes a part with the stroke it inherits from its group', () => {
    const scene = sceneOf([
      { id: id('g'), kind: 'group', layer: 'main', parent: null, pose: { x: 0, y: 0, width: 100, height: 100 }, data: { stroke: solidStroke('#ff0000', 3) } },
      box('src', 0, 0, { parent: id('g') }),
      connector({ parent: id('g'), data: { stroke: INHERIT } }),
    ]);
    const derived = pathsIn(regionSvgNodes(scene, ALL)).find((p) => p.path.kind === 'polygon' && p.stroke)!;
    expect(derived.stroke?.paint).toMatchObject({ kind: 'solid', color: '#ff0000' });
  });

  it('turns the derived path by the mark’s own rotation, as the canvas does', () => {
    const scene = sceneOf([box('src', 0, 0), connector({ pose: { x: 0, y: 0, width: 100, height: 100, rotation: Math.PI / 2 } })]);
    const { path, frames } = framedPaths(regionSvgNodes(scene, ALL)).find((p) => p.path.stroke)!;
    expect(frames).toHaveLength(1);
    const [a, b, c, d, e, f] = frames[0]!;
    // The line's ends, (0, 50) and (100, 50), turned a quarter about the pose's center (50, 50).
    const ends = [[0, 50], [100, 50]].map(([x, y]) => [a! * x! + c! * y! + e!, b! * x! + d! * y! + f!]);
    expect(ends[0]![0]).toBeCloseTo(50);
    expect(ends[0]![1]).toBeCloseTo(0);
    expect(ends[1]![0]).toBeCloseTo(50);
    expect(ends[1]![1]).toBeCloseTo(100);
    expect(boundsOfPath(path.path)).toMatchObject({ x: 0, y: 50, width: 100 });
  });

  it('draws a derived mark with a painter it is given that claims it, handing it the derived path', () => {
    const seen: (Path | null | undefined)[] = [];
    const painter: NodeShapeEntry<unknown, RectPose> = {
      id: 'test:route',
      matches: (n) => n.id === 'c',
      paint: (_n, _pose, ctx) => {
        seen.push(ctx?.derivedPath);
        return [{ kind: 'path', path: rectPath(0, 0, 4, 4), fill: solidFill('#00ff00') }];
      },
    };
    const scene = sceneOf([box('src', 0, 0), connector()]);
    const fills = pathsIn(regionSvgNodes(scene, ALL, { painters: [painter] })).map((p) => p.fill);
    expect(fills).toContainEqual({ kind: 'solid', color: '#00ff00' });
    expect(seen[0]).toMatchObject({ kind: 'polygon' });
  });

  it('says it leaves out the vertex colors of a derived mark', () => {
    const said: string[] = [];
    const scene = sceneOf([box('src', 0, 0), connector({ data: { stroke: solidStroke('#0000ff', 2), vertexColors: [1, 0, 0, 1, 0, 0, 1, 1] } })]);
    regionSvgNodes(scene, ALL, { onWarn: (m) => said.push(m) });
    expect(said.some((m) => m.includes('vertex colors'))).toBe(true);
  });
});

describe('regionSvgNodes on a container', () => {
  it('clips a group’s children to the clip its pose gives', () => {
    const clip = rectPath(0, 0, 10, 10);
    const scene = sceneOf([
      { id: id('g'), kind: 'group', layer: 'main', parent: null, pose: { x: 0, y: 0, width: 30, height: 30 }, data: {}, clipFromPose: () => clip } as Spec,
      box('a', 0, 0, { parent: id('g') }, 30, 30),
    ]);
    const clipped = (nodes: readonly SvgNode[]): SvgGroupNode[] =>
      nodes.flatMap((n) => (n.kind === 'group' ? [...(n.clip ? [n] : []), ...clipped(n.children)] : []));
    expect(clipped(regionSvgNodes(scene, { x: 0, y: 0, width: 30, height: 30 }))[1]?.clip).toEqual(clip);
  });

  const OUTLINE = { clip: 'outline' as const };

  it('clips to the path a mark derives', () => {
    const square: DerivePathFn<RectPose> = () => rectPath(5, 5, 20, 20);
    const scene = sceneOf([
      box('src', 0, 0), { ...connector({ ...OUTLINE, derivePath: square, data: { fill: solidFill('#0000ff') } }) },
      box('a', 0, 0, { parent: id('c') }, 60, 60),
    ], { derivePath: { square } });
    expect(clipsIn(regionSvgNodes(scene, ALL)).map(boundsOfPath)).toEqual([PAGE_BOX, { kind: 'rect', x: 5, y: 5, width: 20, height: 20 }]);
    expect(clipsIn(svgNodesFromKit(scene)).map(boundsOfPath)).toEqual([PAGE_BOX, { kind: 'rect', x: 5, y: 5, width: 20, height: 20 }]);
  });

  it('clips to the silhouette of a painter that claims the node by its id', () => {
    const notch: NodeShapeEntry<unknown, RectPose> = {
      id: 'test:notch', matches: (n) => n.id === 'm', silhouette: (_n, pose) => rectPath(pose.x, pose.y, 10, 10),
      paint: (_n, pose) => [{ kind: 'path', path: rectPath(pose.x, pose.y, 10, 10), fill: solidFill('#00ff00') }],
    };
    const scene = sceneOf([box('m', 0, 0, OUTLINE, 30, 30), box('a', 0, 0, { parent: id('m') }, 30, 30)]);
    expect(clipsIn(regionSvgNodes(scene, ALL, { painters: [notch] })).map(boundsOfPath)).toEqual([PAGE_BOX, { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }]);
  });

  it('hands a copy callback the scene node, as the canvas does', () => {
    const seen: unknown[] = [];
    const scene = sceneOf([
      { id: id('g'), kind: 'group', layer: 'main', parent: null, pose: { x: 0, y: 0, width: 10, height: 10 }, data: {},
        copiesFromPose: (_p: RectPose, n: { id: string; layer: string }) => { seen.push(n); return [translate(n.id === 'g' ? 100 : 0, 0)]; } } as unknown as Spec,
      box('a', 0, 0, { parent: id('g') }),
    ]);
    regionSvgNodes(scene, ALL);
    expect(seen[0]).toMatchObject({ id: 'g', layer: 'main' });
  });
});

describe('regionSvgNodes on a page', () => {
  it('cuts what is on the page to it, under one clip', () => {
    const nodes = regionSvgNodes(sceneOf([box('a', 550, 0, {}, 100, 10), box('b', 0, 0)]), { x: 500, y: 0, width: 200, height: 50 });
    expect(nodes).toMatchObject([{ kind: 'group' }]);
    expect(clipsIn(nodes).map(boundsOfPath)).toEqual([PAGE_BOX]);
  });

  it('shows nothing of a hidden page', () => {
    const scene = sceneOf([box('a', 0, 0)]);
    scene.setHidden(scene.get(id('a'))!.parent!, true);
    const shown = (nodes: readonly SvgNode[]): SvgNode[] => nodes.filter((n) => !n.hidden).flatMap((n) => (n.kind === 'group' ? shown(n.children) : [n]));
    expect(shown(regionSvgNodes(scene, ALL))).toEqual([]);
  });
});

describe('regionSvgNodes culling', () => {
  const PURPLE = '#800080';
  it('keeps a node a painter it is given draws into the region, by that painter’s bounds', () => {
    const reach: NodeShapeEntry<unknown, RectPose> = {
      id: 'test:reach',
      matches: (n) => n.id === 'a',
      paint: () => [{ kind: 'path', path: rectPath(0, 0, 300, 10), fill: solidFill(PURPLE) }],
      drawnBounds: (_n, pose) => ({ x: pose.x, y: pose.y, width: 300, height: 10 }),
    };
    const scene = sceneOf([box('a', 0, 0)]);
    const fills = pathsIn(regionSvgNodes(scene, { x: 200, y: 0, width: 50, height: 50 }, { painters: [reach] })).map((p) => p.fill);
    expect(fills).toContainEqual({ kind: 'solid', color: PURPLE });
  });

  it('keeps a node outside the region whose copy lands inside it', () => {
    const scene = sceneOf([
      { id: id('g'), kind: 'group', layer: 'main', parent: null, pose: { x: 0, y: 0, width: 10, height: 10 }, data: {},
        copiesFromPose: () => [translate(100, 0)] } as unknown as Spec,
      box('a', 0, 0, { parent: id('g') }),
    ]);
    const nodes = regionSvgNodes(scene, { x: 95, y: 0, width: 20, height: 20 });
    expect(pathsIn(nodes).map((p) => p.fill)).toContainEqual({ kind: 'solid', color: '#ff0000' });
  });
});

