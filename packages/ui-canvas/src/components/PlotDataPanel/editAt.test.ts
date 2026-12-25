import { expect, it } from 'vitest';
import { inTable, type PlotEditAt } from './editAt';

it('places an edit in its table by key path and scope, so sibling tables sharing a scope stay apart', () => {
  const at: PlotEditAt = { kind: 'cell', tables: ['sections', 'tasks'], scope: [1], row: 0, column: 'name' };
  expect(inTable(at, ['sections', 'tasks'], [1])).toBe(true);
  expect(inTable(at, ['sections', 'tags'], [1])).toBe(false);
  expect(inTable(at, ['sections', 'tasks'], [0])).toBe(false);
  expect(inTable(at, ['sections'], [])).toBe(false);
  expect(inTable({ kind: 'rows', tables: ['slices'], scope: [], action: 'remove' }, ['slices'], [])).toBe(true);
  expect(inTable({ kind: 'field', key: 'title' }, [], [])).toBe(false);
});
