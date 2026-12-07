import { describe, expect, it } from 'vitest';
import { PATH_C } from '../commands';
import type { PolygonPath } from '../path';
import { cornerCuts, resolveCorners } from './corners';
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
});
