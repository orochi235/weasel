import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TileItem } from './IsoTile';
import { TileStacks, type TileStacksProps } from './TileStacks';
import { outlineOf } from './isoGeometry';
import { defaultTicksFor, stacksLayoutFor } from './tileStacksLayout';

const COLUMNS: TileItem[][] = [
  [{ key: 'a', tone: 'new', title: 'a first' }, { key: 'b', tone: 'new' }],
  [],
  [{ key: 'a', tone: 'again', title: 'a again' }],
];
const SIZES = { pitch: 38, tileWidth: 28, tileHeight: 7, depth: 8, trailingWidth: 0 };

const draw = (props: Partial<TileStacksProps> = {}) => render(<TileStacks aria-label="Passes" columns={COLUMNS} {...props} />);
const tiles = (root: HTMLElement) => [...root.querySelectorAll<SVGGElement>('svg > g')];
const traced = (root: HTMLElement) => tiles(root).map((g) => g.hasAttribute('data-traced'));

describe('stacksLayoutFor', () => {
  it('stacks each column bottom to top from the baseline, one pitch apart', () => {
    const layout = stacksLayoutFor(COLUMNS, 3, SIZES);
    expect(layout.base).toBe(8 + 2 * 7 + 2);
    expect(layout.tiles.map((t) => [t.item.key, t.column, t.level, t.x, t.y])).toEqual([
      ['a', 1, 0, 0, 17], ['b', 1, 1, 0, 10], ['a', 3, 0, 76, 17],
    ]);
    expect(layout.empties).toEqual([{ column: 2, x: 38 }]);
  });

  it('spans the axis past the last column, and widens for a trailing label', () => {
    expect(stacksLayoutFor(COLUMNS, 10, SIZES).width).toBe(380);
    expect(stacksLayoutFor(COLUMNS, 3, { ...SIZES, trailingWidth: 120 }).width).toBe(3 * 38 + 6 + 120);
  });

  it('makes room for tiles wider than the pitch, past the last column and before the trailing label', () => {
    const wide = { ...SIZES, tileWidth: 40 };
    expect(stacksLayoutFor(COLUMNS, 3, wide).width).toBe(2 * 38 + 48);
    expect(stacksLayoutFor(COLUMNS, 3, { ...wide, trailingWidth: 120 }).trailingX).toBe(2 * 38 + 48 + 6);
  });

  it('keeps a column\'s width with no columns, so the chart keeps its height', () => {
    expect(stacksLayoutFor([], 0, SIZES).width).toBe(38);
  });

  it('labels the first column and every fifth', () => {
    expect(defaultTicksFor(3)).toEqual([1]);
    expect(defaultTicksFor(12)).toEqual([1, 5, 10]);
  });
});

