import { describe, expect, it } from 'vitest';
import { boxOf, graphOf, placed } from '../clusterFixture';
import { layered, layeredPlan } from '../layered';

describe('layered, a wire passing a cluster widened to its minWidth', () => {
  it.each(['right', 'left'] as const)('laid out %s, enters and leaves the rank outside the box as it is drawn', (direction) => {
    const base = graphOf(['a', 'b', 'c'], [['a', 'b'], ['b', 'c'], ['a', 'c']], { g: ['b'] }, 10);
    const graph = { ...base, clusters: base.clusters!.map((g) => ({ ...g, minWidth: 400 })) };
    const at = placed(graph, layered, { direction });
    const box = boxOf(at, ['b'], 10);
    const wide = { x: box.x + box.width / 2 - 200, width: 400 };
    const route = layeredPlan(graph, { direction }).waypoints.get('e2')!;
    expect(route).toHaveLength(2);
    const xs = route.map((p) => p.x).sort((p, q) => p - q);
    expect(xs[0]).toBeLessThanOrEqual(wide.x + 1e-6);
    expect(xs[1]).toBeGreaterThanOrEqual(wide.x + wide.width - 1e-6);
  });
});
