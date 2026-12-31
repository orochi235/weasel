import { render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { WeaselProvider, defaultCommitAdapter, type InsertDep, type PresetComponentProps } from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { NodeId } from '@weasel-js/routing';
import { useInsertDepSource } from '@weasel-js/editing';
import { BoxInsert } from './BoxInsert';
import { createFirstScene } from './document';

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
    insert = { commit: (...args) => deps.get('insert')!.commit(...args), peek: (...args) => deps.get('insert')!.peek?.(...args) ?? null };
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

const IMAGE = { kind: 'image', src: 'data:,' } as const;
const PASTEBOARD = { x: 100, y: 600, width: 40, height: 30 };
const BOX = { x: 351, y: 51, width: 38, height: 38 };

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

it('paints none of a color the style sets to None, and the preference\'s where the style leaves it out', () => {
  const scene = createFirstScene();
  const insert = insertOf(scene);
  const none = insert.commit(BOX, { kind: 'box', style: { fill: null, stroke: null } })!;
  expect(scene.get(none)!.data).toMatchObject({ fill: {}, stroke: { width: 2 } });
  expect(scene.get(none)!.data).not.toHaveProperty('fill.paint');
  expect(scene.get(none)!.data).not.toHaveProperty('stroke.paint');
  const preferred = insert.commit(BOX, { kind: 'box' })!;
  expect(scene.get(preferred)!.data).toMatchObject({ fill: { paint: { color: expect.any(String) } }, stroke: { paint: { color: expect.any(String) } } });
});

it('keeps the minimum size a box was drawn to, and none when it was drawn to none', () => {
  const scene = createFirstScene();
  const insert = insertOf(scene);
  const held = insert.commit(BOX, { kind: 'box', minSize: { width: 60, height: 40 } })!;
  expect(scene.get(held)!.data).toMatchObject({ minSize: { width: 60, height: 40 } });
  const free = insert.commit(BOX, { kind: 'box' })!;
  expect(scene.get(free)!.data).not.toHaveProperty('minSize');
});

it('answers a peek for a box with the box a commit would make, and none while the layer that takes it is locked', () => {
  const scene = createFirstScene();
  const insert = insertOf(scene);
  const ends = { start: { x: BOX.x, y: BOX.y }, end: { x: BOX.x + BOX.width, y: BOX.y + BOX.height } };
  const peeked = insert.peek!(BOX, { kind: 'box', label: 'Note' }, ends)!;
  const id = insert.commit(BOX, { kind: 'box', label: 'Note' }, ends)!;
  expect(peeked).toEqual({ kind: 'mark', parent: scene.get(id)!.parent, layer: 'boxes', pose: scene.get(id)!.pose, data: scene.get(id)!.data });
  // Peeking makes nothing.
  const count = scene.nodes.size;
  insert.peek!(BOX, { kind: 'box' }, ends);
  expect(scene.nodes.size).toBe(count);
  // Locked partway through, as a carry may find it, and unlocked again.
  scene.setLayerLocked('boxes', true);
  expect(insert.peek!(BOX, { kind: 'box' }, ends)).toBeNull();
  expect(insert.peek!(PASTEBOARD, IMAGE)).toBeNull();
  scene.setLayerLocked('boxes', false);
  expect(insert.peek!(BOX, { kind: 'box' }, ends)).not.toBeNull();
});
