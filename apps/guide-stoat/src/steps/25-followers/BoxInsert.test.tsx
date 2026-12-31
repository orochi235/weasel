import { render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import {
  WeaselProvider, createScene, defaultCommitAdapter, worldPoseOf, type InsertDep, type InsertEnds,
  type PresetComponentProps,
} from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { NodeId } from '@weasel-js/routing';
import { useInsertDepSource } from '@weasel-js/editing';
import { BoxInsert } from './BoxInsert';
import { ID, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';

const sceneOf = () => createScene<StoatData, StoatLayer>(STOAT_SCENE);
type StoatScene = ReturnType<typeof sceneOf>;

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

/** A drag inside the group, in world coordinates, and the ends a gesture gives it. */
function insideGroup(scene: StoatScene, size = { width: 40, height: 30 }) {
  const group = worldPoseOf(scene, ID.group)!;
  const start = { x: group.x + 140, y: group.y + 20 };
  const bounds = { ...start, ...size };
  const ends: InsertEnds = { start, end: { x: start.x + size.width, y: start.y + size.height } };
  return { bounds, ends };
}

const undoLabels = (scene: StoatScene) => scene.history.entries().undo.map((e) => e.label);

it('puts a box drawn in an entered group in that group', () => {
  const scene = sceneOf();
  const { bounds, ends } = insideGroup(scene);
  const id = insertOf(scene, ID.group).commit(bounds, { kind: 'box' }, ends)!;
  expect(scene.get(id)?.parent).toBe(ID.group);
  expect(worldPoseOf(scene, id)).toMatchObject(bounds);
});

it('keeps the parent a replay pins after the group is left, and lands nothing where that parent is gone', () => {
  const scene = sceneOf();
  const { bounds, ends } = insideGroup(scene);
  const id = insertOf(scene, null).commit(bounds, { kind: 'box', label: 'Edited' }, { ...ends, parent: ID.group })!;
  expect(scene.get(id)?.parent).toBe(ID.group);
  scene.remove(ID.group);
  const count = scene.nodes.size;
  expect(insertOf(scene, null).commit(bounds, { kind: 'box' }, { ...ends, parent: ID.group })).toBeNull();
  expect(scene.nodes.size).toBe(count);
});

it.each([
  ['a level drag', { width: 40, height: 0 }, () => {}],
  ['a vertical drag', { width: 0, height: 30 }, () => {}],
  ['a locked layer', { width: 40, height: 30 }, (scene: StoatScene) => scene.setLayerLocked('boxes', true)],
  ['a hidden layer', { width: 40, height: 30 }, (scene: StoatScene) => scene.setLayerVisible('boxes', false)],
])('makes no box and no history entry for %s', (_what, size, change) => {
  const scene = sceneOf();
  change(scene);
  scene.history.clear();
  const { bounds, ends } = insideGroup(scene, size);
  const count = scene.nodes.size;
  expect(insertOf(scene).commit(bounds, { kind: 'box' }, ends)).toBeNull();
  expect(scene.nodes.size).toBe(count);
  expect(undoLabels(scene)).toEqual([]);
});
