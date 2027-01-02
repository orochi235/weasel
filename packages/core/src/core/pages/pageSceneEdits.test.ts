import { expect, it, vi } from 'vitest';
import { createScene, loadScene } from '../scene/scene';
import { asNodeId, type RectPose } from '../scene/types';
import { IDENTITY_POSE_COMPOSITION } from '../scene/posing/composeFrame';
import { createPageRun, pageNodeOf, placedPagesOf } from './pageNodes';
import { scenePoseAdapter } from '../scene/store/scenePoseAdapter';
import { composeWorldPose } from '../scene/posing/composePose';
import { setPages } from './pageEdits';
import { reconcileSpecs } from '../scene/hierarchy/reconcileSpecs';
import { addOnPages, placeOnPages } from './placeOnPages';
import { followerLandings, rehomedFollowers } from './pagePlacement';
import { layoutPages, pageHolding, pageOfBounds } from './pages';

const pose = { x: 0, y: 0, width: 100, height: 100 };
const paper = { id: 'a', width: 100, height: 100 };
const makeScene = () => createScene<null, string, RectPose>({ systemLayers: [{ id: 'ink' }] });

it('uses page geometry even when metadata carries a width field', () => {
  const scene = makeScene();
  createPageRun(scene, [paper]);
  const info = { name: 'cover', width: 12 };
  scene.setPage(asNodeId('a'), info);
  expect(placedPagesOf(scene)[0].width).toBe(100);
});

it('measures placed pages using their derived dimensions', () => {
  const scene = makeScene();
  const run = createPageRun(scene, []);
  const source = scene.add({ kind: 'mark', layer: 'ink', pose, data: null });
  scene.add({ kind: 'mark', parent: run, layer: 'ink', pose, data: null, page: {}, dependsOn: [source], derivePose: () => ({ ...pose, width: 200 }) });
  expect(placedPagesOf(scene)[0].width).toBe(200);
});

it('retries repeated reserved page IDs when generating the run ID', () => {
  const ids = ['a', 'a', 'run'].map(asNodeId);
  const scene = createScene({ systemLayers: [{ id: 'ink' }], generateId: () => ids.shift()! });
  expect(createPageRun(scene, [paper])).toBe('run');
});

it('reserves explicit IDs before assigning IDs to anonymous imports', () => {
  const ids = ['item-1', 'item-2'].map(asNodeId);
  const scene = createScene<null, string, RectPose>({ systemLayers: [{ id: 'ink' }], generateId: () => ids.shift()! });
  const spec = { kind: 'mark' as const, layer: 'ink', pose, data: null };
  expect(addOnPages(scene, [spec, { ...spec, id: asNodeId('item-1') }])).toEqual(['item-2', 'item-1']);
});

it('selects pages using the drawn bounds of a rotated box', () => {
  const pages = layoutPages([{ ...paper, width: 20 }, { ...paper, id: 'b' }], { gap: 10 });
  const bounds = { x: 5, y: 0, width: 10, height: 100, rotation: Math.PI / 2 };
  expect(pageOfBounds(pages, bounds)?.id).toBe('b');
  expect(pageHolding(pages, bounds)?.id).toBe('b');
});

it('carries locked artwork in a world-pose scene', () => {
  const scene = createScene<null, string, RectPose>({ systemLayers: [{ id: 'ink' }], composition: IDENTITY_POSE_COMPOSITION });
  const run = createPageRun(scene, [paper, { ...paper, id: 'b' }]);
  const mark = scene.add({ kind: 'mark', parent: asNodeId('b'), layer: 'ink', pose, data: null, locked: true });
  scene.setPageRun(run, { gap: 80 });
  expect(scene.get(mark)!.pose.x).toBe(40);
  scene.undo();
  expect(scene.get(mark)!.pose.x).toBe(0);
});

it('refits the run after a raw page resize', () => {
  const scene = makeScene();
  const run = createPageRun(scene, [paper, { ...paper, id: 'b' }]);
  scene.setPose(asNodeId('b'), { ...scene.get(asNodeId('b'))!.pose, width: 200 });
  expect(scene.get(run)!.pose.width).toBe(340);
  scene.undo();
  expect(scene.get(run)!.pose.width).toBe(240);
});

