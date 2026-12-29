import { describe, expect, it, vi } from 'vitest';
import { createScene } from '../scene/scene';
import { composeWorldPose } from '../scene/composePose';
import { IDENTITY_POSE_COMPOSITION, type PoseComposition } from '../scene/composeFrame';
import { scenePoseAdapter } from '../scene/scenePoseAdapter';
import { unionOfChildrenVia } from '../scene/unionOfChildren';
import { RECT_POSE_DESCRIPTOR } from '../geometry/poseDescriptor';
import type { NodeId } from '../scene/types';
import {
  addPage, movePage, nextPageId, pageMembers, pagesOf, placedPagesOf, removePage, renamePage,
  resizePage, setPages, type PagesDoc,
} from './pageEdits';
import { createPageRun, pageRunOf } from './pageNodes';

type Pose = { x: number; y: number; width: number; height: number };

const TWO: PagesDoc = {
  pages: [{ id: 'a', width: 100, height: 100 }, { id: 'b', width: 100, height: 100, name: 'Second' }],
  layout: { gap: 20 },
};

function setup(doc: PagesDoc = TWO) {
  const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
  createPageRun(scene, doc.pages, doc.layout);
  const rect = (n: string, x: number, y: number, parent: string | null) => scene.add({
    kind: 'mark', layer: 'l', pose: { x, y, width: 10, height: 10 }, data: { n },
    ...(parent ? { parent: parent as NodeId } : {}),
  });
  const onA = rect('onA', 10, 10, 'a');
  const child = rect('child', 2, 2, onA);
  const onB = rect('onB', 10, 50, 'b');
  const gap = rect('gap', 103, 50, null);
  const link = scene.add({
    kind: 'mark', layer: 'l', parent: pageRunOf(scene)!, pose: { x: 0, y: 0, width: 0, height: 0 },
    data: { n: 'link' }, dependsOn: [onA, onB],
  });
  return { scene, onA, child, onB, gap, link, entries: () => scene.historyIndex() };
}

type S = ReturnType<typeof setup>['scene'];
const worldX = (scene: S, id: NodeId) =>
  (composeWorldPose(scenePoseAdapter(scene as never), id, scene.composition.compose as never) as Pose).x;
const storedX = (scene: S, id: NodeId) => scene.get(id)!.pose.x;

