import { describe, expect, it } from 'vitest';
import { RIGID_POSE_COMPOSITION, clipOutline, findShapeSilhouette, worldPoses, type IngestCtx } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import { asPolygonPath, worldCoords, boundsOfPath, pathFromD, type Path, type PoseLinear } from '@weasel-js/geom';
import { contentOf, docScene, reopened, saved, type DocScene } from '../testing/documentScene';
import { parseSvg } from '../read/parse';
import { svgNodesFromKit, type SvgKitTree } from '../export/fromKit';
import { svgNodesToKitDrafts } from './unpack';
import { unpackSvgFiles } from './unpackFiles';
import type { SvgGroupNode } from '../types';

const CLIPPED = `<svg xmlns="http://www.w3.org/2000/svg">
  <clipPath id="c"><rect x="10" y="10" width="20" height="40"/></clipPath>
  <g clip-path="url(#c)"><rect width="100" height="100" fill="#ff0000"/></g>
</svg>`;

type Inserted = {
  id: string; kind: string; clip?: string; pose: { x: number; y: number; width: number; height: number };
  data: Record<string, unknown>;
};

async function unpacked(svg: string): Promise<Inserted[]> {
  let minted = 0;
  const nodes: Inserted[] = [];
  const c = {
    point: { x: 400, y: 300 },
    viewportWorldRect: () => ({ x: 0, y: 0, width: 800, height: 600 }),
    applyOps: (ops: Op[]) => nodes.push(...ops.map((op) => (op.args as { node: Inserted }).node)),
    scene: { layers: [{ id: 'main' }], mintId: () => `svg-${minted++}`, composition: RIGID_POSE_COMPOSITION, registry: {} },
  } as unknown as IngestCtx;
  await unpackSvgFiles([new File([svg], 'a.svg', { type: 'image/svg+xml' })], c);
  return nodes;
}

describe('a clipped <g>', () => {
  it('drafts a group declaring the clip and carrying it, boxed by it', () => {
    let n = 0;
    const [group, leaf] = svgNodesToKitDrafts(parseSvg(CLIPPED), () => `n${n++}`);
    if (group.kind !== 'group') throw new Error('expected a group');
    expect(group.clip).toBe('outline');
    expect(group.data).toEqual({ path: { kind: 'rect', x: 10, y: 10, width: 20, height: 40 }, fill: null });
    expect(group.pose).toEqual({ x: 10, y: 10, width: 20, height: 40 });
    expect(leaf.pose).toMatchObject({ x: 0, y: 0, width: 100, height: 100 });
  });

  it('leaves an unclipped group boxed by its children, with no clip', () => {
    let n = 0;
    const [group] = svgNodesToKitDrafts(
      parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><g><rect width="100" height="100"/></g></svg>'),
      () => `n${n++}`,
    );
    expect(group).toEqual({
      kind: 'group', id: 'n0', parentId: null, pose: { x: 0, y: 0, width: 100, height: 100 }, data: {},
    });
  });

  it('unpacks to a group that declares its clip, paints nothing, and whose silhouette is the clip', async () => {
    const [group] = await unpacked(CLIPPED);
    expect(group.kind).toBe('group');
    expect(group.clip).toBe('outline');
    expect(group.data.fill).toBeNull();
    expect(group.data.stroke).toBeUndefined();
    // Centered on the drop point: the clip's 20 x 40 box, not the child's 100 x 100.
    expect(group.pose).toEqual({ x: 390, y: 280, width: 20, height: 40 });
    const silhouette = findShapeSilhouette(group as never, group.pose) as Path;
    expect(boundsOfPath(silhouette)).toMatchObject(group.pose);
  });

  it('writes a group declaring a clip back as a clipped group, and one only holding a path as unclipped', () => {
    const clip: Path = { kind: 'rect', x: 0, y: 0, width: 2, height: 4 };
    const nodes: Record<string, { kind: string; clip?: 'outline'; data: unknown; pose: { x: number; y: number; width: number; height: number } }> = {
      g: { kind: 'group', clip: 'outline', data: { path: clip, fill: null }, pose: { x: 10, y: 10, width: 20, height: 40 } },
      outlineOnly: { kind: 'group', data: { path: clip, fill: null }, pose: { x: 10, y: 10, width: 20, height: 40 } },
      a: { kind: 'path', data: { path: { kind: 'rect', x: 0, y: 0, width: 100, height: 100 } }, pose: { x: 0, y: 0, width: 100, height: 100 } },
      plain: { kind: 'group', data: {}, pose: { x: 0, y: 0, width: 1, height: 1 } },
    };
    const tree: SvgKitTree = {
      roots: ['g', 'outlineOnly', 'plain'],
      childrenOf: (id) => (id === 'g' || id === 'outlineOnly' ? ['a'] : []),
      get: (id) => nodes[id],
    };
    const [g, outlineOnly, plain] = svgNodesFromKit(tree) as SvgGroupNode[];
    expect(g.clip && boundsOfPath(g.clip)).toMatchObject({ x: 10, y: 10, width: 20, height: 40 });
    expect(outlineOnly.clip).toBeUndefined();
    expect(plain.clip).toBeUndefined();
  });

  it('writes a node with a clipFromPose, as a page has, clipped to what it returns for its pose', () => {
    const tree: SvgKitTree = {
      roots: ['page'],
      childrenOf: (id) => (id === 'page' ? ['a'] : []),
      get: (id) => (id === 'page'
        ? { kind: 'group', data: undefined, pose: { x: 5, y: 6, width: 7, height: 8 }, clipFromPose: (p) => ({ kind: 'rect', ...p }) }
        : { kind: 'path', data: { path: { kind: 'rect', x: 0, y: 0, width: 100, height: 100 } }, pose: { x: 0, y: 0, width: 100, height: 100 } }),
    };
    const [page] = svgNodesFromKit(tree) as SvgGroupNode[];
    expect(page.clip).toEqual({ kind: 'rect', x: 5, y: 6, width: 7, height: 8 });
  });

  it('bounds the group around it by its clip where it is kept with nothing in it', () => {
    let n = 0;
    const [outer] = svgNodesToKitDrafts([{ kind: 'group', children: [{ kind: 'group', clip: { kind: 'rect', x: 5, y: 6, width: 7, height: 8 }, children: [] }] }],
      () => `n${n++}`, { keepEmpty: (g) => g.clip !== undefined });
    expect(outer!.pose).toEqual({ x: 5, y: 6, width: 7, height: 8 });
  });
});

