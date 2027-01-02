import type { Point as Vec2 } from '@weasel-js/geom';
import { describe, expect, it } from 'vitest';
import { entersBox, rectShape } from './avoidFixture';
import { routeHolds } from './holds';
import { nudge, type NudgeRoute } from './nudge';
import { ObstacleIndex } from './obstacles';
import type { AvoidObstacle } from './types';

const route = (id: string, ...points: [number, number][]): NudgeRoute =>
  ({ id, from: { node: `${id}/from` }, to: { node: `${id}/to` }, points: points.map(([x, y]) => ({ x, y })), waypoints: [] });

/** How many times two of `routes` cross at right angles. */
function crossings(routes: readonly (readonly Vec2[])[]): number {
  let n = 0;
  const segs = routes.map((r) => r.slice(1).map((p, i) => [r[i]!, p] as const));
  for (let a = 0; a < segs.length; a++) {
    for (let b = a + 1; b < segs.length; b++) {
      for (const [p, q] of segs[a]!) {
        for (const [r, s] of segs[b]!) {
          const h = p.y === q.y ? [p, q] : r.y === s.y ? [r, s] : null;
          const v = p.x === q.x ? [p, q] : r.x === s.x ? [r, s] : null;
          if (h === null || v === null || h[0] === v[0]) continue;
          const [hx0, hx1] = [Math.min(h[0]!.x, h[1]!.x), Math.max(h[0]!.x, h[1]!.x)];
          const [vy0, vy1] = [Math.min(v[0]!.y, v[1]!.y), Math.max(v[0]!.y, v[1]!.y)];
          if (v[0]!.x > hx0 && v[0]!.x < hx1 && h[0]!.y > vy0 && h[0]!.y < vy1) n++;
        }
      }
    }
  }
  return n;
}

const open = new ObstacleIndex([], 10);

