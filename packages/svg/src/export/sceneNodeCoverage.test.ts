/**
 * Holds a saved document to `SCENE_NODE_COVERAGE` and `PAGE_COVERAGE`: each field of a node set alone, the scene written with
 * `exportDocumentSvg`, and what `addSvgDrafts` makes of the file watched, beside what either of them said.
 */
import { describe, expect, it } from 'vitest';
import {
  booleanGroupFields, boundsOfPath, createPageRun, createScene, pageNodeOf, pageRunOf, pathFromD, UNION_OF_CHILDREN, unionOfChildren, withPathEffectsRegistry,
  type AddNodeSpec, type LayoutStrategy, type NodeId, type RectPose, type Scene, type SceneNode,
} from '@weasel-js/core';
import { poseFrameOf, rectPath, transformPath } from '@weasel-js/geom';
import type { Coverage } from '@weasel-js/registry';
import { sweepCoverage, type Samples, type Swept } from '../../../registry/src/testing/sweepCoverage';
import { PAGE_COVERAGE, SCENE_NODE_COVERAGE } from '../write/coverage';
import { NODE_LOSSES } from '../meta/sceneMetaFields';
import { exportDocumentSvg } from './documentSvg';
import { addSvgDrafts } from '../unpack/draftSpecs';
import { parseSvg } from '../read/parse';
import { exportRegionSvg } from './regionSvg';
import { svgDocumentPageLayout, svgDocumentPages } from '../meta/sceneMetaPages';
import { svgNodesToKitDrafts } from '../unpack/unpack';

type Layer = 'main' | 'top';
type DocScene = Scene<unknown, Layer, RectPose>;
type Spec = AddNodeSpec<unknown, Layer, RectPose>;

/** Children side by side from the container's left edge. */
const ROW: LayoutStrategy<RectPose> = {
  childPoses: ({ bounds }, children) => new Map(children.map((c, i) => [c.id, { ...c.pose, x: bounds.x + 20 * i, y: bounds.y }])),
  getDropTargets: () => [], reflowPoses: () => new Map(), commitDrop: () => [], snap: { pick: () => null } as never,
};
const registry = () => ({ ...withPathEffectsRegistry(), layout: { 'test:row': ROW } }) as never;
const empty = (): DocScene => createScene<unknown, Layer, RectPose>({ systemLayers: [{ id: 'main' }, { id: 'top' }], registry: registry() });

const RED = { paint: { kind: 'solid', color: '#ff0000' } };
const square = (id: string, x: number, more: Partial<Spec> = {}): Spec =>
  ({ id: id as NodeId, kind: 'mark', layer: 'main', pose: { x, y: 0, width: 10, height: 10 }, data: { shape: 'rect', fill: RED }, ...more });

/** A node as a reopened scene holds it: its functions by the names they are registered under, its ids by where they come in the tree. */
function described(scene: DocScene): unknown {
  const order: NodeId[] = [];
  const visit = (id: NodeId): void => { order.push(id); scene.childrenOf(id).forEach(visit); };
  scene.roots.forEach(visit);
  const at = (id: NodeId | null): number => (id === null ? -1 : order.indexOf(id));
  const named = new Map<unknown, string>(Object.values(scene.registry).flatMap((table) => Object.entries(table ?? {}).map(([k, fn]) => [fn, k] as const)));
  return order.map((id) => {
    const { id: _id, parent, children, dependsOn, ...rest } = scene.get(id) as SceneNode<Record<string, unknown>, Layer> & Record<string, unknown>;
    return JSON.stringify({
      ...rest, parent: at(parent), children: children?.map(at), dependsOn: Array.isArray(dependsOn) ? dependsOn.map(at) : dependsOn,
    }, (_k, v: unknown) => (named.has(v) ? `fn:${named.get(v)}` : ArrayBuffer.isView(v) ? Array.from(v as Float32Array) : typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v));
  });
}

