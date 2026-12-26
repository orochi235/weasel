import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { outlineOf } from './isoGeometry';
import { TileShelf, type TileShelfProps } from './TileShelf';
import { shelfLayoutFor, type TileShelfGroup } from './tileShelfLayout';

const GROUPS: TileShelfGroup[] = [
  { key: 'b1', label: 'b1', items: [{ key: 'd1', tone: 'fixed', title: 'd1 fixed' }, { key: 'd2', marked: true }] },
  { key: 'done', label: 'done', items: [{ key: 'd3' }] },
];
const SIZES = { tileWidth: 7, gap: 2, groupGap: 14, depth: 6 };
const layoutOf = (groups: TileShelfGroup[]) => shelfLayoutFor(groups, groups.map((g) => g.label.length * 6), SIZES);

const draw = (props: Partial<TileShelfProps> = {}) => render(<TileShelf aria-label="Fixes" groups={GROUPS} {...props} />);
const groups = (root: HTMLElement) => [...root.querySelectorAll<SVGGElement>('svg > g')];
const tiles = (root: HTMLElement) => [...root.querySelectorAll<SVGGElement>('svg > g > g')];

describe('shelfLayoutFor', () => {
  it('lays tiles a gap apart, groups a group gap apart, each label centered under its group', () => {
    const layout = layoutOf(GROUPS);
    expect(layout.groups.map((g) => g.tiles.map((t) => t.x))).toEqual([[0, 9], [36 + (24 - 13) / 2]]);
    expect(layout.groups.map((g) => g.labelX)).toEqual([(0 + 22) / 2, 36 + 24 / 2]);
    expect(layout.width).toBe(36 + 24);
  });

  it('makes a group as wide as its label where the label is wider than its tiles, so labels neither overlap nor overflow', () => {
    const layout = layoutOf([
      { key: 'p', label: 'pending', items: [{ key: 'a' }] },
      { key: 'b', label: 'blocked', items: [{ key: 'b' }] },
    ]);
    expect(layout.groups.map((g) => g.labelX)).toEqual([21, 42 + 14 + 21]);
    expect(layout.groups[0]!.tiles[0]!.x).toBe((42 - 13) / 2);
    expect(layout.width).toBe(42 + 14 + 42);
  });

  it('gives an empty group no tile room', () => {
    const layout = layoutOf([{ key: 'e', label: '', items: [] }, ...GROUPS]);
    expect(layout.groups.map((g) => g.labelX)[0]).toBe(0);
    expect(layout.groups[1]!.tiles[0]!.x).toBe(14);
    expect(layoutOf([{ key: 'e', label: '', items: [] }]).width).toBe(7 + 6);
  });

  it('keeps a tile\'s width with no groups, so the shelf keeps its height', () => {
    expect(layoutOf([]).width).toBe(7 + 6);
  });
});

describe('TileShelf', () => {
  it('draws a tile per item under its group label, and names the shelf', () => {
    const { container } = draw();
    expect(screen.getByRole('img', { name: 'Fixes' })).toBeInTheDocument();
    expect(tiles(container)).toHaveLength(3);
    expect(screen.getByText('done')).toBeInTheDocument();
    expect(tiles(container)[0]!.classList.contains('fixed')).toBe(true);
    expect(tiles(container)[0]!.querySelector('title')?.textContent).toBe('d1 fixed');
  });

  it('puts a dot above a marked tile only', () => {
    const { container } = draw();
    expect(tiles(container).map((g) => g.querySelector('circle') !== null)).toEqual([false, true, false]);
  });

  it('traces a hovered tile: its group keeps color and it alone is outlined, drawn after every tile', () => {
    const onTrace = vi.fn();
    const { container } = draw({ onTrace });
    fireEvent.pointerEnter(tiles(container)[1]!);
    expect(groups(container).map((g) => g.hasAttribute('data-traced'))).toEqual([true, false]);
    expect(tiles(container).map((g) => g.hasAttribute('data-traced'))).toEqual([false, true, false]);
    const outline = container.querySelector('svg')!.lastElementChild!;
    expect(outline.getAttribute('points')).toBe(outlineOf({ x: 9, y: 12, width: 7, height: 26, depth: 6 }));
    fireEvent.pointerLeave(tiles(container)[1]!);
    expect(onTrace.mock.calls).toEqual([['d2'], [null]]);
    expect(container.querySelector('svg')!.lastElementChild!.tagName).toBe('g');
  });

  it('outlines every tile carrying the traced key, across groups and within one', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = render(<TileShelf aria-label="Fixes" traced="k" groups={[
      { key: 'a', label: 'a', items: [{ key: 'k' }, { key: 'k' }] },
      { key: 'b', label: 'b', items: [{ key: 'k' }] },
    ]} />);
    expect(tiles(container)).toHaveLength(3);
    expect([...container.querySelectorAll('svg > polygon')].map((p) => p.getAttribute('points'))).toEqual(
      [0, 9, 36].map((x) => outlineOf({ x, y: 12, width: 7, height: 26, depth: 6 })),
    );
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('fades and outlines nothing for a traced key it does not hold', () => {
    const { container } = draw({ traced: 'elsewhere' });
    expect(container.querySelector('svg')!.getAttribute('class')).not.toMatch(/tracing/);
    expect(container.querySelector('svg > polygon')).toBeNull();
  });

  it('names a pickable tile with no title by its key', () => {
    draw({ onPick: vi.fn() });
    expect(screen.getByRole('button', { name: 'd1 fixed' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'd3' })).toBeInTheDocument();
  });

  it.each(['', '   '])('names a pickable tile by its key when its title is %j, and gives it no hover text', (title) => {
    const { container } = render(<TileShelf aria-label="shelf" onPick={vi.fn()} groups={[{ key: 'g', label: 'g', items: [{ key: 'd1', title }] }]} />);
    expect(screen.getByRole('button', { name: 'd1' })).toBeInTheDocument();
    expect(container.querySelector('title')).toBeNull();
  });

  it('passes a clicked tile\'s key to onPick', () => {
    const onPick = vi.fn();
    const { container } = draw({ onPick });
    fireEvent.click(tiles(container)[2]!);
    expect(onPick).toHaveBeenCalledWith('d3');
  });
});