describe('TileStacks', () => {
  it('draws a tile per item and names the chart', () => {
    const { container } = draw();
    expect(screen.getByRole('img', { name: 'Passes' })).toBeInTheDocument();
    expect(tiles(container)).toHaveLength(3);
    expect(tiles(container)[0]!.classList.contains('new')).toBe(true);
    expect(tiles(container)[0]!.querySelector('title')?.textContent).toBe('a first');
  });

  it('becomes a group of tile buttons when tiles can be picked, tracing the focused one', () => {
    const pick = vi.fn();
    const trace = vi.fn();
    draw({ onPick: pick, onTrace: trace });
    expect(screen.getByRole('group', { name: 'Passes' })).toBeInTheDocument();
    const first = screen.getByRole('button', { name: 'a first' });
    fireEvent.focus(first);
    fireEvent.keyDown(first, { key: 'Enter' });
    expect(trace).toHaveBeenCalledWith('a');
    expect(pick).toHaveBeenCalledWith('a');
  });

  it('patches an empty column unless told not to, with its hover text', () => {
    const { container } = draw({ emptyTitle: (c) => `column ${c} empty` });
    expect(container.querySelectorAll('svg > polygon')).toHaveLength(1);
    expect(container.querySelector('svg > polygon title')?.textContent).toBe('column 2 empty');
    expect(draw({ showEmpty: false }).container.querySelectorAll('svg > polygon')).toHaveLength(0);
  });

  it('labels the ticks it is given, and a trailing label', () => {
    draw({ ticks: [1, 3], trailing: '≈ 35 not found yet' });
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('≈ 35 not found yet')).toBeInTheDocument();
  });

  it('leaves out a given tick that is off the axis', () => {
    const ticksOf = (props: Partial<TileStacksProps>) => [...draw({ ticks: [0, 1, 5, 10], ...props }).container.querySelectorAll('text')].map((t) => t.textContent);
    expect(ticksOf({})).toEqual(['1']);
    expect(ticksOf({ span: 5 })).toEqual(['1', '5']);
  });

  it('labels a tick given twice once, and keeps one label per tick when they change', () => {
    const labels = (root: HTMLElement) => [...root.querySelectorAll('text')].map((t) => t.textContent);
    const { container, rerender } = draw({ ticks: [1, 5, 10, 5], span: 10 });
    expect(labels(container)).toEqual(['1', '5', '10']);
    rerender(<TileStacks aria-label="Passes" columns={COLUMNS} span={10} ticks={[1, 2, 2, 3]} />);
    expect(labels(container)).toEqual(['1', '2', '3']);
    rerender(<TileStacks aria-label="Passes" columns={COLUMNS} span={10} ticks={[3, 1]} />);
    expect(labels(container)).toEqual(['3', '1']);
  });

  it('traces a hovered key across every column on its own, and clears it on leave', () => {
    const onTrace = vi.fn();
    const { container } = draw({ onTrace });
    fireEvent.pointerEnter(tiles(container)[2]!);
    expect(traced(container)).toEqual([true, false, true]);
    expect(container.querySelector('svg')!.getAttribute('class')).toMatch(/tracing/);
    fireEvent.pointerLeave(tiles(container)[2]!);
    expect(traced(container)).toEqual([false, false, false]);
    expect(onTrace.mock.calls).toEqual([['a'], [null]]);
  });

  it('outlines every tile carrying the traced key after every tile, so a stack above covers none of it', () => {
    const { container } = draw({ traced: 'a' });
    const outlines = [...container.querySelectorAll('svg > polygon[class*="outline"]')];
    expect(outlines.map((p) => p.getAttribute('points'))).toEqual(
      [0, 76].map((x) => outlineOf({ x, y: 17, width: 28, height: 7, depth: 8 })),
    );
    expect(outlines[0]!.compareDocumentPosition(tiles(container).at(-1)!) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  it('falls back to the focused tile\'s key when a hover ends', () => {
    const onTrace = vi.fn();
    const { container } = draw({ onPick: vi.fn(), onTrace });
    fireEvent.focus(tiles(container)[0]!);
    fireEvent.pointerEnter(tiles(container)[1]!);
    fireEvent.pointerLeave(tiles(container)[1]!);
    expect(traced(container)).toEqual([true, false, true]);
    fireEvent.blur(tiles(container)[0]!);
    expect(onTrace.mock.calls).toEqual([['a'], ['b'], ['a'], [null]]);
  });

  it('clears the trace when the hovered tile goes away', () => {
    const onTrace = vi.fn();
    const { container, rerender } = draw({ onTrace });
    fireEvent.pointerEnter(tiles(container)[1]!);
    rerender(<TileStacks aria-label="Passes" columns={[[COLUMNS[0]![0]!]]} onTrace={onTrace} />);
    expect(onTrace.mock.calls).toEqual([['b'], [null]]);
    expect(container.querySelector('svg')!.getAttribute('class')).not.toMatch(/tracing/);
  });

  it('draws a key twice in one column as two tiles', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = draw({ columns: [[{ key: 'a' }, { key: 'a' }]] });
    expect(tiles(container)).toHaveLength(2);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('shows the trace it is given, and fades nothing for a key it does not hold', () => {
    const { container, rerender } = draw({ traced: 'b' });
    expect(traced(container)).toEqual([false, true, false]);
    rerender(<TileStacks aria-label="Passes" columns={COLUMNS} traced="zzz" />);
    expect(container.querySelector('svg')!.getAttribute('class')).not.toMatch(/tracing/);
  });

  it('names a pickable tile with no title by its key', () => {
    draw({ onPick: vi.fn() });
    expect(screen.getByRole('button', { name: 'b' })).toBeInTheDocument();
  });

  it.each(['', '   '])('names a pickable tile by its key when its title is %j, and gives it no hover text', (title) => {
    const { container } = render(<TileStacks aria-label="stacks" onPick={vi.fn()} columns={[[{ key: 'b', title }]]} />);
    expect(screen.getByRole('button', { name: 'b' })).toBeInTheDocument();
    expect(container.querySelector('svg > g title')).toBeNull();
  });

  it('passes a clicked tile\'s key to onPick', () => {
    const onPick = vi.fn();
    const { container } = draw({ onPick });
    fireEvent.click(tiles(container)[1]!);
    expect(onPick).toHaveBeenCalledWith('b');
  });
});
