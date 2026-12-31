import { asNodeId } from '@weasel-js/core';
import { expect, it } from 'vitest';
import { createMarkStore } from '../records/store';
import type { AnnotationTargetInfo } from '../types';
import { splitMarkId } from './markId';

function storeOn(content: { width: number; height: number }) {
  const targets: AnnotationTargetInfo[] = [{ id: 't', content }];
  return createMarkStore({ targets: () => targets });
}

const nodeOf = (store: ReturnType<typeof storeOn>, id: string) =>
  store.openScene('t').get(asNodeId(splitMarkId(id)?.node ?? ''));

it("keeps a long mark's vertices where they were placed, rounding only what a read reports", () => {
  const store = storeOn({ width: 60_000, height: 100 });
  const id = store.add({
    target: 't',
    kind: 'stroke',
    frac: { x: 0, y: 0, width: 1, height: 1 },
    points: [
      { x: 0, y: 0 },
      { x: 12_345 / 60_000, y: 0.5 },
      { x: 1, y: 1 },
    ],
  });
  const shape = nodeOf(store, id)?.data.shape ?? [];
  expect((shape[1]?.x ?? 0) * 60_000).toBeCloseTo(12_345, 6);
  expect(store.get(id)?.points?.[1]?.x).toBe(0.2058);
});

it("keeps a mark's rotation when its bounds move", () => {
  const store = storeOn({ width: 200, height: 100 });
  const id = store.add({
    target: 't',
    kind: 'rect',
    frac: { x: 0, y: 0, width: 0.1, height: 0.1 },
  });
  const scene = store.openScene('t');
  const node = asNodeId(splitMarkId(id)?.node ?? '');
  scene.setPose(node, { x: 0, y: 0, width: 20, height: 10, rotation: 0.5 } as never);
  store.update(id, { frac: { x: 0.5, y: 0.5, width: 0.1, height: 0.1 } });
  expect(scene.get(node)?.pose).toMatchObject({ x: 100, y: 50, rotation: 0.5 });
});

it('keeps a point zero-size at its first point when updated with several', () => {
  const store = storeOn({ width: 100, height: 100 });
  const id = store.add({
    target: 't',
    kind: 'point',
    frac: { x: 0.2, y: 0.2, width: 0.3, height: 0.3 },
  });
  expect(store.get(id)?.frac).toEqual({ x: 0.2, y: 0.2, width: 0, height: 0 });
  store.update(id, {
    points: [
      { x: 0.1, y: 0.4 },
      { x: 0.5, y: 0.5 },
    ],
  });
  expect(store.get(id)?.frac).toEqual({ x: 0.1, y: 0.4, width: 0, height: 0 });
});

it('leaves an undo burst open across an update that changes nothing', () => {
  const store = storeOn({ width: 100, height: 100 });
  const id = store.add({
    target: 't',
    kind: 'rect',
    frac: { x: 0, y: 0, width: 0.1, height: 0.1 },
  });
  store.update(id, { width: 2 }, { coalesceKey: 'a' });
  store.update(id, {}, { coalesceKey: 'b' });
  store.update(id, { width: 3 }, { coalesceKey: 'a' });
  store.undo();
  expect(store.get(id)?.width).toBeUndefined();
});
