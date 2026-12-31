/** `createSceneBooleansAdapter`: Pathfinder results over a scene's leaves — where they go, what they keep, and in
 *  which frame they are stored. */
import { describe, it, expect } from 'vitest';
import { asNodeId, createScene, defaultCommitAdapter, nodeShapesOf, type Scene } from '@weasel-js/core';
import { pathFromD, rectPath, type Path } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { applyBooleanOp } from '../booleans';
import { createSceneBooleansAdapter, createScenePiece, type SceneLeafReads } from './sceneLeaves';

type Data = { path?: Path; fill?: unknown; stroke?: unknown; label?: string; [key: string]: unknown };
type Pose = { x: number; y: number; width: number; height: number };

/** The reads a canvas would hand the adapter: its scene, its selection as operands, and a commit adapter. */
function readsOf(scene: Scene<Data, 'default', Pose>): SceneLeafReads {
  const selection = {
    getSelection: () => [...scene.getSelection()],
    setSelection: (ids: readonly NodeId[]) => scene.setSelection(ids),
  };
  return {
    scene: () => scene as unknown as Scene<unknown, string, unknown>,
    operands: () => ({ get: () => scene.getSelection(), set: (ids) => scene.setSelection([...ids]) }),
    applier: () => ({ applyOps: (ops, label) => { scene.applyBatch(ops, label ?? 'Booleans', defaultCommitAdapter(scene, selection)); } }),
    poseDescriptor: () => undefined,
  };
}

function setup(generateId?: () => NodeId) {
  const scene = createScene<Data, 'default', Pose>({ systemLayers: [{ id: 'default' }], ...(generateId ? { generateId } : {}) });
  const leaf = (id: string, x: number, parent?: string) => scene.add({
    id: asNodeId(id), kind: 'mark', layer: 'default', pose: { x, y: 0, width: 10, height: 10 },
    data: { path: rectPath(0, 0, 10, 10) }, ...(parent ? { parent: asNodeId(parent) } : {}),
  });
  // A top-level node and a container ahead of the one under test, so render
  // order and sibling order disagree about every index inside `g`.
  leaf('top', 100);
  scene.add({ id: asNodeId('g0'), kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} });
  leaf('g0a', 200, 'g0');
  scene.add({ id: asNodeId('g'), kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} });
  leaf('below', 300, 'g');
  leaf('a', 0, 'g');
  leaf('b', 5, 'g');
  leaf('above', 400, 'g');
  return { scene, adapter: createSceneBooleansAdapter(readsOf(scene)) };
}

const children = (scene: Scene<Data, 'default', Pose>, id: string | null) =>
  (id === null ? [...scene.roots] : [...scene.childrenOf(asNodeId(id))]) as string[];

function unite(s: ReturnType<typeof setup>, ids: string[], op: Parameters<typeof applyBooleanOp>[1] = 'union', opts = {}) {
  s.scene.setSelection(ids.map(asNodeId));
  const result = applyBooleanOp(s.adapter, op, opts);
  return result.kind === 'applied' ? result.resultIds : [];
}

