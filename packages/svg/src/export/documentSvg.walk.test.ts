/** What `exportDocumentSvg` walks, and where it writes each node: layers, a selection's roots, and poses. */
import { describe, expect, it } from 'vitest';
import {
  addOnPages, createPageRun, createScene, IDENTITY_POSE_COMPOSITION, type AddNodeSpec, type DerivePathFn,
  type DerivePoseFn, type PoseComposition, type RectPose,
} from '@weasel-js/core';
import { boundsOfPath, pathFromD, rectPath } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { solidFill } from '@weasel-js/paint';
import { parseSvg } from '../read/parse';
import type { SvgNode } from '../types';
import { exportDocumentSvg } from './documentSvg';
import { regionSvgNodes } from './regionSvgNodes';
import { id, pagedScene, saved, type DocSpec } from '../testing/documentScene';

const PAGES = [{ id: 'p1', width: 600, height: 600 }];

const box = (nodeId: string, x: number, y: number, extra: Partial<DocSpec> = {}, w = 10, h = 10): DocSpec => ({
  id: id(nodeId), kind: 'mark', layer: 'main', parent: null,
  pose: { x, y, width: w, height: h }, data: { path: rectPath(0, 0, w, h), fill: solidFill('#ff0000') }, ...extra,
});

const dom = (svg: string) => new DOMParser().parseFromString(svg, 'image/svg+xml');
const viewBoxOf = (svg: string) => parseSvg(svg).viewBox!;

/** The paths `svg` draws, through every group. */
const pathsIn = (svg: string) => {
  const walk = (n: SvgNode): Extract<SvgNode, { kind: 'path' }>[] =>
    n.kind === 'path' ? [n] : n.kind === 'group' ? n.children.flatMap(walk) : [];
  return parseSvg(svg).nodes.flatMap(walk);
};

describe('exportDocumentSvg on layers', () => {
  type Layer = 'main' | 'back';
  function twoLayers() {
    const scene = createScene<Record<string, unknown>, Layer, RectPose>({ systemLayers: [{ id: 'back' }, { id: 'main' }] });
    scene.batch('Load', () => addOnPages(scene, [
      box('a', 0, 0) as AddNodeSpec<Record<string, unknown>, Layer, RectPose>,
      box('b', 20, 0, { layer: 'back' as never }) as AddNodeSpec<Record<string, unknown>, Layer, RectPose>,
    ]));
    scene.setLayerVisible('back', false);
    return scene;
  }

  it('leaves out a node on a hidden layer, in a document and in a selection naming it', async () => {
    const scene = twoLayers();
    const doc = dom(await exportDocumentSvg(scene));
    expect(doc.getElementById('a')).not.toBeNull();
    expect(doc.getElementById('b')).toBeNull();
    expect(dom(await exportDocumentSvg(scene, { roots: ['a', 'b'] })).getElementById('b')).toBeNull();
  });
});

it('hides everything on the pages of a hidden page run', async () => {
  const scene = pagedScene(PAGES, [box('a', 0, 0)]);
  const run = scene.get(scene.get(scene.get(id('a'))!.parent!)!.parent!)!;
  expect(run.pageRun).toBeDefined();
  scene.setHidden(run.id, true);
  const heard: string[] = [];
  expect(pathsIn(await saved(scene, { onDiagnostic: (d) => heard.push(d.message) }))).toEqual([]);
  expect(heard).toEqual([expect.stringContaining('hidden page')]);
});

describe('exportDocumentSvg on a selection', () => {
  const scene = () => pagedScene(PAGES, [
    { id: id('g'), kind: 'group', layer: 'main', parent: null, pose: { x: 0, y: 0, width: 30, height: 10 }, data: {} },
    box('a', 0, 0, { parent: id('g') }), box('b', 20, 0, { parent: id('g'), data: { path: rectPath(0, 0, 10, 10), fill: solidFill('#00ff00') } }),
    box('c', 500, 500),
  ]);

  it('writes the roots it is given in the order given', async () => {
    const svg = await saved(scene(), { roots: ['c', 'a'] });
    expect(parseSvg(svg).nodes.map((n) => n.id)).toEqual(['c', 'a']);
  });

  it('hides a root under a hidden group, which takes no room in the view', async () => {
    const hidden = scene();
    hidden.setHidden(id('g'), true);
    const svg = await saved(hidden, { roots: ['a', 'c'] });
    expect(pathsIn(svg)).toHaveLength(1);
    expect(viewBoxOf(svg)).toEqual({ x: 500, y: 500, width: 10, height: 10 });
  });

  it('writes a root whole, past the edge of the page it is on', async () => {
    const svg = await saved(pagedScene(PAGES, [box('e', 580, 0, {}, 40, 10)]), { roots: ['e'] });
    expect(viewBoxOf(svg)).toEqual({ x: 580, y: 0, width: 40, height: 10 });
    expect(svg).not.toContain('clip-path');
  });

  it('fits the view to the union of its roots', async () => {
    expect(viewBoxOf(await saved(scene(), { roots: ['a', 'b'] }))).toEqual({ x: 0, y: 0, width: 30, height: 10 });
  });

  it('fits the view to the span a trimmed stroke draws', async () => {
    const trimmed = box('t', 0, 0, {
      data: { path: pathFromD('M0 0 L100 0'), stroke: { paint: { kind: 'solid', color: '#000000' }, width: 2, cap: 'butt', trim: { start: 0.5 } } },
    }, 100, 0);
    const view = viewBoxOf(await saved(pagedScene(PAGES, [trimmed]), { roots: ['t'] }));
    expect(view.x).toBeCloseTo(50);
    expect(view.width).toBeCloseTo(50);
  });

  it('writes a selected group with its id, holding its members and nothing else', async () => {
    const svg = await saved(scene(), { roots: ['g'] });
    const [g] = parseSvg(svg).nodes;
    expect(g).toMatchObject({ kind: 'group', id: 'g' });
    expect((g as { children: SvgNode[] }).children.map((n) => n.id)).toEqual(['a', 'b']);
    expect(dom(svg).getElementById('c')).toBeNull();
    expect(viewBoxOf(svg)).toEqual({ x: 0, y: 0, width: 30, height: 10 });
  });
});