interface Saved { svg: string; swept: Swept }
async function roundTrip(scene: DocScene): Promise<Saved> {
  const warnings: string[] = [];
  const said = (m: string): void => { if (!warnings.includes(m)) warnings.push(m); };
  const svg = await exportDocumentSvg(scene as never, { onDiagnostic: (d) => said(d.message) });
  const parsed = parseSvg(svg, { keepHidden: true });
  parsed.warnings.forEach(said);
  const back = empty();
  const pages = svgDocumentPages(parsed);
  const drafts = svgNodesToKitDrafts(parsed, () => back.mintId());
  back.batch('Open', () => {
    if (pages) createPageRun(back, pages, svgDocumentPageLayout(parsed));
    addSvgDrafts(back as never, drafts as never, { layer: 'main' as never, pages: true, onWarn: said });
  });
  return { svg, swept: { out: [described(back), drafts.map((d) => d.source)], warnings } };
}

/** `sweepCoverage` over a writer that takes its time: the sweep is run once to learn what it writes, and again on the answers. */
async function sweepSaved<T extends object>(o: { base: T; table: Coverage<T>; samples: Samples<T>; scene(item: T): DocScene }): Promise<readonly string[]> {
  const asked: T[] = [];
  sweepCoverage({ ...o, write: (item) => { asked.push(item); return { out: asked.length, warnings: [] }; } });
  const saved: Saved[] = [];
  for (const item of asked) saved.push(await roundTrip(o.scene(item)));
  let next = 0;
  const faults = [...sweepCoverage({ ...o, write: () => saved[next++]!.swept })];
  for (const [field, { same, given }] of Object.entries(o.samples) as [string, { same?: readonly unknown[]; given?: object }][]) {
    for (const value of same ?? []) {
      const item = { ...o.base, ...given };
      const [a, b] = [await roundTrip(o.scene(item)), await roundTrip(o.scene({ ...item, [field]: value }))];
      if (a.svg !== b.svg) faults.push(`${field} = ${JSON.stringify(value)} means unset, and is written.`);
    }
  }
  return faults;
}

type Node = Omit<SceneNode<unknown, Layer, RectPose>, 'kind'>;
const ids = (...names: string[]): NodeId[] => names as NodeId[];
const UNITS = { system: { base: 'mm', units: { mm: 1, cm: 10 } }, scale: 25.4 };
const LOD = [{ as: 'box', fromPx: 0 }, { as: 'full', fromPx: 40 }, { as: 'none', fromPx: Infinity }];
const TALL = () => pathFromD('M0 0H5V10H0Z');
const COPY = () => [[1, 0, 0, 1, 0, 50] as const] as never;
const follow = () => ({ x: 3, y: 3, width: 10, height: 10 });

/** Values for every field of a node, which has the child `c`, a sibling `b` before it, and a group `g` to go in. */
const SAMPLES: Samples<Node> = {
  id: { changes: ids('other') }, layer: { changes: ['top'] }, pose: { changes: [{ x: 5, y: 6, width: 20, height: 20 }, { x: 0, y: 0, width: 30, height: 30, rotation: 1 }] },
  data: { changes: [{ shape: 'rect', fill: RED, label: 'Name' }] }, parent: { changes: ids('g') }, children: { changes: [[], ids('c', 'd')] },
  dependsOn: { changes: [ids('b'), 'children'], same: [[]] }, pickable: { changes: [false], same: [true] },
  scrollWithParent: { changes: [false], same: [true] }, hidden: { changes: [true], same: [false] },
  locked: { changes: [true], same: [false] }, derivePath: { changes: [TALL] }, derivePose: { changes: [follow] },
  clipFromPose: { changes: [TALL] }, clip: { changes: ['outline'] }, copiesFromPose: { changes: [COPY] },
  consumesChildren: { changes: [true], given: { ...booleanGroupFields<RectPose>(), consumesChildren: undefined, data: { fill: RED, boolean: 'subtract' }, children: ids('c', 'd') } as never },
  layout: { changes: [ROW, { ...ROW }] }, units: { changes: [UNITS, { ...UNITS, drawnAt: 0.4 }] }, lod: { changes: [LOD] },
  page: { changes: [{ name: 'P' }] }, pageRun: { changes: [{ gap: 5 }] },
};