describe('createSceneBooleansAdapter', () => {
  it('puts the result of a boolean inside a container in its sources\' slot', () => {
    const s = setup();
    const [id] = unite(s, ['a', 'b']);
    expect(children(s.scene, 'g')).toEqual(['below', id, 'above']);
    expect(children(s.scene, null)).toEqual(['top', 'g0', 'g']);
  });

  it('restores the sources to their slots on undo', () => {
    const s = setup();
    unite(s, ['a', 'b']);
    s.scene.undo();
    expect(children(s.scene, 'g')).toEqual(['below', 'a', 'b', 'above']);
  });

  it('mints ids the scene does not already hold', () => {
    let n = 0;
    const s = setup(() => asNodeId(`n${n++}`));
    s.scene.add({ id: asNodeId('n0'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} });
    n = 0;
    expect(unite(s, ['a', 'b'])).toEqual(['n1']);
  });

  it('keeps a fill of None on the result', () => {
    const s = setup();
    for (const id of ['a', 'b']) {
      s.scene.update(asNodeId(id), { data: { path: rectPath(0, 0, 10, 10), fill: null, stroke: { paint: { color: '#000' }, width: 1 } } });
    }
    const [id] = unite(s, ['a', 'b']);
    expect(s.scene.get(asNodeId(id!))!.data.fill).toBeNull();
  });

  it('paints each cropped piece like the source it was cut from, not like the mask', () => {
    const s = setup();
    s.scene.update(asNodeId('a'), { data: { path: rectPath(0, 0, 10, 10), fill: { paint: { color: '#f00' } } } });
    s.scene.update(asNodeId('b'), { data: { path: rectPath(0, 0, 10, 10), fill: { paint: { color: '#00f' } } } });
    const [id] = unite(s, ['a', 'b'], 'crop');
    expect(s.scene.get(asNodeId(id!))!.data.fill).toEqual({ paint: { color: '#f00' } });
  });

  it('takes its topmost source\'s label and paint, whatever order the sources were selected in', () => {
    const s = setup();
    s.scene.update(asNodeId('a'), { data: { path: rectPath(0, 0, 10, 10), fill: { paint: { color: '#0f0' } }, label: 'under' } });
    s.scene.update(asNodeId('b'), { data: { path: rectPath(0, 0, 10, 10), fill: { paint: { color: '#f00' } }, label: 'over' } });
    const [id] = unite(s, ['b', 'a']);
    expect(s.scene.get(asNodeId(id!))!.data).toMatchObject({ label: 'over', fill: { paint: { color: '#f00' } } });
  });

  it('keeps the label when the topmost source\'s stroke became the result\'s shape', () => {
    const s = setup();
    s.scene.update(asNodeId('b'), {
      data: { path: rectPath(0, 0, 10, 10), fill: null, stroke: { paint: { color: '#f00' }, width: 2 }, label: 'ring' },
    });
    const [id] = unite(s, ['a', 'b'], 'union', { strokes: 'unfilled' });
    const { data } = s.scene.get(asNodeId(id!))!;
    expect(data).toMatchObject({ label: 'ring', fill: { paint: { color: '#f00' } } });
    expect(data.stroke).toBeUndefined();
  });

  it('fills a result in its topmost source\'s stroke paint, and does not stroke it again', () => {
    const s = setup();
    s.scene.add({
      id: asNodeId('line'), kind: 'mark', layer: 'default', parent: asNodeId('g'),
      pose: { x: -5, y: 5, width: 30, height: 0 },
      data: { path: pathFromD('M0 0 L30 0'), stroke: { paint: { color: '#f00' }, width: 4 } },
    });
    const [id] = unite(s, ['a', 'line'], 'union', { strokes: 'unfilled' });
    const made = s.scene.get(asNodeId(id!))!;
    expect(made.data.fill).toEqual({ paint: { color: '#f00' } });
    expect(made.data.stroke).toBeUndefined();
    expect(made.pose).toMatchObject({ x: -5, width: 30 });
  });
});

describe('createSceneBooleansAdapter over an outlined leaf', () => {
  it('offers the custom outline when its content field is called path', () => {
    const { scene, adapter } = setup();
    const path = 'M0 0h10v10z';
    const outlinePath = pathFromD(path);
    nodeShapesOf(scene).register({
      id: 'test:svg-path', matches: (node: { data: unknown }) => (node.data as { path?: unknown }).path === path,
      paint: () => [],
      outline: () => ({ path: () => outlinePath, stroked: false, parts: () => [], load: async () => {} }),
      contentKeys: ['path'],
    });
    scene.update(asNodeId('a'), { data: { path } as unknown as Data });
    expect(adapter.getOutline(asNodeId('a'))?.path()).toBe(outlinePath);
  });

  it('keeps the replacement geometry and paint when source content used their keys', () => {
    const { scene } = setup();
    nodeShapesOf(scene).register({
      id: 'test:content', matches: (node: { data: Data }) => node.data.label === 'custom',
      paint: () => [], contentKeys: ['path', 'fill', 'stroke'],
    }, { priority: 'high' });
    scene.update(asNodeId('a'), { data: { label: 'custom', path: rectPath(0, 0, 10, 10) } });
    const fill = { paint: { color: '#f00' } };
    const piece = createScenePiece(readsOf(scene), rectPath(0, 0, 10, 10), 'a', { paint: { fill } });
    expect(piece.data).toMatchObject({ label: 'custom', path: { kind: 'rect' }, fill });
  });

  it('offers no outline for a locked one, as it offers no path for a locked path leaf', () => {
    const { scene, adapter } = setup();
    nodeShapesOf(scene).register({
      id: 'test:outlined',
      matches: (node: { data: Data }) => node.data.label === 'outlined',
      paint: () => [],
      outline: () => ({ path: () => rectPath(0, 0, 10, 10), fill: true }),
    } as never);
    scene.add({ id: asNodeId('t'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10 }, data: { label: 'outlined' } });
    expect(adapter.getOutline(asNodeId('t'))).toBeDefined();
    scene.setLocked(asNodeId('t'), true);
    expect(adapter.getOutline(asNodeId('t'))).toBeUndefined();
  });
});

