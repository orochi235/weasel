import { describe, expect, it } from 'vitest';
import { layered } from './layered';
import { tree } from './tree';
import { boxOf, graphOf, overlaps, placed } from './clusterFixture';

describe.each([
  ['layered', layered],
  ['tree', tree],
] as const)('%s with ranks along x', (_, fn) => {
  it("leaves room for a cluster's box widened to its minWidth", () => {
    const base = graphOf(['a', 'b', 'c'], [['a', 'b'], ['b', 'c']], { g: ['b'] }, 12);
    const graph = { ...base, clusters: base.clusters!.map((g) => ({ ...g, minWidth: 400 })) };
    for (const direction of ['right', 'left'] as const) {
      const at = placed(graph, fn, { direction });
      const box = boxOf(at, ['b'], 12);
      // Widened evenly about its members, as the scene draws it.
      const wide = { ...box, x: box.x + box.width / 2 - 200, width: 400 };
      expect(overlaps(wide, at.get('a')!), direction).toBe(false);
      expect(overlaps(wide, at.get('c')!), direction).toBe(false);
    }
  });
});