const sceneOf = (kind: 'mark' | 'group') => (node: Node): DocScene => {
  const scene = empty();
  const { children = [], locked, ...own } = node;
  scene.untracked(() => scene.batch('Make', () => {
    scene.add(square('b', 200));
    scene.add({ id: 'g' as NodeId, kind: 'group', layer: 'main', pose: { x: 300, y: 0, width: 10, height: 10 }, data: {} });
    scene.add(square('h', 300, { parent: 'g' as NodeId }));
    const { kind: _k, ...spec } = own as typeof own & { kind?: unknown };
    scene.add({ ...spec, kind } as Spec);
    children.forEach((c, i) => scene.add(square(c, i * 20, { parent: node.id, layer: node.layer })));
    if (locked) scene.setLocked(node.id, true);
  }));
  return scene;
};

describe('a saved document does what its tables say with', () => {
  const base = { id: 'n' as NodeId, layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, parent: null, children: ids('c') } as const;

  it('a shape\'s own fields', async () => {
    const samples = { ...SAMPLES, page: { changes: [] }, pageRun: { changes: [] } };
    const faults = await sweepSaved<Node>({ base: { ...base, data: { shape: 'rect', fill: RED } }, table: SCENE_NODE_COVERAGE.mark, samples, scene: sceneOf('mark') });
    expect(faults.filter((f) => !/^page(?:Run)?: no value/.test(f))).toEqual([]);
  });

  it('a group\'s', async () => {
    const samples = { ...SAMPLES, page: { changes: [] }, pageRun: { changes: [] } };
    const faults = await sweepSaved<Node>({ base: { ...base, data: {} }, table: SCENE_NODE_COVERAGE.group, samples, scene: sceneOf('group') });
    expect(faults.filter((f) => !/^page(?:Run)?: no value/.test(f))).toEqual([]);
  });

  it('a page\'s, and its run\'s', async () => {
    type Paged = Pick<Node, 'locked' | 'hidden' | 'units' | 'lod' | 'layout' | 'page' | 'pageRun'>;
    const scene = (item: Paged): DocScene => {
      const s = empty();
      const { origin, ...run } = (item.pageRun ?? {}) as { origin?: { x: number; y: number } };
      s.untracked(() => {
        createPageRun(s, [{ id: 'p', width: 100, height: 100, ...item.page }, { id: 'q', width: 50, height: 50 }], { ...run, ...(origin ? { origin } : {}) });
        s.add(square('a', (origin?.x ?? 0) + 5, { parent: pageNodeOf(s, 'p')! }));
        // Where `ROW` puts it, so a layout set on the page moves nothing.
        s.setPose('a' as NodeId, { x: 0, y: 0, width: 10, height: 10 });
        const page = pageNodeOf(s, 'p')!;
        if (item.units) s.setUnits(page, item.units);
        if (item.lod) s.setLod(page, item.lod);
        if (item.layout) s.setLayout(page, item.layout);
        if (item.hidden) s.setHidden(page, true);
        if (item.locked) s.setLocked(page, true);
      });
      return s;
    };
    expect(pageRunOf(scene({}))).not.toBeNull();
    expect(await sweepSaved<Paged>({
      base: {}, table: PAGE_COVERAGE, scene,
      samples: {
        locked: { changes: [true], same: [false] }, hidden: { changes: [true], same: [false] }, units: { changes: [UNITS] }, lod: { changes: [LOD] }, layout: { changes: [ROW] },
        page: { changes: [{ name: 'Cover' }, { meta: { 'a:b': 1 } }] },
        pageRun: { changes: [{ gap: 5 }, { direction: 'column' }, { align: 'end' }, { pasteboard: true }], same: [{}] },
      },
    })).toEqual([]);
  });

  it('a function no name holds, each with the sentence for what it did', async () => {
    const said = async (kind: 'mark' | 'group', more: Partial<Node>) =>
      (await roundTrip(sceneOf(kind)({ ...base, data: kind === 'mark' ? { shape: 'rect', fill: RED } : {}, ...more }))).swept.warnings;
    for (const kind of ['mark', 'group'] as const) {
      expect(await said(kind, {})).toEqual([]);
      expect(await said(kind, { copiesFromPose: COPY })).toEqual([NODE_LOSSES.copies]);
      expect(await said(kind, { derivePose: follow, dependsOn: ids('b') })).toEqual([NODE_LOSSES.derived]);
      expect(await said(kind, { layout: { ...ROW } })).toEqual([NODE_LOSSES.layout]);
      expect(await said(kind, { layer: 'top' })).toEqual([NODE_LOSSES.layers]);
      expect(await said(kind, { clipFromPose: TALL })).toEqual(kind === 'mark' ? [NODE_LOSSES.markClip] : []);
    }
    expect(await said('mark', { derivePath: TALL, dependsOn: ids('b') })).toEqual([NODE_LOSSES.derived]);
    expect(await said('mark', { ...booleanGroupFields<RectPose>(), data: { fill: RED, boolean: 'union' }, children: ids('c', 'd') })).toEqual([]);
  });

  it('a page run that starts away from the origin, its content still where it was on its page', async () => {
    const s = empty();
    s.untracked(() => {
      createPageRun(s, [{ id: 'p', width: 100, height: 100 }], { origin: { x: 30, y: 40 } });
      s.add(square('a', 5, { parent: pageNodeOf(s, 'p')! }));
    });
    // Its data is written as the path it draws, so it is compared without.
    const placed = (nodes: unknown): unknown => (nodes as string[]).map((n) => ({ ...(JSON.parse(n) as object), data: undefined }));
    expect(placed(((await roundTrip(s)).swept.out as unknown[])[0])).toEqual(placed(described(s)));
  });

  it('a pose taken from its children, under the name it is registered by', async () => {
    const scene = sceneOf('group')({ ...base, data: {}, dependsOn: 'children', derivePose: unionOfChildren as never });
    const { svg, swept } = await roundTrip(scene);
    expect(svg).toContain(`wzs:derive-pose="${UNION_OF_CHILDREN}"`);
    expect(JSON.stringify(swept.out)).toContain(`fn:${UNION_OF_CHILDREN}`);
    expect(swept.warnings).toEqual([]);
  });

  it('a layout the reopening scene has no name for, which it says', async () => {
    const svg = await exportDocumentSvg(sceneOf('group')({ ...base, data: {}, layout: ROW }) as never);
    const bare = createScene<unknown, Layer, RectPose>({ systemLayers: [{ id: 'main' }] });
    const said: string[] = [];
    addSvgDrafts(bare as never, svgNodesToKitDrafts(parseSvg(svg), () => bare.mintId()) as never, { layer: 'main' as never, onWarn: (m) => said.push(m) });
    expect(said).toEqual(['the layout "test:row" is not in this scene\'s registry; its container opens without one']);
  });
});