describe('page edits', () => {
  it('reads the pages off the nodes and places them', () => {
    const { scene } = setup();
    expect(pagesOf(scene)).toEqual(TWO);
    expect(placedPagesOf(scene).map((p) => [p.id, p.x])).toEqual([['a', 0], ['b', 120]]);
    expect(pagesOf(createScene({ systemLayers: [{ id: 'l' }] }))).toBeNull();
  });

  it('names what is on each page: its children', () => {
    const { scene, onA, onB } = setup();
    const members = pageMembers(scene, placedPagesOf(scene));
    expect(members.get('a')).toEqual([onA]);
    expect(members.get('b')).toEqual([onB]);
  });

  it('reorders pages and carries what is on each, without rewriting it, as one entry', () => {
    const { scene, onA, child, onB, gap, entries } = setup();
    const before = entries();
    movePage(scene, 'b', 0);
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['b', 'a']);
    expect(worldX(scene, onB)).toBe(10);
    expect(worldX(scene, onA)).toBe(130);
    expect(worldX(scene, child)).toBe(132);
    for (const id of [onA, child, onB]) expect(storedX(scene, id)).toBe(id === child ? 2 : 10);
    expect(worldX(scene, gap)).toBe(103);
    expect(entries()).toBe(before + 1);
    scene.undo();
    expect(pagesOf(scene)).toEqual(TWO);
    expect(worldX(scene, onA)).toBe(10);
    expect(worldX(scene, onB)).toBe(130);
  });

  it('carries a group whose pose derives from its children, and never writes it', () => {
    const { scene } = setup();
    const group = scene.add({
      kind: 'group', layer: 'l', parent: 'b' as NodeId, pose: { x: 0, y: 0, width: 0, height: 0 }, data: { n: 'group' },
      dependsOn: 'children', derivePose: unionOfChildrenVia(RECT_POSE_DESCRIPTOR),
    });
    const inner = scene.add({ kind: 'mark', layer: 'l', parent: group, pose: { x: 20, y: 20, width: 10, height: 10 }, data: { n: 'inner' } });
    expect(worldX(scene, inner)).toBe(140);
    movePage(scene, 'b', 0);
    expect(worldX(scene, inner)).toBe(20);
    expect(storedX(scene, inner)).toBe(20);
    expect(scene.get(group)!.pose.x).toBe(0);
  });

  it('resizes a page, keeping what is on it in place and shifting the pages after it', () => {
    const { scene, onA, onB } = setup();
    resizePage(scene, 'a', { width: 200, height: 100 });
    expect(worldX(scene, onA)).toBe(10);
    expect(worldX(scene, onB)).toBe(230);
    expect(placedPagesOf(scene)[1]!.x).toBe(220);
  });

  it('removes a page with what is on it and every connector attached to that, as one entry', () => {
    const { scene, onA, child, onB, gap, link, entries } = setup();
    const before = entries();
    removePage(scene, 'a');
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['b']);
    for (const id of ['a' as NodeId, onA, child, link]) expect(scene.get(id)).toBeUndefined();
    expect(worldX(scene, onB)).toBe(10);
    expect(worldX(scene, gap)).toBe(103);
    expect(entries()).toBe(before + 1);
    scene.undo();
    expect(scene.get(link)).toBeDefined();
    expect(worldX(scene, onB)).toBe(130);
    expect(pagesOf(scene)).toEqual(TWO);
  });

  it('adds and renames pages, moving only the pages after an added one', () => {
    const { scene, onB } = setup();
    addPage(scene, { id: nextPageId(pagesOf(scene)!.pages), width: 50, height: 50 }, { index: 0 });
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['page-1', 'a', 'b']);
    expect(worldX(scene, onB)).toBe(200);
    renamePage(scene, 'a', 'First');
    expect(pagesOf(scene)!.pages[1]!.name).toBe('First');
    expect(worldX(scene, onB)).toBe(200);
  });

  it('throws on an unknown page id, recording nothing', () => {
    const { scene } = setup();
    const depth = scene.history.undoDepth();
    expect(() => removePage(scene, 'pg-typo')).toThrow(/removePage: unknown page id "pg-typo"/);
    expect(() => movePage(scene, 'pg-typo', 0)).toThrow(/movePage: unknown page id/);
    expect(() => resizePage(scene, 'pg-typo', { width: 1, height: 1 })).toThrow(/resizePage: unknown page id/);
    expect(() => renamePage(scene, 'pg-typo', 'x')).toThrow(/renamePage: unknown page id/);
    expect(scene.history.undoDepth()).toBe(depth);
    expect(pagesOf(scene)).toEqual(TWO);
  });

  it('throws on a size that is not finite, recording nothing', () => {
    const { scene } = setup();
    const depth = scene.history.undoDepth();
    expect(() => resizePage(scene, 'a', { width: Number.NaN, height: 50 }))
      .toThrow(/setPages: the page list has page "a" without a finite size/);
    expect(scene.history.undoDepth()).toBe(depth);
    expect(pagesOf(scene)).toEqual(TWO);
  });

  it('throws on a page id given twice, or already in use, recording nothing', () => {
    const { scene } = setup();
    const depth = scene.history.undoDepth();
    expect(() => addPage(scene, { id: 'a', width: 300, height: 300 }, { index: 2 }))
      .toThrow(/addPage: page id "a" is already in use/);
    expect(() => setPages(scene, { pages: [...TWO.pages, { id: 'b', width: 5, height: 5 }], layout: TWO.layout }))
      .toThrow(/setPages: the page list has page id "b" twice/);
    expect(scene.history.undoDepth()).toBe(depth);
    expect(pagesOf(scene)).toEqual(TWO);
    const bare = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
    expect(() => createPageRun(bare, [TWO.pages[0]!, TWO.pages[0]!])).toThrow(/createPageRun: the page list has page id "a" twice/);
    expect(pagesOf(bare)).toBeNull();
  });

  it('throws on a NaN index to addPage or movePage, recording nothing; ±Infinity is held to either end', () => {
    const { scene } = setup();
    const depth = scene.history.undoDepth();
    expect(() => movePage(scene, 'a', NaN)).toThrow(RangeError);
    expect(() => addPage(scene, { id: 'c', width: 50, height: 50 }, { index: NaN })).toThrow(/index is NaN/);
    expect(scene.history.undoDepth()).toBe(depth);
    movePage(scene, 'a', Infinity);
    addPage(scene, { id: 'c', width: 50, height: 50 }, { index: -Infinity });
    expect(pagesOf(scene)!.pages.map((p) => p.id)).toEqual(['c', 'b', 'a']);
  });

  it('carries a page\'s meta through every edit, and undo restores it', () => {
    const meta = { 'owner:key': { kept: true } };
    const { scene } = setup({ pages: [{ id: 'a', width: 100, height: 100, meta }, TWO.pages[1]!], layout: { gap: 20 } });
    const metaOfA = () => pagesOf(scene)!.pages.find((p) => p.id === 'a')!.meta;
    movePage(scene, 'a', 1);
    resizePage(scene, 'a', { width: 150, height: 100 });
    renamePage(scene, 'a', 'First');
    addPage(scene, { id: 'c', width: 50, height: 50 });
    removePage(scene, 'b');
    expect(metaOfA()).toEqual(meta);
    expect(placedPagesOf(scene).find((p) => p.id === 'a')!.meta).toEqual(meta);
    renamePage(scene, 'a', '');
    expect(metaOfA()).toEqual(meta);
    scene.undo();
    expect(metaOfA()).toEqual(meta);
  });

  it('makes a scene with no pages paged, moving nothing', () => {
    const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
    const id = scene.add({ kind: 'mark', layer: 'l', pose: { x: 5, y: 5, width: 1, height: 1 }, data: { n: '' } });
    setPages(scene, TWO, { label: 'Pages' });
    expect(pagesOf(scene)).toEqual(TWO);
    expect(placedPagesOf(scene).map((p) => p.x)).toEqual([0, 120]);
    expect(scene.get(id)!.pose.x).toBe(5);
  });

  it('lays the pages out again when only the run\'s settings change', () => {
    const { scene } = setup({ pages: [{ id: 'a', width: 100, height: 100 }, { id: 'b', width: 100, height: 40 }], layout: { gap: 20 } });
    setPages(scene, { ...pagesOf(scene)!, layout: { gap: 20, align: 'center' } }, { label: 'Align' });
    expect(placedPagesOf(scene).map((p) => [p.id, p.y])).toEqual([['a', 0], ['b', 30]]);
    scene.undo();
    expect(placedPagesOf(scene).map((p) => p.y)).toEqual([0, 0]);
  });

  it('places pages as the edit makes them, inside a caller\'s batch', () => {
    const { scene } = setup();
    scene.batch('Open', () => {
      resizePage(scene, 'a', { width: 200, height: 100 });
      expect(placedPagesOf(scene)[1]!.x).toBe(220);
    });
  });

  it('starts the run at its origin', () => {
    const { scene } = setup({ ...TWO, layout: { gap: 20, origin: { x: 50, y: 7 } } });
    expect(placedPagesOf(scene).map((p) => [p.x, p.y])).toEqual([[50, 7], [170, 7]]);
    expect(pagesOf(scene)!.layout).toEqual({ gap: 20, origin: { x: 50, y: 7 } });
  });

  it('puts what was added while the run had no page on the page added next', () => {
    const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
    createPageRun(scene, [{ id: 'a', width: 100, height: 100 }]);
    removePage(scene, 'a');
    const rect = scene.add({ kind: 'mark', layer: 'l', pose: { x: 10, y: 10, width: 10, height: 10 }, data: { n: 'r' } });
    addPage(scene, { id: 'b', width: 100, height: 100 });
    expect(scene.get(rect)!.parent).toBe('b');
  });
});

