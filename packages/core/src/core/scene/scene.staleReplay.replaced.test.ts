/**
 * Undo and redo skip an op of a node or layer that an untracked edit replaced under the same id, in the scene that
 * recorded it and in one reopened from a save, and still run one of a node that left and came back.
 */
import { describe, expect, it } from 'vitest';
import type { SerializedHistory, SerializedOp } from '@weasel-js/history';
import { reconcileShape } from './nodeFields/specShape';
import { createScene } from './scene';
import { asNodeId, type AddNodeSpec, type Scene } from './types';

const POSE = { x: 0, y: 0, width: 10, height: 10 };
const A = asNodeId('a');
const G = asNodeId('g');
const H = asNodeId('h');

type S = Scene<{ label: string }, string>;

function empty(coalesceWindowMs = 0): S {
  return createScene<{ label: string }, string>({ systemLayers: [{ id: 'default' }], coalesceWindowMs }) as S;
}

const spec = (id: string, label = id, kind: 'mark' | 'group' = 'mark') =>
  ({ id: asNodeId(id), kind, layer: 'default', pose: { ...POSE }, data: { label } });

function reopened(scene: S): S {
  const doc = JSON.parse(JSON.stringify(scene.toJSON())) as ReturnType<S['toJSON']>;
  const history = JSON.parse(JSON.stringify(scene.serializeHistory())) as SerializedHistory;
  const next = empty();
  next.loadState(doc);
  next.restoreHistory(history);
  return next;
}

const replaceNode = (scene: S) => scene.untracked(() => {
  scene.remove(A);
  scene.add({ ...spec('a', 'replacement'), pose: { ...POSE, x: 99 } });
});
const replaceLayer = (scene: S) => scene.untracked(() => {
  scene.removeLayer('L');
  scene.addLayer({ id: 'L', name: 'replacement' });
});

/** The scene that recorded the edits; one reopened after the replacement; one reopened before it. */
const WAYS: readonly [string, (edited: S, replace: (s: S) => void) => S][] = [
  ['live', (scene, replace) => { replace(scene); return scene; }],
  ['saved after the replacement', (scene, replace) => { replace(scene); return reopened(scene); }],
  ['saved before the replacement', (scene, replace) => { const next = reopened(scene); replace(next); return next; }],
];

describe.each(WAYS)('an edit of a node since replaced, %s', (_way, through) => {
  const edits: [string, (s: S) => void][] = [
    ['pose', (s) => s.setPose(A, { ...POSE, x: 5 })],
    ['data', (s) => s.update(A, { data: { label: 'edited' } })],
    ['hidden', (s) => s.setHidden(A, true)],
    ['lod', (s) => s.setLod(A, [{ as: 'box', fromPx: 4 }])],
    ['dependsOn', (s) => s.setDependsOn(A, [G])],
    ['layer', (s) => s.setLayer(A, 'L')],
    ['parent', (s) => s.move(A, G)],
  ];
  it.each(edits)('leaves the replacement as it is on undo and redo: %s', (_name, edit) => {
    const first = empty();
    first.untracked(() => {
      first.addLayer({ id: 'L', name: 'L' });
      first.add(spec('g', 'g', 'group'));
      first.add(spec('a'));
    });
    edit(first);
    const scene = through(first, replaceNode);
    const held = scene.toJSON();
    expect(scene.undo()).toBe(true);
    expect(scene.toJSON()).toEqual(held);
    expect(scene.redo()).toBe(true);
    expect(scene.toJSON()).toEqual(held);
  });

  it('does not reparent a replacement put at the root', () => {
    const first = empty();
    first.add(spec('g', 'g', 'group'));
    first.add(spec('h', 'h', 'group'));
    first.add({ ...spec('a'), parent: G });
    first.move(A, H);
    const scene = through(first, replaceNode);
    scene.undo();
    expect(scene.get(A)!.parent).toBeNull();
  });
});