describe('a field the file states badly, or that something else moved', () => {
  const NS = 'xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene"';
  const first = (body: string) => svgNodesToKitDrafts(parseSvg(`<svg ${NS}>${body}</svg>`), (() => 'd') as never)[0]!;

  it('is left out where a scene would refuse it', () => {
    const { pickable, units, lod } = first('<rect width="5" height="5" wzs:pickable="no" wzs:units="{&quot;system&quot;:3}" wzs:lod="[{]"/>');
    expect({ pickable, units, lod }).toEqual({ pickable: undefined, units: undefined, lod: undefined });
  });

  it.each([
    ['rotate(90)', { x: -50, y: 0, width: 50, height: 100 }],
    ['scale(-1 1)', { x: -100, y: 0, width: 100, height: 50 }],
    ['matrix(1 0 1 1 0 0)', { x: 0, y: 0, width: 150, height: 50 }],
  ])('carries the stated group box through a nested %s', (transform, expected) => {
    const box = 'wzs:box="0 0 100 50" wzs:box-content="10 10 20 10"';
    const svg = `<svg ${NS}><g transform="${transform}"><g id="g" ${box}><rect x="10" y="10" width="20" height="10"/></g></g></svg>`;
    const { pose } = svgNodesToKitDrafts(parseSvg(svg), (() => 'd') as never).find((d) => d.source === 'g')!;
    const frame = poseFrameOf(pose);
    expect(frame).not.toBeNull();
    const drawn = boundsOfPath(transformPath(rectPath(pose.x, pose.y, pose.width, pose.height), frame!));
    for (const [actual, want] of [[drawn.x, expected.x], [drawn.y, expected.y], [drawn.width, expected.width], [drawn.height, expected.height]]) {
      expect(actual).toBeCloseTo(want!);
    }
  });

  it('takes a group\'s box along where another program moved or scaled the group', () => {
    const box = 'wzs:box="0 0 100 50" wzs:box-content="10 10 20 20"';
    const rect = '<rect x="10" y="10" width="20" height="20"/>';
    expect(first(`<g ${box}>${rect}</g>`).pose).toEqual({ x: 0, y: 0, width: 100, height: 50 });
    expect(first(`<g ${box} transform="translate(5 5) scale(2)">${rect}</g>`).pose).toEqual({ x: 5, y: 5, width: 200, height: 100 });
  });
});