it('recognizes only distinct pages in the one document run', () => {
  const scene = makeScene();
  const other = scene.add({ kind: 'mark', id: asNodeId('a'), layer: 'ink', pose, data: null });
  const run = createPageRun(scene, [paper, { ...paper, id: 'b' }]);
  scene.setPage(other, {});
  expect(pageNodeOf(scene, 'a')).not.toBe(other);
  expect(() => scene.setPage(asNodeId('b'), { id: 'a' })).toThrow(/page id/);
  expect(() => scene.setPageRun(other, {})).toThrow(/page run/);
  expect(scene.get(run)!.pageRun).toBeDefined();
});

it('resolves a follower chain deeper than the JavaScript call stack', () => {
  const count = 16000;
  const list = Array.from({ length: count }, (_, index) => ({ id: String(index), dependsOn: [String(index + 1)] }));
  expect(followerLandings({ get: () => undefined }, new Map([[String(count), 'paper']]), list).get('0')).toBe('paper');
});

it('retains a high layer when an ancestor and its descendant land separately', () => {
  const scene = createScene<null, string, RectPose>({ systemLayers: [{ id: 'ink' }, { id: 'middle' }, { id: 'high' }] });
  createPageRun(scene, [paper, { ...paper, id: 'b' }, { ...paper, id: 'c' }], { layer: 'ink' });
  scene.setLayer(asNodeId('b'), 'middle');
  const spec = { kind: 'mark' as const, pose, data: null, layer: 'ink' };
  const b = scene.add({ ...spec, parent: asNodeId('b'), layer: 'middle' });
  const c = scene.add({ ...spec, parent: asNodeId('c') });
  const root = scene.add({ ...spec, kind: 'group' });
  const f = scene.add({ ...spec, kind: 'group', parent: root, dependsOn: [b] });
  const g = scene.add({ ...spec, parent: f, layer: 'high', dependsOn: [c] });
  scene.batch('Place artwork', () => placeOnPages(scene, [root]));
  expect(scene.get(g)!.layer).toBe('high');
  expect(scene.get(g)!.parent).toBe('c');
  scene.undo();
  expect(scene.get(g)!.parent).toBe(f);
  expect(scene.get(g)!.layer).toBe('high');
});

it('keeps followers in place when the edit moves none of their sources', () => {
  const scene = makeScene();
  createPageRun(scene, [paper, { ...paper, id: 'b' }]);
  const spec = { kind: 'mark' as const, pose, layer: 'ink', data: null };
  const a = scene.add({ ...spec, parent: asNodeId('a') });
  const b = scene.add({ ...spec, parent: asNodeId('b') });
  const f = scene.add({ ...spec, parent: asNodeId('a'), dependsOn: [a] });
  const g = scene.add({ ...spec, parent: asNodeId('a'), dependsOn: [f] });
  scene.setDependsOn(f, [b]);
  const root = scene.add(spec);
  const homes = rehomedFollowers(scene, new Map([[root, 'b']]));
  expect(homes.has(g)).toBe(false);
});

it('keeps a derivation offset separate from an authored world pose', () => {
  const scene = createScene<null, string, RectPose>({ systemLayers: [{ id: 'ink' }], composition: IDENTITY_POSE_COMPOSITION });
  const run = createPageRun(scene, [paper, { ...paper, id: 'b' }]);
  const spec = { kind: 'mark' as const, pose: { ...pose, x: 160 }, layer: 'ink', parent: asNodeId('b'), data: null };
  const src = scene.add(spec);
  const follower = scene.add({ ...spec, dependsOn: [src], derivePose: (node) => ({ ...node.pose, x: node.pose.x + 5 }) });
  const relative = scene.add({
    ...spec, pose: { ...pose, x: 5 }, dependsOn: [asNodeId('b')],
    derivePose: (node, [page]) => ({ ...node.pose, x: node.pose.x + page!.pose.x }),
  });
  scene.setPageRun(run, { gap: 50 });
  expect(scene.get(follower)!.pose.x).toBe(170);
  expect(scene.get(relative)!.pose.x).toBe(5);
});

it('rebases a derived follower’scene fallback into its page frame', () => {
  const scene = makeScene();
  createPageRun(scene, [paper], { origin: { x: 100, y: 0 } });
  const spec = { kind: 'mark' as const, pose: { ...pose, x: 60 }, layer: 'ink', data: null };
  const src = scene.add({ ...spec, parent: asNodeId('a') });
  const follower = scene.add({ ...spec, pose: { ...pose, x: 160 }, dependsOn: [src], derivePose: (_node, [dep]) => dep!.pose });
  placeOnPages(scene, [follower]);
  expect(scene.get(follower)!.pose.x).toBe(60);
});

