import { render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import {
  WeaselProvider, defaultCommitAdapter, useDepRegistry, useDepSource, worldPoseOf,
  type InsertDep, type NodeId, type PresetComponentProps,
} from '@weasel-js/core';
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