describe('a region export, which is a picture', () => {
  it('says nothing of what only editing reads', async () => {
    const scene = sceneOf('group')({
      id: 'n' as NodeId, layer: 'top', pose: { x: 0, y: 0, width: 50, height: 10 }, parent: null, children: ids('c'), data: {}, pickable: false, locked: true, units: UNITS, lod: LOD, layout: { ...ROW },
      copiesFromPose: COPY, dependsOn: ids('b'),
    });
    const said: string[] = [];
    const svg = await exportRegionSvg(scene as never, { x: 0, y: 0, width: 400, height: 100 } as never, { onDiagnostic: (d) => said.push(d.message) });
    expect(said).toEqual([]);
    expect(svg).not.toContain('wzs:');
  });
});

describe('the box of a saved group follows the content the file holds', () => {
  const parent = 'parent' as NodeId;
  const inner = 'inner' as NodeId;
  const pose = { x: 0, y: 0, width: 150, height: 80 };
  const group = (id: NodeId, more: Partial<Spec> = {}): Spec => ({
    id, kind: 'group', layer: 'main', pose, data: {}, ...more,
  });
  const reopen = async (specs: Spec[], hideTop = false) => {
    const scene = empty();
    scene.untracked(() => specs.forEach((spec) => scene.add(spec)));
    if (hideTop) scene.setLayerVisible('top', false);
    const svg = await exportDocumentSvg(scene, { onDiagnostic: () => {} });
    return svgNodesToKitDrafts(parseSvg(svg, { keepHidden: true }), (node) => node.id ?? scene.mintId())
      .find((draft) => draft.source === parent);
  };

  it('keeps its box when some children are on a layer left out of the file', async () => {
    const draft = await reopen([group(parent), square('visible', 10, { parent }), square('excluded', 90, { parent, layer: 'top' })], true);
    expect(draft?.pose).toEqual(pose);
  });

  it('keeps its box when an inner painted group has overflow', async () => {
    const draft = await reopen([
      group(parent), group(inner, { parent, pose: { ...pose, width: 100 }, data: { background: RED } }),
      square('inside', 10, { parent: inner }), square('overflow', 190, { parent: inner }),
    ]);
    expect(draft?.pose).toEqual(pose);
  });

  it('keeps its box and clip with no children', async () => {
    const draft = await reopen([group(parent, { clip: 'outline' })]);
    expect(draft?.pose).toEqual(pose);
    expect(draft?.clip).toBe('outline');
  });

  it('keeps its box when its copies reopen as detached groups', async () => {
    const draft = await reopen([group(parent, { copiesFromPose: COPY }), square('child', 10, { parent })]);
    expect(draft?.pose).toEqual(pose);
  });
});