describe('making a Continuous scene paged', () => {
  it('puts every content root on a page, as one undo entry with the pages', () => {
    const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
    const near = scene.add({ kind: 'mark', layer: 'l', pose: { x: 10, y: 10, width: 10, height: 10 }, data: { n: 'near' } });
    const far = scene.add({ kind: 'mark', layer: 'l', pose: { x: 900, y: 10, width: 10, height: 10 }, data: { n: 'far' } });
    addPage(scene, { id: 'p', width: 100, height: 100 });
    expect(scene.roots).toEqual([pageRunOf(scene)]);
    expect([scene.get(near)!.parent, scene.get(far)!.parent]).toEqual(['p', 'p']);
    expect(scene.get(far)!.pose).toMatchObject({ x: 99 });
    scene.undo();
    expect(scene.roots).toEqual([near, far]);
    expect(scene.get(far)!.pose).toMatchObject({ x: 900 });
  });

  it('leaves a scene with no pages as it is, with no undo entry, on an edit naming a page, which throws', () => {
    const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
    const r = scene.add({ kind: 'mark', layer: 'l', pose: { x: 900, y: 10, width: 10, height: 10 }, data: { n: 'r' } });
    const entries = scene.historyIndex();
    expect(() => renamePage(scene, 'a', 'A')).toThrow(/unknown page id "a"/);
    expect(() => movePage(scene, 'a', 1)).toThrow(/unknown page id "a"/);
    expect(() => resizePage(scene, 'a', { width: 10, height: 10 })).toThrow(/unknown page id "a"/);
    expect(() => removePage(scene, 'a')).toThrow(/unknown page id "a"/);
    expect(pagesOf(scene)).toBeNull();
    expect(scene.roots).toEqual([r]);
    expect(scene.historyIndex()).toBe(entries);
  });

  it('measures the content by the descriptor the page edit is given', () => {
    const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
    const r = scene.add({ kind: 'mark', layer: 'l', pose: { x: 120, y: 10, width: 10, height: 10 }, data: { n: 'r' } });
    // Reads every box 100 to the left, so `r` measures as on page a and is not shifted onto it.
    const shifted = { ...RECT_POSE_DESCRIPTOR, getBounds: (p: Pose) => ({ ...p, x: p.x - 100 }) };
    addPage(scene, { id: 'a', width: 100, height: 100 }, { descriptor: shifted as never });
    expect(scene.get(r)!).toMatchObject({ parent: 'a', pose: { x: 120 } });
  });
});

