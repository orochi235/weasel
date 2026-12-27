/** The line the router keeps for a connector against the line `edgeRouter` draws: over random ends, ports, stops, and
 *  stored routes, the two are one. */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { edgeRouter } from '../edge';
import { point, tally } from '../pbt.fixture';
import { COMPASS } from '../ports';
import type { PortSpec } from '../types';
import { fullRoute } from './dirty';
import { avoidEndOf } from './ends';

const RUNS = 300;

/** A port on the box's edge or set in from it, some with other places to sit. */
const spec = (id: string): fc.Arbitrary<PortSpec> => fc.record({
  at: fc.constantFrom(COMPASS.n, COMPASS.e, COMPASS.s, COMPASS.w, COMPASS.ne, { u: 0.25, v: 0.5 }, { u: 0.5, v: 0.8 }),
  sites: fc.option(fc.uniqueArray(fc.constantFrom(COMPASS.n, COMPASS.e, COMPASS.s, COMPASS.w), { minLength: 1, maxLength: 3 }), { nil: undefined }),
}).map(({ at, sites }) => ({ id, at, ...(sites === undefined ? {} : { sites }) }));

const node = (id: string) => fc.record({
  ports: fc.option(fc.integer({ min: 1, max: 3 }).chain((n) => fc.tuple(...Array.from({ length: n }, (_, k) => spec(`p${k}`)))), { nil: undefined }),
  at: point(),
  width: fc.integer({ min: 2, max: 30 }).map((n) => n * 10),
  height: fc.integer({ min: 2, max: 30 }).map((n) => n * 10),
  rotation: fc.constantFrom(0, 0, 0, Math.PI / 2, 0.4),
  named: fc.boolean(),
}).map(({ ports, at, width, height, rotation, named }) => ({
  node: { id, kind: 'mark' as const, data: { diagram: ports === undefined ? {} : { ports } } },
  pose: { ...at, width, height, ...(rotation === 0 ? {} : { rotation }) },
  end: named ? { port: ports === undefined ? 'e' : 'p0' } : {},
}));

describe('fullRoute', () => {
  it('is the line the connector is drawn along', async () => {
    const seen = tally();
    const draw = edgeRouter<never>();
    const points = fc.option(fc.array(point(), { maxLength: 2 }), { nil: undefined });
    await fc.assert(fc.property(node('a'), node('b'), points, points, fc.boolean(), (a, b, waypoints, bends, kept) => {
      const held = { ...(waypoints === undefined ? {} : { waypoints }) };
      const from = avoidEndOf(a.node, a.pose, a.end.port);
      const to = avoidEndOf(b.node, b.pose, b.end.port);
      // Half the stored routes fit their ends, being the line drawn without one; the rest are stale.
      const route = kept ? fullRoute({ id: 'e', from, to, ...held }).slice(1, -1) : bends;
      const stops = { ...held, ...(route === undefined ? {} : { route }) };
      const drawn = draw({ data: { diagram: { from: a.end, to: b.end, router: 'avoid', ...stops } } }, [a, b] as never);
      seen.count(route === undefined ? 'unrouted' : route.length === 0 ? 'empty' : 'routed');
      if (a.end.port !== undefined) seen.count('named');
      expect(fullRoute({ id: 'e', from, to, ...stops })).toEqual(drawn!.points);
    }), { numRuns: RUNS, seed: 2191 });
    for (const what of ['unrouted', 'empty', 'routed', 'named']) seen.atLeast(what, RUNS / 20);
  });
});
