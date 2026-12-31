import { render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import {
  WeaselProvider, defaultCommitAdapter, worldPoseOf, type InsertDep, type PresetComponentProps,
} from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { NodeId } from '@weasel-js/routing';
import { useInsertDepSource } from '@weasel-js/editing';
import { BoxInsert } from './BoxInsert';
import { ID, createFirstScene } from './document';

type StoatScene = ReturnType<typeof createFirstScene>;

afterEach(() => localStorage.clear());

/** The `insert` dep of a canvas over `scene`: the kit's, covered by Stoat's. `into` is the group it has entered. */
function insertOf(scene: StoatScene, into: NodeId | null = null): InsertDep {
  const erased = scene as unknown as PresetComponentProps['scene'];
  let insert: InsertDep | undefined;
  function Kit() {
    useInsertDepSource(erased, { applyOps: (ops, label) => { erased.applyBatch(ops, label ?? 'Insert', defaultCommitAdapter(erased)); } });
    useDepSource('insertInto', () => ({ get: () => into }));
    return null;
  }
  function Read() {
    const deps = useDepRegistry();
    insert = { commit: (...args) => deps.get('insert')!.commit(...args) };
    return null;
  }
  render(
    <WeaselProvider>
      <Kit />
      <BoxInsert {...({ scene: erased } as PresetComponentProps)} />
      <Read />
    </WeaselProvider>,
  );
  return insert!;
}

it('puts a box drawn inside the entered group in the group, where it was drawn', () => {
  const scene = createFirstScene();
  const id = insertOf(scene, ID.group).commit({ x: 351, y: 51, width: 38, height: 38 }, { kind: 'box' })!;
  expect(scene.get(id)!.parent).toBe(ID.group);
  expect(worldPoseOf(scene, id)).toMatchObject({ x: 351, y: 51, width: 38, height: 38 });
});

const IMAGE = { kind: 'image', src: 'data:,' } as const;
const PASTEBOARD = { x: 100, y: 600, width: 40, height: 30 };

it('puts an image dropped off every page on the boxes layer with the backdrop unlocked, as one undo entry', () => {
  const scene = createFirstScene();
  scene.setLayerLocked('backdrop', false);
  const before = scene.history.entries().undo.length;
  const id = insertOf(scene).commit(PASTEBOARD, IMAGE)!;
  expect(scene.get(id)).toMatchObject({ parent: null, layer: 'boxes' });
  expect(scene.history.entries().undo).toHaveLength(before + 1);
  scene.undo();
  expect(scene.get(id)).toBeUndefined();
});

it('leaves an image dropped on a page on that page', () => {
  const scene = createFirstScene();
  const id = insertOf(scene).commit({ x: 40, y: 200, width: 40, height: 30 }, IMAGE)!;
  expect(scene.get(id)).toMatchObject({ parent: ID.page1, layer: 'boxes' });
});

it.each([['an image', IMAGE], ['a box', { kind: 'box' }]] as const)(
  'inserts nothing for %s while the boxes layer is locked', (_, extras) => {
    const scene = createFirstScene();
    scene.setLayerLocked('backdrop', false);
    scene.setLayerLocked('boxes', true);
    const count = scene.nodes.size;
    expect(insertOf(scene).commit(PASTEBOARD, extras)).toBeNull();
    expect(scene.nodes.size).toBe(count);
  },
);

it.each([['an image', IMAGE], ['a box', { kind: 'box' }]] as const)(
  'inserts nothing for %s while the boxes layer is hidden', (_, extras) => {
    const scene = createFirstScene();
    scene.setLayerLocked('backdrop', false);
    scene.setLayerVisible('boxes', false);
    const count = scene.nodes.size;
    const before = scene.history.entries().undo.length;
    expect(insertOf(scene).commit(PASTEBOARD, extras)).toBeNull();
    expect(scene.nodes.size).toBe(count);
    expect(scene.history.entries().undo).toHaveLength(before);
  },
);

it.each([
  ['no height', { x: 40, y: 200, width: 60, height: 0 }],
  ['no width', { x: 40, y: 200, width: 0, height: 60 }],
])('makes no box from a drag with %s, and records nothing', (_, bounds) => {
  const scene = createFirstScene();
  const count = scene.nodes.size;
  const before = scene.history.entries().undo.length;
  const ends = { start: { x: bounds.x, y: bounds.y }, end: { x: bounds.x + bounds.width, y: bounds.y + bounds.height } };
  expect(insertOf(scene).commit(bounds, { kind: 'box' }, ends)).toBeNull();
  expect(scene.nodes.size).toBe(count);
  expect(scene.history.entries().undo).toHaveLength(before);
});

const DRAWN = { x: 351, y: 51, width: 38, height: 38 };
const DRAWN_ENDS = { start: { x: 351, y: 51 }, end: { x: 389, y: 89 } };

it('lands a replayed box in the parent its first commit chose, whatever group the canvas has entered since', () => {
  const scene = createFirstScene();
  const id = insertOf(scene, null).commit(DRAWN, { kind: 'box' }, { ...DRAWN_ENDS, parent: ID.group })!;
  expect(scene.get(id)!.parent).toBe(ID.group);
  expect(worldPoseOf(scene, id)).toMatchObject(DRAWN);
});

it('declines a replay whose parent is gone, rather than land it elsewhere', () => {
  const scene = createFirstScene();
  const count = scene.nodes.size;
  expect(insertOf(scene, null).commit(DRAWN, { kind: 'box' }, { ...DRAWN_ENDS, parent: 'gone' })).toBeNull();
  expect(scene.nodes.size).toBe(count);
});

it('paints no fill or stroke where the insert style names none', () => {
  const scene = createFirstScene();
  const id = insertOf(scene).commit(DRAWN, { kind: 'box', style: { fill: null, stroke: null } }, DRAWN_ENDS)!;
  const data = scene.get(id)!.data as { fill: { paint?: unknown }; stroke: { paint?: unknown; width?: unknown } };
  expect(data.fill.paint).toBeUndefined();
  expect(data.stroke.paint).toBeUndefined();
  expect(data.stroke.width).toBe(2);
});
