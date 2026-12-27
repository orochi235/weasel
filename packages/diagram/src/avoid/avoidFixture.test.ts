import { obstacleKey } from './types';
import { describe, expect, it } from 'vitest';
import { entersBox, nearEdges, randomShapes, routeContext, seeded } from './avoidFixture';

describe('randomShapes', () => {
  it.each([80, 100, 140, 180])('keeps shapes three clearances apart on a grid %d apart', (pitch) => {
    for (let seed = 1; seed <= 40; seed++) {
      const shapes = randomShapes(seeded(seed), 16, pitch);
      shapes.forEach((a, i) => shapes.slice(i + 1).forEach((b) => {
        const dx = Math.max(a.box.x - b.box.x - b.box.width, b.box.x - a.box.x - a.box.width);
        const dy = Math.max(a.box.y - b.box.y - b.box.height, b.box.y - a.box.y - a.box.height);
        expect(Math.max(dx, dy)).toBeGreaterThanOrEqual(30);
      }));
    }
  });
});

describe('nearEdges', () => {
  it('joins two distinct shapes when the last shape starts a row of its own', () => {
    // 7 shapes on 3 columns: the last sits alone at the start of row 2.
    for (let seed = 1; seed <= 20; seed++) {
      const rand = seeded(seed);
      const shapes = randomShapes(rand, 7);
      const ids = new Set(shapes.map((s) => s.id));
      for (const e of nearEdges(rand, shapes, 40)) {
        expect(ids.has(e.from.node) && ids.has(e.to.node)).toBe(true);
        expect(e.from.node).not.toBe(e.to.node);
      }
    }
  });

  it('refuses fewer than two shapes, which no connector can join', () => {
    expect(() => nearEdges(seeded(1), randomShapes(seeded(1), 1), 1)).toThrow(/two shapes/);
  });
});

describe('fixture obstacles', () => {
  it('uses the default label clearance', () => {
    const box = { x: 0, y: 0, width: 20, height: 20 };
    const { index } = routeContext([{ id: 'label', kind: 'label', edge: 'other', box }]);
    expect(index.get(obstacleKey({ id: 'label' }))?.box).toEqual({ x: -4, y: -4, width: 28, height: 28 });
  });

  it('distinguishes overlapping bounds from a diagonal crossing', () => {
    const box = { x: 1, y: 7, width: 2, height: 2 };
    expect(entersBox({ x: 0, y: 0 }, { x: 10, y: 10 }, box)).toBe(false);
    expect(entersBox({ x: 0, y: 6 }, { x: 4, y: 10 }, box)).toBe(true);
  });
});