it('uses only the final page poses when changing both size and gap', () => {
  const { scene } = setup();
  scene.setLocked('b' as NodeId, true);
  resizeAndCloseGap(scene);
  expect(worldX(scene, 'b' as NodeId)).toBe(120);
});

function resizeAndCloseGap(scene: S): void {
  setPages(scene, {
    pages: TWO.pages.map((page) => page.id === 'a' ? { ...page, width: 110 } : page),
    layout: { gap: 10 },
  });
}

it('reorders pages after a locked page that keeps its slot', () => {
  const { scene } = setup({ ...TWO, pages: [...TWO.pages, { id: 'c', width: 100, height: 100 }] });
  scene.setLocked('a' as NodeId, true);
  movePage(scene, 'c', 1);
  expect(placedPagesOf(scene).map((page) => page.id)).toEqual(['a', 'c', 'b']);
});

it('preserves the pasteboard setting when copying a layout', () => {
  const { scene } = setup();
  const layout = { gap: 10, pasteboard: true };
  setPages(scene, { ...TWO, layout });
  expect(scene.get(pageRunOf(scene)!)!.pageRun!.pasteboard).toBeUndefined();
});

it('rejects an origin expressed as a class instance at each page entry point', () => {
  const { scene } = setup();
  const options = { origin: new (class { x = 5; y = 2; })() };
  const empty = createScene({ systemLayers: [{ id: 'l' }] });
  expect(() => createPageRun(empty, TWO.pages, options)).toThrow(/createPageRun.*origin/);
  expect(() => setPages(scene, { ...TWO, layout: options })).toThrow(/setPages.*origin/);
  expect(() => createScene({
    systemLayers: [{ id: 'l' }], pages: { ...TWO, layout: options },
  })).toThrow(/createScene.*origin/);
});

