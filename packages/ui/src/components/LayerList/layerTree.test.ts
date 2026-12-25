import { describe, expect, it } from 'vitest';
import type { LayerListItem } from './layerListProps';
import { crossesWall } from './layerTree';

const drop = (parentId: string | null, index: number) => ({ parentId, index });

describe('crossesWall', () => {
  const flat: LayerListItem[] = [
    { id: 'm', label: 'Movable' },
    { id: 'bg', label: 'Background', fixed: true },
    { id: 'g', label: 'Group', children: [{ id: 'g1', label: 'One' }, { id: 'g2', label: 'Two' }] },
  ];

  it('refuses a drop into a group past a fixed row, as beside it', () => {
    expect(crossesWall(flat, ['m'], drop(null, 3))).toBe(true);
    expect(crossesWall(flat, ['m'], drop('g', 0))).toBe(true);
    expect(crossesWall(flat, ['m'], drop('g', 2))).toBe(true);
  });

  it('refuses a drop out of a group past a fixed row, and allows one on its own side', () => {
    expect(crossesWall(flat, ['g1'], drop(null, 0))).toBe(true);
    expect(crossesWall(flat, ['g1'], drop(null, 3))).toBe(false);
    expect(crossesWall(flat, ['g1'], drop('g', 2))).toBe(false);
  });

  it('holds the wall at any depth', () => {
    const deep: LayerListItem[] = [
      { id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1', children: [{ id: 'x', label: 'X' }] }] },
      { id: 'bg', label: 'Background', fixed: true },
      { id: 'b', label: 'B', children: [{ id: 'b1', label: 'B1', children: [] }] },
      { id: 'c', label: 'C', children: [] },
    ];
    expect(crossesWall(deep, ['x'], drop('b1', 0))).toBe(true);
    expect(crossesWall(deep, ['x'], drop('a', 0))).toBe(false);
    expect(crossesWall(deep, ['x'], drop(null, 1))).toBe(false);
    expect(crossesWall(deep, ['x'], drop(null, 2))).toBe(true);
    expect(crossesWall(deep, ['b1'], drop('c', 0))).toBe(false);
  });

  it('moves a layer from page to page past a middle page, and from the pasteboard onto a page', () => {
    const pages: LayerListItem[] = [
      { id: 'loose', label: 'Loose' },
      { id: 'p1', label: 'Page 1', fixed: true, children: [{ id: 'r', label: 'Rect' }] },
      { id: 'p2', label: 'Page 2', fixed: true, children: [{ id: 's', label: 'Star' }] },
      { id: 'p3', label: 'Page 3', fixed: true, children: [] },
    ];
    expect(crossesWall(pages, ['r'], drop('p3', 0))).toBe(false);
    expect(crossesWall(pages, ['r'], drop('p2', 1))).toBe(false);
    expect(crossesWall(pages, ['loose'], drop('p3', 0))).toBe(false);
  });

  it('keeps the rules among siblings and at the ends of the destination list', () => {
    const list: LayerListItem[] = [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' },
      { id: 'bg', label: 'Background', fixed: true },
      { id: 'g', label: 'Group', children: [{ id: 'g1', label: 'One' }] },
    ];
    expect(crossesWall(list, ['a'], drop(null, 2))).toBe(false);
    expect(crossesWall(list, ['a'], drop(null, 3))).toBe(true);
    const ended: LayerListItem[] = [
      { id: 'g', label: 'Group', children: [{ id: 'g1', label: 'One' }, { id: 'gbg', label: 'Back', fixed: true }] },
      { id: 'x', label: 'X' },
    ];
    expect(crossesWall(ended, ['x'], drop('g', 2))).toBe(true);
    expect(crossesWall(ended, ['x'], drop('g', 1))).toBe(false);
  });
});
