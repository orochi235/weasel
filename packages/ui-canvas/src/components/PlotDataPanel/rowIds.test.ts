import { expect, it } from 'vitest';
import { insertedAt, movedTo, removedAt, reconcileRows } from './rowIds';

const fresh = () => 'n';

it('shifts ids as an insert, a removal and a move shift the items', () => {
  expect(insertedAt(1)(['a', 'b'], fresh)).toEqual(['a', 'n', 'b']);
  expect(removedAt(0)(['a', 'b', 'c'], fresh)).toEqual(['b', 'c']);
  expect(movedTo(0, 2)(['a', 'b', 'c'], fresh)).toEqual(['b', 'c', 'a']);
  expect(movedTo(2, 0)(['a', 'b', 'c'], fresh)).toEqual(['c', 'a', 'b']);
});

it('uses the tracked shift to distinguish identical rows', () => {
  const row = { key: undefined, content: 'same' };
  const previous = [{ ...row, id: 'a' }, { ...row, id: 'b' }];
  expect(reconcileRows(previous, [row, row], fresh, movedTo(0, 1)).map(({ id }) => id)).toEqual(['b', 'a']);
  expect(reconcileRows(previous, [row], fresh, removedAt(0)).map(({ id }) => id)).toEqual(['b']);
  expect(reconcileRows(previous, [row, row, row], fresh, insertedAt(1)).map(({ id }) => id)).toEqual(['a', 'n', 'b']);
});
