import { render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { WeaselProvider, defaultCommitAdapter, type InsertDep, type PresetComponentProps } from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { NodeId } from '@weasel-js/routing';
import { useInsertDepSource } from '@weasel-js/editing';
import { BoxInsert } from './BoxInsert';
import { createScene } from '@weasel-js/core';
import { ID, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';

type StoatScene = ReturnType<typeof createScene<StoatData, StoatLayer>>;
const createFirstScene = () => createScene<StoatData, StoatLayer>(STOAT_SCENE);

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

/** A box drawn inside the group's frame, which sits at (210, 30) on the first page, clear of its members. */
const IN_GROUP = { x: 450, y: 90, width: 20, height: 20 };

it('puts a box drawn in an entered group inside that group, posed in its frame', () => {
  const scene = createFirstScene();
  const id = insertOf(scene, ID.group).commit(IN_GROUP, { kind: 'box' })!;
  expect(scene.get(id)).toMatchObject({ parent: ID.group, pose: { x: 240, y: 60, width: 20, height: 20 } });
  expect(scene.get(scene.childrenOf(id)[0]!)).toMatchObject({ pose: { x: 0, y: 0, width: 20, height: 20 } });
});

it('puts a box drawn with no group entered on the page under it', () => {
  const scene = createFirstScene();
  const id = insertOf(scene).commit(IN_GROUP, { kind: 'box' })!;
  expect(scene.get(id)).toMatchObject({ parent: ID.page1 });
});

it('inserts no box while the boxes layer is locked', () => {
  const scene = createFirstScene();
  scene.setLayerLocked('boxes', true);
  const count = scene.nodes.size;
  expect(insertOf(scene).commit(IN_GROUP, { kind: 'box' })).toBeNull();
  expect(scene.nodes.size).toBe(count);
});

it("paints none of a color the style sets to None, and the preference's where the style leaves it out", () => {
  const scene = createFirstScene();
  const insert = insertOf(scene);
  const none = insert.commit(IN_GROUP, { kind: 'box', style: { fill: null, stroke: null } })!;
  expect(scene.get(none)!.data).toMatchObject({ fill: {}, stroke: { width: 2 } });
  expect(scene.get(none)!.data).not.toHaveProperty('fill.paint');
  expect(scene.get(none)!.data).not.toHaveProperty('stroke.paint');
  const preferred = insert.commit(IN_GROUP, { kind: 'box' })!;
  expect(scene.get(preferred)!.data).toMatchObject({ fill: { paint: { color: expect.any(String) } }, stroke: { paint: { color: expect.any(String) } } });
});

it('keeps the minimum size a box was drawn to, and none when it was drawn to none', () => {
  const scene = createFirstScene();
  const insert = insertOf(scene);
  const held = insert.commit(IN_GROUP, { kind: 'box', minSize: { width: 60, height: 40 } })!;
  expect(scene.get(held)!.data).toMatchObject({ minSize: { width: 60, height: 40 } });
  const free = insert.commit(IN_GROUP, { kind: 'box' })!;
  expect(scene.get(free)!.data).not.toHaveProperty('minSize');
});