describe('nudge', () => {
  it('spreads two runs sharing a channel apart, in an order that does not cross', () => {
    const routes = new Map([
      ['r1', route('r1', [50, 0], [50, 100], [300, 100], [300, 200])],
      ['r2', route('r2', [100, 0], [100, 100], [350, 100], [350, 200])],
    ]);
    const out = nudge(routes, 8, open);
    expect(out.get('r1')![1]!.y).toBe(104);
    expect(out.get('r2')![1]!.y).toBe(96);
    expect(crossings([...out.values()])).toBe(0);
  });

  it('preserves a diagonal port stub when neighboring runs share its channel', () => {
    const a = route('a', [0, 0], [11, 11], [100, 11], [100, 100]);
    const b = route('b', [50, 0], [50, 11], [150, 11], [150, 100]);
    const out = nudge(new Map([['a', a], ['b', b]]), 8, open);
    expect(out.get('a')?.[1]).toEqual({ x: 11, y: 11 });
  });

  it('orders three runs so none crosses another', () => {
    const routes = new Map([
      ['r1', route('r1', [50, 0], [50, 100], [300, 100], [300, 200])],
      ['r2', route('r2', [100, 0], [100, 100], [350, 100], [350, 200])],
      ['r3', route('r3', [150, 300], [150, 100], [250, 100], [250, 300])],
    ]);
    const out = nudge(routes, 8, open);
    const ys = [...out.values()].map((r) => r[1]!.y).sort((a, b) => a - b);
    expect(ys).toEqual([92, 100, 108]);
    expect(crossings([...out.values()])).toBe(0);
  });

  it('never spreads a run into an obstacle', () => {
    const roof = rectShape('roof', 150, 50, 100, 48);
    const routes = new Map([
      ['r1', route('r1', [50, 0], [50, 100], [300, 100], [300, 200])],
      ['r2', route('r2', [100, 0], [100, 100], [350, 100], [350, 200])],
    ]);
    const out = nudge(routes, 8, new ObstacleIndex([roof], 10));
    for (const points of out.values()) {
      points.slice(1).forEach((p, i) => expect(entersBox(points[i]!, p, roof.box)).toBe(false));
    }
    expect(out.get('r1')![1]!.y - out.get('r2')![1]!.y).toBe(8);
  });

  it('spreads a bundle past its own connectors’ labels, but not into another’s', () => {
    const labelOf = (edge: string): AvoidObstacle =>
      ({ id: `${edge}/label`, kind: 'label', edge, box: { x: 150, y: 103, width: 40, height: 14 } });
    const routes = () => new Map([
      ['r1', route('r1', [50, 0], [50, 100], [300, 100], [300, 200])],
      ['r2', route('r2', [100, 0], [100, 100], [350, 100], [350, 200])],
    ]);
    const own = nudge(routes(), 8, new ObstacleIndex([labelOf('r1')], 10, 4));
    expect(own.get('r1')![1]!.y).toBe(104);
    const peer = nudge(routes(), 8, new ObstacleIndex([labelOf('r2')], 10, 0));
    expect(peer.get('r1')![1]!.y).toBeLessThanOrEqual(102);
    const other = nudge(routes(), 8, new ObstacleIndex([labelOf('r9')], 10, 4));
    expect(other.get('r1')![1]!.y).toBeLessThanOrEqual(102);
  });

  it('leaves a run meeting a port, or a waypoint, where it is', () => {
    const atPort = route('port', [0, 100], [300, 100], [300, 200]);
    const pinned: NudgeRoute = { ...route('pinned', [60, 0], [60, 100], [280, 100], [280, 200]), waypoints: [{ x: 60, y: 100 }] };
    const routes = new Map([['port', atPort], ['pinned', pinned], ['free', route('free', [50, 0], [50, 100], [320, 100], [320, 200])]]);
    const out = nudge(routes, 8, open);
    expect(out.get('port')).toEqual(atPort.points);
    expect(out.get('pinned')).toEqual(pinned.points);
    expect(out.get('free')).toEqual(routes.get('free')!.points);
  });

  it('spreads runs past a region holding an end of each, and clamps them where it holds an end of only one', () => {
    const pool = (members: string[]): AvoidObstacle =>
      ({ id: 'pool', kind: 'region', box: { x: -500, y: -100, width: 1000, height: 100 }, members: new Set(members) });
    const routes = () => new Map([
      ['r1', route('r1', [50, -50], [50, 2], [300, 2], [300, 50])],
      ['r2', route('r2', [100, -50], [100, 2], [350, 2], [350, 50])],
    ]);
    const ys = (members: string[]) => [...nudge(routes(), 8, new ObstacleIndex([pool(members)], 10)).values()]
      .map((r) => r[1]!.y).sort((a, b) => a - b);
    expect(ys(['r1/from', 'r2/to'])).toEqual([-2, 6]);
    expect(ys(['r1/from'])[0]).toBeGreaterThanOrEqual(1);
  });

  it('spreads runs by a spacing under a unit, in the open and along an obstacle', () => {
    const routes = () => new Map([
      ['r1', route('r1', [50, 0], [50, 100], [300, 100], [300, 200])],
      ['r2', route('r2', [100, 0], [100, 100], [350, 100], [350, 200])],
    ]);
    const gap = (out: Map<string, Vec2[]>) => out.get('r1')![1]!.y - out.get('r2')![1]!.y;
    expect(gap(nudge(routes(), 0.5, open))).toBeCloseTo(0.5, 9);
    // Its inflated edge is the line the runs share.
    expect(gap(nudge(routes(), 0.5, new ObstacleIndex([rectShape('roof', 150, 42, 100, 48)], 10)))).toBeCloseTo(0.5, 9);
  });

  it('keeps every stub leaving its port the way it faces, whatever the spacing', () => {
    const from = { point: { x: 0, y: 11 }, normal: { x: 0, y: -1 } };
    const to = { point: { x: 100, y: 11 }, normal: { x: 0, y: -1 } };
    const label = (edge: string): AvoidObstacle => ({ id: `${edge}/L`, kind: 'label', edge, box: { x: 40, y: 12, width: 20, height: 6 } });
    for (const obstacles of [[], [label('r1')], [rectShape('floor', -50, -80, 200, 60)]]) {
      for (const spacing of [0.5, 8, 32, 200]) {
        const routes = new Map(['r1', 'r2', 'r3'].map((id) => [id, route(id, [0, 11], [0, -1], [100, -1], [100, 11])]));
        const out = nudge(routes, spacing, new ObstacleIndex(obstacles, 10, 4));
        for (const points of out.values()) expect(routeHolds(from, to, [], points.slice(1, -1))).toBe(true);
        expect(new Set([...out.values()].map((r) => r[1]!.y)).size).toBe(3);
      }
    }
  });
});
