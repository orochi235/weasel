import { describe, expect, it } from 'vitest';
import { avoid, orthogonal } from '../edge';
import { pinSegment, routeHandles, unpinSegment } from '../waypoints';

const P = (x: number, y: number) => ({ x, y });
// Port at (100, 20) facing east, over a wall, to a port at (500, 20) facing west.
const drawn = [P(100, 20), P(150, 20), P(150, -100), P(450, -100), P(450, 20), P(500, 20)];
const stops = [P(100, 20), P(500, 20)];

describe('pinning a segment of an avoid route', () => {
  it('shows a bar on every segment, as an orthogonal route does', () => {
    expect(routeHandles(drawn, stops, avoid).map((h) => h.kind)).toEqual(['segment', 'segment', 'segment', 'segment', 'segment']);
  });

  it('pins only the dragged segment: its two ends become the waypoints', () => {
    expect(pinSegment(drawn, stops, 2, -30)).toEqual([P(150, -130), P(450, -130)]);
  });

  it('places the pinned pair among the waypoints in route order', () => {
    const withStop = [P(100, 20), P(450, 20), P(500, 20)];
    expect(pinSegment(drawn, withStop, 2, -30)).toEqual([P(150, -130), P(450, -130), P(450, 20)]);
    const before = [P(100, 20), P(150, 20), P(500, 20)];
    expect(pinSegment(drawn, before, 2, -30)).toEqual([P(150, 20), P(150, -130), P(450, -130)]);
  });

  it('moves a waypoint at the segment’s end rather than pinning beside it', () => {
    const atEnd = [P(100, 20), P(150, -100), P(500, 20)];
    expect(pinSegment(drawn, atEnd, 2, -30)).toEqual([P(150, -130), P(450, -130)]);
  });

  it('keeps a port square when the dragged segment meets it', () => {
    const pinned = pinSegment(drawn, stops, 0, 40);
    expect(pinned[0]!.y).toBe(60);
    expect(pinned[0]!.x).toBeGreaterThan(100);
  });

  it('unpins a segment by dropping the waypoints at its ends, and declines when there are none', () => {
    const pinned = [P(100, 20), P(150, -100), P(450, -100), P(500, 20)];
    expect(unpinSegment(drawn, pinned, 2)).toEqual([]);
    expect(unpinSegment(drawn, stops, 2)).toBeNull();
  });

  it('leaves a run between the stubs of a one-segment route shorter than two jogs', () => {
    const line = [P(100, 20), P(120, 20)];
    const pinned = pinSegment(line, line, 0, 30);
    expect(pinned).toHaveLength(2);
    expect(pinned[0]!.x).toBeCloseTo(100 + 20 / 3, 9);
    expect(pinned[1]!.x).toBeCloseTo(120 - 20 / 3, 9);
    const from = { id: 'a', nodeId: 'a', point: line[0]!, normal: P(1, 0) };
    const to = { id: 'b', nodeId: 'b', point: line[1]!, normal: P(-1, 0) };
    const route = orthogonal({ from, to, waypoints: pinned });
    for (let i = 1; i < route.length; i++) expect(route[i]!.x).toBeGreaterThanOrEqual(route[i - 1]!.x);
  });
});

describe('a route that comes back to a waypoint', () => {
  // Out to W, round a loop below, back to W, then up and away.
  const W = P(100, 0);
  const loop = [P(0, 0), W, P(100, 100), P(200, 100), P(200, 0), W, P(100, -100), P(300, -100)];
  const twice = [P(0, 0), W, W, P(300, -100)];

  it('keeps each visit in its place when a segment of the loop is pinned', () => {
    expect(pinSegment(loop, twice, 2, 20)).toEqual([W, P(100, 120), P(200, 120), W]);
  });

  it('unpins only the visit at the segment’s end', () => {
    expect(unpinSegment(loop, twice, 4)).toEqual([W]);
    const pinnedInLoop = [P(0, 0), W, P(100, 100), P(200, 100), W, P(300, -100)];
    expect(unpinSegment(loop, pinnedInLoop, 2)).toEqual([W, W]);
  });

  it('orders a waypoint lying along a segment by where the route passes it', () => {
    const along = [P(0, 0), P(50, 0), P(300, -100)];
    expect(pinSegment(loop, along, 2, 20)).toEqual([P(50, 0), P(100, 120), P(200, 120)]);
  });
});