describe.each(WAYS)('an edit of a layer since replaced, %s', (_way, through) => {
  const edits: [string, (s: S) => void][] = [
    ['name', (s) => s.renameLayer('L', 'renamed')],
    ['visible', (s) => s.setLayerVisible('L', false)],
    ['locked', (s) => s.setLayerLocked('L', true)],
    ['parallax', (s) => s.setLayerParallax('L', { pan: 0.5 })],
    ['place', (s) => s.moveLayer('L', 0)],
    ['removal, undone', (s) => { s.removeLayer('L'); s.undo(); }],
  ];
  it.each(edits)('leaves the replacement as it is on undo and redo: %s', (_name, edit) => {
    const first = empty();
    first.untracked(() => first.addLayer({ id: 'L', name: 'L' }));
    edit(first);
    const scene = through(first, replaceLayer);
    const held = scene.toJSON();
    for (const step of ['undo', 'redo', 'undo'] as const) {
      scene[step]();
      expect(scene.toJSON()).toEqual(held);
    }
  });

  it('does not take the replacement out for the add of the one before it', () => {
    const first = empty();
    first.addLayer({ id: 'L', name: 'L' });
    const scene = through(first, replaceLayer);
    const held = scene.toJSON();
    expect(scene.undo()).toBe(true);
    expect(scene.toJSON()).toEqual(held);
  });
});

describe('an edit of a node or layer that left and came back', () => {
  it.each([['live', (s: S) => s], ['reopened', reopened]] as const)('is undone and redone, %s', (_way, open) => {
    const first = empty();
    first.addLayer({ id: 'L', name: 'L' });
    first.renameLayer('L', 'M');
    first.add(spec('a'));
    first.setPose(A, { ...POSE, x: 5 });
    first.remove(A);
    first.removeLayer('L');
    const scene = open(first);
    for (let turn = 0; turn < 2; turn++) {
      while (scene.undo());
      expect(scene.nodes.size).toBe(0);
      expect(scene.layers).toHaveLength(1);
      for (let i = 0; i < 4; i++) scene.redo();
      expect(scene.get(A)!.pose.x).toBe(5);
      expect(scene.layers[1]).toMatchObject({ name: 'M' });
      while (scene.redo());
      scene.undo();
      scene.undo();
      expect(scene.get(A)!.pose.x).toBe(5);
    }
  });

  it('is redone when only edits followed the add', () => {
    const scene = empty();
    scene.add(spec('a'));
    scene.setPose(A, { ...POSE, x: 5 });
    scene.undo();
    scene.undo();
    scene.redo();
    scene.redo();
    expect(scene.get(A)!.pose.x).toBe(5);
  });

  it('is undone after a peer took back its add of the node and made it again', () => {
    const scene = empty();
    const peer = empty();
    peer.history.observe((step) => {
      const ops = step.entries.flatMap((e) => e.applied.map((op) => JSON.parse(JSON.stringify({ name: op.name, args: op.args })) as SerializedOp));
      scene.replay(ops);
    });
    peer.add(spec('a'));
    scene.setPose(A, { ...POSE, x: 5 });
    peer.undo();
    expect(scene.get(A)).toBeUndefined();
    peer.redo();
    scene.setPose(A, { ...POSE, x: 6 });
    scene.undo();
    scene.undo();
    expect(scene.get(A)!.pose.x).toBe(0);
  });
});

describe('edits of two nodes that held one id in turn, inside the coalescing window', () => {
  it('stay entries of their own, so undo takes back the second node\'s and skips the first\'s', () => {
    const scene = empty(60_000);
    scene.untracked(() => scene.add(spec('a')));
    scene.setPose(A, { ...POSE, x: 5 });
    replaceNode(scene);
    scene.setPose(A, { ...POSE, x: 100 });
    scene.setPose(A, { ...POSE, x: 101 });
    expect(scene.history.undoDepth()).toBe(2);
    scene.undo();
    expect(scene.get(A)!.pose.x).toBe(99);
    scene.undo();
    expect(scene.get(A)!.pose.x).toBe(99);
  });
});

it('walks past a change of shape to a node an untracked edit removed', () => {
  const scene = empty();
  const before = spec('a') as AddNodeSpec<{ label: string }, string, typeof POSE>;
  scene.add(before);
  reconcileShape(scene as never, scene.get(A)! as never, before as never, { ...before, pickable: false } as never);
  scene.untracked(() => scene.remove(A));
  expect(scene.undo()).toBe(true);
  expect(scene.undo()).toBe(true);
  expect(scene.canUndo()).toBe(false);
});