it('holds the run’scene artwork in place when its corner shifts', () => {
  const scene = makeScene();
  const run = createPageRun(scene, [paper, { ...paper, id: 'b' }], { gap: -150 });
  const spec = { kind: 'mark' as const, pose, layer: 'ink', data: null };
  const first = scene.add({ ...spec, parent: asNodeId('a') });
  const second = scene.add({ ...spec, parent: asNodeId('b') });
  const connector = scene.add({
    ...spec, pose: { ...pose, x: 120 }, parent: run, dependsOn: [first, second], locked: true,
  });
  const follower = scene.add({
    ...spec, pose: { ...pose, x: 5 }, parent: run, dependsOn: [first, second],
    derivePose: (node, [a]) => ({ ...node.pose, x: node.pose.x + a!.pose.x }),
  });
  const worldX = (id: typeof run) => (composeWorldPose(
    scenePoseAdapter(scene), id, scene.composition.compose as (a: unknown, b: unknown) => unknown,
  ) as RectPose).x;
  expect(worldX(follower)).toBe(5);
  setPages(scene, { pages: [paper, { ...paper, id: 'b' }, { ...paper, id: 'c' }], layout: { gap: -150 } });
  expect(worldX(connector)).toBe(70);
  expect(worldX(follower)).toBe(5);
  expect(scene.get(follower)!.pose.x).toBe(5);
  scene.undo();
  expect(scene.get(connector)!.pose.x).toBe(120);
  expect(worldX(follower)).toBe(5);
});

it('swaps page IDs during spec reconciliation', () => {
  const scene = makeScene();
  const run = asNodeId('run');
  const first = asNodeId('first');
  const second = asNodeId('second');
  const spec = { kind: 'group' as const, layer: 'ink', pose, data: null };
  const previous = [
    { ...spec, id: run, pageRun: {} },
    { ...spec, id: first, parent: run, page: { id: 'a' } },
    { ...spec, id: second, parent: run, page: { id: 'b' } },
  ];
  const next = [
    previous[0]!,
    { ...previous[1]!, page: { id: 'b' } },
    { ...previous[2]!, page: { id: 'a' } },
  ];
  reconcileSpecs(scene, [], previous);
  reconcileSpecs(scene, previous, next);
  expect(pageNodeOf(scene, 'a')).toBe(second);
  expect(pageNodeOf(scene, 'b')).toBe(first);
});

it('retries stated IDs during scene construction', () => {
  const ids = ['stated', 'stated', 'minted'].map(asNodeId);
  const spec = { kind: 'mark' as const, layer: 'ink', pose, data: null };
  const scene = createScene({
    systemLayers: [{ id: 'ink' }],
    generateId: () => ids.shift()!,
    initial: [spec, { ...spec, id: asNodeId('stated') }],
  });
  expect(scene.roots).toEqual(['minted', 'stated']);
});

it('repairs conflicting saved declarations and preserves valid crossed aliases', () => {
  const scene = makeScene();
  const run = createPageRun(scene, [paper, { ...paper, id: 'b' }, { ...paper, id: 'c' }]);
  const other = scene.add({ kind: 'group', layer: 'ink', pose, data: null });
  const saved = scene.toJSON();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const nodes = saved.nodes.map((node) => {
      if (node.id === 'a') return { ...node, page: { id: 'b' } };
      if (node.id === 'b' || node.id === 'c') return { ...node, page: { id: 'a' } };
      if (node.id === other) return { ...node, pageRun: {} };
      return node;
    });
    const loaded = loadScene({ ...saved, nodes }, {});
    expect(pageNodeOf(loaded, 'a')).toBe('b');
    expect(pageNodeOf(loaded, 'b')).toBe('a');
    expect(pageNodeOf(loaded, 'c')).toBe('c');
    expect(loaded.get(run)?.pageRun).toBeDefined();
    expect(loaded.get(other)?.pageRun).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(2);
  } finally {
    warn.mockRestore();
  }
});

it('skips an undo that would restore a conflicting page ID', () => {
  const scene = makeScene();
  createPageRun(scene, [paper, { ...paper, id: 'b' }]);
  const a = asNodeId('a');
  const b = asNodeId('b');
  scene.setPage(a, { id: 'cover' });
  scene.untracked(() => scene.setPage(b, { id: 'a' }));
  scene.undo();
  expect(pageNodeOf(scene, 'cover')).toBe(a);
  expect(pageNodeOf(scene, 'a')).toBe(b);
});
