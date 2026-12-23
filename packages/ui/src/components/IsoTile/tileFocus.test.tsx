import { act, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { expect, it, vi } from 'vitest';
import { TileShelf, type TileShelfProps } from './TileShelf';
import { TileStacks } from './TileStacks';

const group = (key: string, ...keys: string[]) => ({ key, label: key, items: keys.map((k) => ({ key: k })) });
const shelf = (props: Partial<TileShelfProps>) =>
  <TileShelf aria-label="shelf" onPick={() => {}} groups={[group('one', 'a'), group('two', 'b', 'c')]} {...props} />;
const stacks = (...columns: string[][]) =>
  <TileStacks aria-label="stacks" onPick={() => {}} columns={columns.map((keys) => keys.map((key) => ({ key })))} />;

const cases: [string, ReactElement, ReactElement][] = [
  ['an item is inserted before it in its group', shelf({}), shelf({ groups: [group('one', 'a'), group('two', 'new', 'b', 'c')] })],
  ['an earlier group grows', shelf({}), shelf({ groups: [group('one', 'a', 'new'), group('two', 'b', 'c')] })],
  ['the tiles change width and gap', shelf({}), shelf({ tileWidth: 12, gap: 5 })],
  ['an item is inserted below it in its stack', stacks(['b', 'c'], ['a']), stacks(['new', 'b', 'c'], ['a'])],
];

it('stops tracing a focused tile that can no longer be picked, and traces it again once it can', () => {
  const onTrace = vi.fn();
  const { rerender } = render(shelf({ onTrace }));
  act(() => screen.getByRole('button', { name: 'c' }).focus());
  rerender(shelf({ onTrace, onPick: undefined }));
  expect(onTrace.mock.calls).toEqual([['c'], [null]]);
  rerender(shelf({ onTrace }));
  expect(onTrace.mock.calls).toEqual([['c'], [null], ['c']]);
  act(() => screen.getByRole('button', { name: 'c' }).blur());
  expect(onTrace).toHaveBeenLastCalledWith(null);
});

it.each(cases)('keeps a focused tile focused and traced when %s', (_, before, after) => {
  const { rerender } = render(before);
  const tile = screen.getByRole('button', { name: 'c' });
  act(() => tile.focus());
  rerender(after);
  expect(screen.getByRole('button', { name: 'c' })).toBe(tile);
  expect(document.activeElement).toBe(tile);
  expect(tile.hasAttribute('data-traced')).toBe(true);
});
