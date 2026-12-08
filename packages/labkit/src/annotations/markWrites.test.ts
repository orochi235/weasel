import { asNodeId } from '@weasel-js/core';
import { expect, it } from 'vitest';
import { splitMarkId } from './markId';
import { createMarkStore } from './store';
import type { AnnotationTargetInfo } from './types';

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
