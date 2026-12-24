import { describe, expect, it } from 'vitest';
import { buildTree } from '../QuadtreeDemo';

const ROOT = { x: 0, y: 0, width: 480, height: 360 };
const lowerLeft = (boxes: Parameters<typeof buildTree>[1]) => buildTree(ROOT, boxes).children![2]!;

describe('QuadtreeDemo buildTree', () => {
  // Rectangle d sits in the root's lower-left cell; a sits above it, its box ending at y = 175.
  const d = { x: 60, y: 200, width: 100, height: 80 };
  const a = { x: 40, y: 85, width: 120, height: 90 };

  it('leaves a cell whole while one drawn box overlaps it', () => {
    expect(lowerLeft([a, d]).children).toBeNull();
  });

  it('splits a cell a rotated box reaches only once turned', () => {
    // Turned a quarter about its center, a reaches down to y = 190.
    expect(lowerLeft([{ ...a, rotation: Math.PI / 2 }, d]).children).not.toBeNull();
  });
});