describe('a clipping group with a frame, through a file', () => {
  const triangle = pathFromD('M0 0H40L0 20Z');
  const square = pathFromD('M0 0H100V100H0Z');
  /** The outline group `id` clips to, in the world. */
  const outlineOf = (scene: DocScene, node: NonNullable<ReturnType<DocScene['get']>>): number[] =>
    [...worldCoords(asPolygonPath(clipOutline(node as never, worldPoses(scene)(node.id))!))];
  const clippedIn = (scene: DocScene) => contentOf(scene).find((n) => n!.clip === 'outline')!;

  function sceneOf(frame: { rotation?: number; transform?: PoseLinear }): DocScene {
    const scene = docScene();
    const add = (id: string, parent: string | null, spec: object): void => void scene.add({ id, parent, layer: 'main', ...spec } as never);
    add('outer', null, { kind: 'group', pose: { x: 10, y: 20, width: 200, height: 100, rotation: 0.3 }, data: {} });
    add('clip', 'outer', { kind: 'group', clip: 'outline', pose: { x: 30, y: 10, width: 40, height: 20, ...frame }, data: { path: triangle, fill: null } });
    add('kid', 'clip', { kind: 'mark', pose: { x: 0, y: 0, width: 100, height: 100 }, data: { path: square, fill: { paint: { color: '#ff0000' } } } });
    return scene;
  }

  it.each([
    ['turned', { rotation: 0.7 }],
    ['skewed', { transform: [1, 0, 0.5, 1] as PoseLinear }],
    ['mirrored', { transform: [-1, 0, 0, 1] as PoseLinear }],
    ['turned and stretched', { rotation: -0.4, transform: [2, 0, 0.3, 0.5] as PoseLinear }],
  ])('clips to the same outline when %s inside a turned group', async (_name, frame) => {
    const before = sceneOf(frame);
    const after = reopened(await saved(before));
    const was = outlineOf(before, before.get('clip' as NodeId)!);
    const is = outlineOf(after, clippedIn(after));
    expect(is).toHaveLength(was.length);
    is.forEach((v, i) => expect(v).toBeCloseTo(was[i]!, 3));
    const [a, b] = [worldPoses(before)('clip' as NodeId), worldPoses(after)(clippedIn(after).id)];
    expect(b.width).toBeCloseTo(a.width, 3);
    expect(b.height).toBeCloseTo(a.height, 3);
  });

  it('takes its box from a clip another program has changed, and keeps its turn', async () => {
    const clip = 'M5 5H25V10Z';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene"><clipPath id="c"><path d="${clip}"/></clipPath>`
      + `<g clip-path="url(#c)" wzs:box="0 0 50 30" wzs:box-turn="0.5"><rect width="50" height="30"/></g></svg>`;
    const scene = reopened(svg, docScene());
    const node = clippedIn(scene);
    expect((node.pose as { rotation?: number }).rotation).toBeCloseTo(0.5);
    outlineOf(scene, node).forEach((v, i) => expect(v).toBeCloseTo(worldCoords(asPolygonPath(pathFromD(clip)))[i]!, 3));
  });
});
