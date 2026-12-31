import { render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import {
  WeaselProvider, createScene, defaultCommitAdapter, type InsertDep, type PresetComponentProps,
} from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import { useInsertDepSource } from '@weasel-js/editing';
import { BoxInsert } from './BoxInsert';
import { STOAT_SCENE } from '../27-clipboard/document';
import type { StoatData, StoatLayer } from '../27-clipboard/model';

afterEach(() => localStorage.clear());

/** The `insert` dep of a canvas over a fresh Stoat document: the kit's, covered by Stoat's. */
function insertOf() {
  const scene = createScene<StoatData, StoatLayer>(STOAT_SCENE);
  const erased = scene as unknown as PresetComponentProps['scene'];
  let insert: InsertDep | undefined;
  function Kit() {
    useInsertDepSource(erased, { applyOps: (ops, label) => { erased.applyBatch(ops, label ?? 'Insert', defaultCommitAdapter(erased)); } });
    useDepSource('insertInto', () => ({ get: () => null }));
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
  return { scene, insert: insert! };
}

const BOX = { x: 351, y: 51, width: 38, height: 38 };

it("paints none of a color the style sets to None, and the preference's where the style leaves it out", () => {
  const { scene, insert } = insertOf();
  const none = insert.commit(BOX, { kind: 'box', style: { fill: null, stroke: null } })!;
  expect(scene.get(none)!.data).toMatchObject({ fill: {}, stroke: { width: 2 } });
  expect(scene.get(none)!.data).not.toHaveProperty('fill.paint');
  expect(scene.get(none)!.data).not.toHaveProperty('stroke.paint');
  const outline = insert.commit(BOX, { kind: 'box', style: { fill: null } })!;
  expect(scene.get(outline)!.data).not.toHaveProperty('fill.paint');
  expect(scene.get(outline)!.data).toMatchObject({ stroke: { paint: { color: expect.any(String) } } });
  const preferred = insert.commit(BOX, { kind: 'box' })!;
  expect(scene.get(preferred)!.data).toMatchObject({
    fill: { paint: { color: expect.any(String) } }, stroke: { paint: { color: expect.any(String) } },
  });
});

it('keeps the minimum size a box was drawn to, and none when it was drawn to none', () => {
  const { scene, insert } = insertOf();
  const held = insert.commit(BOX, { kind: 'box', minSize: { width: 60, height: 40 } })!;
  expect(scene.get(held)!.data).toMatchObject({ minSize: { width: 60, height: 40 } });
  const free = insert.commit(BOX, { kind: 'box' })!;
  expect(scene.get(free)!.data).not.toHaveProperty('minSize');
});
