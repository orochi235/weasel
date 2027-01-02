import { describe, expect, it } from 'vitest';
import { edgeBetween, entersBox, rectShape } from './avoidFixture';
import { createAvoidRouter } from './router';
import type { AvoidEdge, AvoidInput } from './types';

const a = rectShape('a', 0, 0);
const b = rectShape('b', 400, 0);
const input = (by: number): AvoidInput => {
  const moved = rectShape('b', 400, by);
  return { obstacles: [a, moved], edges: [{ ...edgeBetween('ab', a, moved, 'e', 'w'), route: [] }] };
};

describe('a preview over its budget', () => {
  it('keeps a connector it does not reach at the route an earlier frame of the same drag gave it', () => {
    const router = createAvoidRouter();
    router.seed({ obstacles: [a, b], edges: input(0).edges });
    router.beginPreview();
    const first = router.update(input(200), { preview: true }).get('ab');
    expect(router.update(input(210), { preview: true, budgetMs: -1 }).get('ab')).toEqual(first);
  });

  it('leaves out a connector locked since an earlier frame', () => {
    const router = createAvoidRouter();
    router.seed({ obstacles: [a, b], edges: input(0).edges });
    router.beginPreview();
    router.update(input(200), { preview: true });
    const locked = input(210);
    locked.edges = locked.edges.map((e) => ({ ...e, locked: true }));
    expect(router.update(locked, { preview: true, budgetMs: -1 }).has('ab')).toBe(false);
  });

  it('leaves out a route a drag before this one previewed', () => {
    const router = createAvoidRouter();
    router.seed({ obstacles: [a, b], edges: input(0).edges });
    router.beginPreview();
    router.update(input(200), { preview: true });
    // That drag was cancelled: nothing committed. The next one runs out of time at once.
    router.beginPreview();
    expect(router.update(input(-200), { preview: true, budgetMs: -1 }).has('ab')).toBe(false);
  });
});

describe('a preview before anything is committed', () => {
  it('routes every connector around the obstacles it is given', () => {
    const wall = rectShape('wall', 200, -100, 60, 260);
    const router = createAvoidRouter();
    const routes = router.update({ obstacles: [a, b, wall], edges: [edgeBetween('ab', a, b, 'e', 'w')] }, { preview: true });
    expect(routes.get('ab')!.length).toBeGreaterThan(0);
  });
});

describe('a preview moving a labeled connector', () => {
  const c = rectShape('c', 0, 300);
  const d = rectShape('d', 400, 300);
  /** `ab`, labeled at its middle, above `cd`; `down` moves both its ends. */
  const at = (down: number, extra: Partial<AvoidEdge> = {}): AvoidInput => {
    const [p, q] = [rectShape('a', 0, down), rectShape('b', 400, down)];
    return {
      obstacles: [p, q, c, d],
      edges: [
        { ...edgeBetween('ab', p, q, 'e', 'w'), route: [], labels: [{ id: 'ab/label', placement: { at: 'mid' }, size: { width: 60, height: 20 } }], ...extra },
        { ...edgeBetween('cd', c, d, 'e', 'w'), route: [] },
      ],
    };
  };
  const seeded = () => {
    const router = createAvoidRouter();
    router.seed(at(0));
    router.beginPreview();
    return router;
  };
  /** Moved here, the label lies over `cd` and `ab`'s own line does not. */
  const over = 295;
  const clearOf = (route: readonly { x: number; y: number }[] | null | undefined) => {
    const line = [{ x: 100, y: 330 }, ...route!, { x: 400, y: 330 }];
    const box = { x: 220, y: over + 20, width: 60, height: 20 };
    line.slice(1).forEach((p, i) => expect(entersBox(line[i]!, p, box)).toBe(false));
  };

  it('reroutes what the label lands on, and leaves it alone once the label moves off or the drag is cancelled', () => {
    const router = seeded();
    clearOf(router.update(at(over), { preview: true }).get('cd'));
    expect(router.update(at(100), { preview: true }).has('cd')).toBe(false);
    clearOf(router.update(at(over), { preview: true }).get('cd'));
    // Cancelled: the next drag starts with the label back at `ab`'s committed line.
    router.beginPreview();
    expect(router.update(at(0), { preview: true }).size).toBe(0);
    const e = rectShape('e', 0, 1000);
    expect(router.update({ ...at(0), obstacles: [...at(0).obstacles, e] }, { preview: true }).size).toBe(0);
  });

  it('keeps showing that reroute in a frame over its budget', () => {
    const router = seeded();
    const first = router.update(at(over), { preview: true }).get('cd');
    expect(first?.length).toBeGreaterThan(0);
    expect(router.update(at(over + 1), { preview: true, budgetMs: -1 }).get('cd')).toEqual(first);
  });

  it('carries the label of a locked connector its shapes drag along', () => {
    const router = seeded();
    const routes = router.update(at(over, { locked: true }), { preview: true });
    expect(routes.has('ab')).toBe(false);
    clearOf(routes.get('cd'));
  });
});

describe('a preview opening the way for a connector no path was found for', () => {
  const walls = (west: number) => [
    rectShape('n', -200, -200, 500, 40), rectShape('s', -200, 200, 500, 40), rectShape('e', 260, -200, 40, 440), rectShape('w', west, -200, 40, 440),
  ];
  const target = rectShape('t', 600, 0);
  const ring = (west: number, extra: Partial<AvoidEdge> = {}): AvoidInput =>
    ({ obstacles: [a, target, ...walls(west)], edges: [{ ...edgeBetween('at', a, target, 'e', 'w'), ...extra }] });

  it('finds the route the commit will, unless the connector is locked', () => {
    const router = createAvoidRouter();
    expect(router.update(ring(-200)).get('at')).toBeNull();
    router.beginPreview();
    expect(router.update(ring(-200), { preview: true }).size).toBe(0);
    expect(router.update(ring(-2000, { locked: true }), { preview: true }).size).toBe(0);
    const shown = router.update(ring(-2000), { preview: true }).get('at');
    expect(shown?.length).toBeGreaterThan(0);
    expect(router.update(ring(-2000)).get('at')).toEqual(shown);
  });

  it('tries one again after a seed, which holds no failed searches', () => {
    const router = createAvoidRouter();
    router.seed(ring(-200));
    expect(router.update(ring(-2000), { preview: true }).get('at')?.length).toBeGreaterThan(0);
  });
});