describe('createSceneBooleansAdapter across frames', () => {
  // A page: a group whose pose defines its children's frame.
  function paged({ outerX = 105, outerBelow = false } = {}) {
    const scene = createScene<Data, 'default', Pose>({ systemLayers: [{ id: 'default' }] });
    const outer = () => scene.add({
      id: asNodeId('outer'), kind: 'mark', layer: 'default',
      pose: { x: outerX, y: 50, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) },
    });
    if (outerBelow) outer();
    scene.add({ id: asNodeId('page'), kind: 'group', layer: 'default', pose: { x: 100, y: 50, width: 200, height: 200 }, data: {} });
    scene.add({
      id: asNodeId('inner'), kind: 'mark', layer: 'default', parent: asNodeId('page'),
      pose: { x: 0, y: 0, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) },
    });
    if (!outerBelow) outer();
    return { scene, adapter: createSceneBooleansAdapter(readsOf(scene)) };
  }

  it('stores a piece in its destination frame and preserves inherited paint', () => {
    const { scene } = paged();
    const fill = { paint: { color: '#f00' } };
    scene.update(asNodeId('page'), { data: { fill } });
    scene.update(asNodeId('inner'), { data: { path: rectPath(0, 0, 10, 10), fill: 'inherit' } });
    const pose = { x: 60, y: 30, width: 20, height: 20 };
    scene.add({ id: asNodeId('framed'), kind: 'group', layer: 'default', pose, data: { fill: null } });
    scene.add({ id: asNodeId('envelope'), kind: 'group', layer: 'default', pose, data: { fill: null },
      dependsOn: 'children', derivePose: () => pose });
    const path = rectPath(100, 50, 10, 10);
    const piece = (parent: string | null) => createScenePiece(readsOf(scene), path, 'inner', { parent });
    expect.soft(piece(null).pose).toMatchObject({ x: 100, y: 50 });
    expect.soft(piece('framed').pose).toMatchObject({ x: 40, y: 20 });
    expect.soft(piece('envelope').pose).toMatchObject({ x: 100, y: 50 });
    expect(piece('envelope').data.fill).toEqual(fill);
    expect(piece('pending').pose).toMatchObject({ x: 0, y: 0 });
    expect(piece('pending').data.fill).toBe('inherit');
  });

  it('reads a paged operand where the page puts it, and stores the result in its new parent\'s frame', () => {
    const s = paged();
    const ids = unite(s, ['inner', 'outer']);
    expect(ids).toHaveLength(1);
    const made = s.scene.get(asNodeId(ids[0]!))!;
    expect(made.parent ?? null).toBeNull();
    expect(made.pose).toMatchObject({ x: 100, y: 50, width: 15, height: 10 });
  });

  it('stores a result under a page in the page\'s frame', () => {
    const s = paged({ outerX: 95, outerBelow: true });
    const ids = unite(s, ['outer', 'inner'], 'intersect');
    expect(ids).toHaveLength(1);
    const made = s.scene.get(asNodeId(ids[0]!))!;
    expect(made.parent).toBe('page');
    // `inner` (world 100..110) and `outer` (world 95..105) meet over world 100..105: page-local 0..5.
    expect(made.pose).toMatchObject({ x: 0, y: 0, width: 5, height: 10 });
  });
});