describe('exportDocumentSvg on a mark with no shape', () => {
  it('writes its box in its paint, and nothing for one that derives no path', async () => {
    const none: DerivePathFn<RectPose> = () => null;
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: { derivePath: { none } } });
    scene.batch('Load', () => {
      scene.add(box('plain', 5, 6, { data: { fill: solidFill('#ff0000') } }) as never);
      scene.add({ ...box('gone', 50, 6, { data: { fill: solidFill('#ff0000') } }), dependsOn: [id('plain')], derivePath: none } as never);
    });
    const paths = pathsIn(await exportDocumentSvg(scene));
    expect(paths.map((p) => [p.id, boundsOfPath(p.path)])).toEqual([['plain', { kind: 'rect', x: 5, y: 6, width: 10, height: 10 }]]);
  });
});

describe('exportDocumentSvg on poses', () => {
  it('writes a node at the pose it derives, not the one it stores', async () => {
    const follow: DerivePoseFn<RectPose> = () => ({ x: 50, y: 60, width: 10, height: 10 });
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: { derivePose: { follow } } });
    scene.batch('Load', () => {
      createPageRun(scene, PAGES);
      addOnPages(scene, [
        box('src', 0, 0) as AddNodeSpec<Record<string, unknown>, 'main', RectPose>,
        { ...box('a', 0, 0), dependsOn: [id('src')], derivePose: follow } as AddNodeSpec<Record<string, unknown>, 'main', RectPose>,
      ]);
    });
    const a = pathsIn(await exportDocumentSvg(scene, { roots: ['a'] }))[0]!;
    expect(boundsOfPath(a.path)).toMatchObject({ x: 50, y: 60 });
  });

  // A group turned a quarter about its center (20, 10); its child's box, centered on (5, 5) in the group's
  // unturned frame, lands centered on (25, -5).
  function turnedGroup(composition?: PoseComposition<RectPose>) {
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], ...(composition ? { composition } : {}),
    });
    scene.batch('Load', () => {
      scene.add({ id: id('g'), kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 40, height: 20, rotation: Math.PI / 2 }, data: {} });
      scene.add({ ...box('a', 0, 0), parent: id('g') as NodeId } as AddNodeSpec<Record<string, unknown>, 'main', RectPose>);
    });
    return scene;
  }

  it('writes a leaf at its world pose under a composing strategy', async () => {
    const [a] = pathsIn(await exportDocumentSvg(turnedGroup()));
    const b = boundsOfPath(a!.path);
    expect(a!.rotation).toBeCloseTo(Math.PI / 2);
    expect(b.x + b.width / 2).toBeCloseTo(25);
    expect(b.y + b.height / 2).toBeCloseTo(-5);
  });

  it('fits a selection to its world bounds under a composing strategy', async () => {
    const view = viewBoxOf(await exportDocumentSvg(turnedGroup(), { roots: ['a'] }));
    expect(view.x).toBeCloseTo(20);
    expect(view.y).toBeCloseTo(-10);
    expect(view.width).toBeCloseTo(10);
    expect(view.height).toBeCloseTo(10);
  });

  it('writes stored poses as they are under the identity composition', async () => {
    const [a] = pathsIn(await exportDocumentSvg(turnedGroup(IDENTITY_POSE_COMPOSITION), { roots: ['g'] }));
    expect(a!.rotation).toBeUndefined();
    expect(boundsOfPath(a!.path)).toMatchObject({ x: 0, y: 0, width: 10, height: 10 });
  });
});

describe('exportDocumentSvg on a selection under a group', () => {
  it('writes a selected child with the paint it inherits from its group', async () => {
    const scene = pagedScene(PAGES, [
      { id: id('g'), kind: 'group', layer: 'main', parent: null, pose: { x: 0, y: 0, width: 10, height: 10 }, data: { fill: solidFill('#ff0000') } },
      box('a', 0, 0, { parent: id('g'), data: { path: rectPath(0, 0, 10, 10), fill: 'inherit' } }),
    ]);
    const [path] = pathsIn(await saved(scene, { roots: ['a'] }));
    expect(path.fill).toMatchObject({ kind: 'solid', color: '#ff0000' });
  });
});

describe('a scene export of a derived mark', () => {
  it('draws nothing in a region for a mark that derives no path, as the canvas paints nothing', async () => {
    const lost: DerivePathFn<RectPose> = () => null;
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: { derivePath: { lost } } });
    scene.batch('Load', () => {
      createPageRun(scene, PAGES);
      addOnPages(scene, [
        box('src', 0, 0) as AddNodeSpec<Record<string, unknown>, 'main', RectPose>,
        { ...box('a', 50, 50, { data: { path: rectPath(0, 0, 10, 10), fill: solidFill('#00ff00') } }), dependsOn: [id('src')], derivePath: lost } as AddNodeSpec<Record<string, unknown>, 'main', RectPose>,
      ]);
    });
    const region = regionSvgNodes(scene, { x: 0, y: 0, width: 600, height: 600 });
    expect(JSON.stringify(region)).not.toContain('#00ff00');
    // A document export keeps the node, so it reopens.
    expect(pathsIn(await exportDocumentSvg(scene, { roots: ['a'] }))).toHaveLength(1);
  });
});