it('reserves later requested page IDs when substituting for an occupied ID', () => {
  let next = 0;
  const scene = createScene({
    systemLayers: [{ id: 'l' }], generateId: () => `g${next++}` as NodeId,
    initial: [{ id: 'a' as NodeId, kind: 'mark', layer: 'l', pose: { x: 0, y: 0, width: 1, height: 1 }, data: undefined }],
  });
  const pages = [TWO.pages[0]!, { ...TWO.pages[1]!, id: 'g1' }];
  createPageRun(scene, pages);
  expect(scene.get('g1' as NodeId)?.page).toEqual({ name: 'Second' });
});

it('preserves a content ID that is also an initial logical page ID', () => {
  const scene = createScene({
    systemLayers: [{ id: 'l' }], pages: TWO,
    initial: [{ id: 'a' as NodeId, kind: 'mark', layer: 'l', pose: { x: 0, y: 0, width: 1, height: 1 }, data: undefined }],
  });
  expect(scene.get('a' as NodeId)?.kind).toBe('mark');
  expect(placedPagesOf(scene).map((page) => page.id)).toEqual(['a', 'b']);
});

it('rejects page metadata that cannot round-trip through a snapshot', () => {
  const { scene } = setup();
  const pages = [{ ...TWO.pages[0]!, meta: [] as unknown as Record<string, unknown> }];
  expect(() => setPages(scene, { pages })).toThrow(/meta.*object/);
  setPages(scene, { pages: [{ ...pages[0]!, meta: { custom: { value: 1 } } }] });
  expect(() => scene.loadState(scene.toJSON())).not.toThrow();
});

it('keeps the layout origin in the run pose across writes and loads', () => {
  const { scene } = setup();
  const run = pageRunOf(scene)!;
  const pageRun = { gap: 20, origin: { x: 80, y: 40 } };
  expect(() => scene.setPageRun(run, pageRun)).toThrow(/origin/);
  expect(() => scene.add({
    kind: 'group', layer: 'l', pose: { x: 0, y: 0, width: 1, height: 1 }, data: { n: 'run' }, pageRun,
  })).toThrow(/origin/);
  const snapshot = scene.toJSON();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    scene.loadState({ ...snapshot, nodes: snapshot.nodes.map((node) => node.id === run ? { ...node, pageRun } : node) });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('origin'));
    renamePage(scene, 'a', 'Cover');
    expect(worldX(scene, 'a' as NodeId)).toBe(0);
    expect(scene.get(run)!.pageRun).toEqual({ gap: 20 });
  } finally {
    warn.mockRestore();
  }
});

it.each(['row', 'column'] as const)('frames every page in an overlapping %s and round-trips its layout', (direction) => {
  const pages = [
    { id: 'a', width: 50, height: 50 },
    { id: 'b', width: 100, height: 100 },
  ];
  const { scene } = setup({ pages, layout: { direction, gap: -60, origin: { x: 20, y: 30 } } });
  const before = placedPagesOf(scene);
  const pose = scene.get(pageRunOf(scene)!)!.pose;
  expect(pose).toEqual(direction === 'row'
    ? { x: 10, y: 30, width: 100, height: 100 }
    : { x: 20, y: 20, width: 100, height: 100 });
  setPages(scene, pagesOf(scene)!);
  expect(placedPagesOf(scene)).toEqual(before);
  resizePage(scene, 'a', { width: 45, height: 45 });
  expect(placedPagesOf(scene)[0]).toMatchObject({ x: 20, y: 30 });
});

it('stores pages in world space and carries their content under identity composition', () => {
  const scene = createScene<{ n: string }, 'l', Pose>({
    systemLayers: [{ id: 'l' }], composition: IDENTITY_POSE_COMPOSITION as PoseComposition<Pose>,
    pages: { ...TWO, layout: { ...TWO.layout, origin: { x: 200, y: 30 } } },
  });
  expect(placedPagesOf(scene).map((page) => page.x)).toEqual([200, 320]);
  const child = scene.add({
    parent: 'b' as NodeId, kind: 'mark', layer: 'l', data: { n: 'child' },
    pose: { x: 330, y: 40, width: 10, height: 10 },
  });
  resizePage(scene, 'a', { width: 110, height: 100 });
  expect(worldX(scene, child)).toBe(340);
  scene.undo();
  expect(worldX(scene, child)).toBe(330);
  movePage(scene, 'b', 0);
  expect(worldX(scene, child)).toBe(210);
});
