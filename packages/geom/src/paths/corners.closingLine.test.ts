import { describe, expect, it } from 'vitest';
import { PATH_C, PATH_L, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';
import { cornerCuts, cornerFrameAt, resolveCorners, resolveCornersWithSources } from './corners';
import { withCorner } from './cornerSpec';
import { pathFromD } from './pathFromD';

/** A square closed by a line back to its start, then `Z`: anchor 4 sits on anchor 0. */
const closedByLine = (): PolygonPath => pathFromD('M 0 0 L 100 0 L 100 100 L 0 100 L 0 0 Z') as PolygonPath;

describe('a subpath closed by a line back to its start', () => {
  it('leaves the start sharp when its own spec has no radius, whatever the closing line carries', () => {
    const p = withCorner(withCorner(closedByLine(), 4, { shape: 'round', radius: 10 }), 0, { shape: 'round', radius: 0 });
    expect(cornerCuts(p)).toEqual([]);
    expect([...resolveCorners(p).commands]).not.toContain(PATH_C);
  });

  it('finds the start\'s frame from the closing line\'s end', () => {
    const p = withCorner(closedByLine(), 4, { shape: 'round', radius: 10 });
    const f = cornerFrameAt(p, 4);
    expect(f).toMatchObject({ index: 0, alias: 4, trim: 10, spec: { shape: 'round', radius: 10 } });
    expect(cornerFrameAt(p, 0)).toEqual(f);
  });

  it('keeps the closing line\'s own source when another anchor is cut', () => {
    const { anchorSources } = resolveCornersWithSources(withCorner(closedByLine(), 1, { shape: 'round', radius: 10 }));
    expect([...anchorSources!]).toEqual([0, 1, 1, 2, 3, 4]);
  });

  it("gives a cut's points to the anchor whose spec it was cut by", () => {
    const round = { shape: 'round', radius: 10 } as const;
    const sources = (p: PolygonPath) => [...resolveCornersWithSources(p).anchorSources!];
    expect(sources(withCorner(closedByLine(), 0, round))).toEqual([0, 1, 2, 3, 4, 0]);
    expect(sources(withCorner(closedByLine(), 4, round))).toEqual([4, 1, 2, 3, 4, 4]);
    // With no M, the start is numbered by no index, so only the closing line's end can hold its spec.
    const implicit: PolygonPath = {
      kind: 'polygon', commands: new Uint8Array([PATH_L, PATH_L, PATH_L, PATH_L, PATH_Z]),
      coords: new Float32Array([100, 0, 100, 100, 0, 100, 0, 0]), fillRule: 'nonzero',
    };
    expect(sources(withCorner(implicit, 3, round))).toEqual([3, 0, 1, 2, 3, 3]);
  });
});
