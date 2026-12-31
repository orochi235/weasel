import { render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import {
  WeaselProvider, createScene, defaultCommitAdapter, type InsertDep, type PresetComponentProps, type RectPose,
} from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { NodeId } from '@weasel-js/routing';
import { useInsertDepSource } from '@weasel-js/editing';
import { BoxInsert } from './BoxInsert';
import { ID, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';

afterEach(() => localStorage.clear());

const sceneOf = () => createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
type StoatScene = ReturnType<typeof sceneOf>;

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

/** A box drawn inside the Work/Done group, between its two boxes. */
const IN_GROUP = { x: 355, y: 50, width: 30, height: 30 };

it('puts a box drawn in the entered group in that group', () => {
  const scene = sceneOf();
  const id = insertOf(scene, ID.group).commit(IN_GROUP, { kind: 'box' })!;
  expect(scene.get(id)).toMatchObject({ parent: ID.group, layer: 'boxes' });
});

it.each([
  ['locked', (scene: StoatScene) => scene.setLayerLocked('boxes', true)],
  ['hidden', (scene: StoatScene) => scene.setLayerVisible('boxes', false)],
] as const)('draws nothing, and records nothing, on a %s boxes layer', (_, shut) => {
  const scene = sceneOf();
  const insert = insertOf(scene);
  shut(scene);
  const count = scene.nodes.size;
  const entries = scene.history.entries().undo.length;
  expect(insert.commit(IN_GROUP, { kind: 'box' })).toBeNull();
  expect(scene.nodes.size).toBe(count);
  expect(scene.history.entries().undo).toHaveLength(entries);
});

it('puts a box drawn on a locked page where it was drawn, on no page, rather than clipped away on the next one', () => {
  const scene = sceneOf();
  scene.setLocked(ID.page1, true);
  const drawn = { x: 40, y: 200, width: 30, height: 30 };
  const id = insertOf(scene).commit(drawn, { kind: 'box' })!;
  expect(scene.get(id)).toMatchObject({ parent: null, pose: drawn });
});
