import { expect, it } from 'vitest';
import { overlapGroup } from './overlayOverlap';

const rect = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });

it('repaints an inset with the diagram it sits in, and leaves a pane apart from both alone', () => {
  const visible = new Map([
    ['diagram', rect(0, 0, 400, 300)],
    ['inset', rect(300, 200, 80, 60)],
    ['apart', rect(500, 0, 100, 100)],
    ['camera', rect(0, 0, 400, 300)],
  ]);
  const tiles = new Set(['diagram', 'inset', 'apart']);
  expect(overlapGroup('inset', visible, tiles).sort()).toEqual(['diagram', 'inset']);
  expect(overlapGroup('apart', visible, tiles)).toEqual(['apart']);
});

it('reaches a pane overlapping only another pane of the group', () => {
  const visible = new Map([
    ['a', rect(0, 0, 100, 100)],
    ['b', rect(90, 0, 100, 100)],
    ['c', rect(180, 0, 100, 100)],
  ]);
  expect(overlapGroup('a', visible, new Set(['a', 'b', 'c'])).sort()).toEqual(['a', 'b', 'c']);
});
