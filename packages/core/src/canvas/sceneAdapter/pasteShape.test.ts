import { describe, expect, it } from 'vitest';
import { clipboardFault } from './pasteShape';

const item = (id: string, parent?: string) => ({
  id, kind: 'mark', layer: 'l', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {}, ...(parent ? { parent } : {}),
});
const poseBounds = (pose: unknown) => pose as { x: number; y: number; width: number; height: number };

describe('clipboardFault', () => {
  it('names an item on the loop, not one whose chain runs into it', () => {
    const items = [item('a', 'b'), item('b', 'c'), item('c', 'b')];
    expect(clipboardFault(items, new Set(['l']), poseBounds)).toMatch(/^item "[bc]" is its own ancestor$/);
  });
});

it('accepts a numeric pose placed by the scene descriptor', () => {
  expect(clipboardFault([{ ...item('a'), pose: 10 }], new Set(['l']), (pose) => ({
    x: Number(pose), y: 0, width: 1, height: 1,
  }))).toBeNull();
});
