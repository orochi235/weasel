import { describe, expect, it } from 'vitest';
import { PATH_L, PATH_M, PATH_Z } from '../commands';
import type { PolygonPath, RectPath } from '../path';
import { pathFromD } from '../paths/pathFromD';
import { snipPathAt } from '../paths/snipPath';
import { splitSubpaths } from '../paths/splitSubpaths';
import { pathCrossings } from './pathCrossings';
import { pathSegments } from './pathSegments';

const wall = pathFromD('M5 -5 V5');
const polygon = (commands: number[], coords: number[]): PolygonPath =>
  ({ kind: 'polygon', fillRule: 'nonzero', commands: Uint8Array.from(commands), coords: Float32Array.from(coords) });

describe('the subpath a crossing names', () => {
  const cases: [string, PolygonPath][] = [
    ['a lone move', polygon([PATH_M, PATH_M, PATH_L], [0, 0, 0, 0, 10, 0])],
    ['a subpath of no length', pathFromD('M20 20 L20 20 M0 0 L10 0')],
    ['a closed lone move', polygon([PATH_M, PATH_Z, PATH_M, PATH_L], [0, 0, 0, 0, 10, 0])],
    ['a close with nothing open, then a subpath no move opens', polygon([PATH_Z, PATH_L, PATH_Z, PATH_M, PATH_L], [0, 0, 0, 0, 10, 0])],
    ['a lone move, in a path with corners',
      { ...pathFromD('M20 20 M0 0 L10 0 L10 10'), corners: [null, null, { radius: 2, shape: 'round' }] }],
  ];
  for (const [name, path] of cases) {
    it(`is the one splitSubpaths gives after ${name}`, () => {
      const [hit] = pathCrossings([path, wall]);
      expect(hit.a.sub).toBe(1);
      expect(pathSegments(splitSubpaths(path)[hit.a.sub])[hit.a.index].pts.map((p) => p.y)).toEqual([0, 0]);
    });

    it(`is the one snipped after ${name}`, () => {
      const { path: left } = snipPathAt(path, [wall], { x: 1, y: 0 })!;
      expect(splitSubpaths(left)).toHaveLength(2);
      expect(pathSegments(left)[0].pts[0]).toMatchObject({ x: 5, y: 0 });
    });
  }
});

describe('a rect path', () => {
  const asCommands = ({ x, y, width: w, height: h }: RectPath): PolygonPath =>
    polygon([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z], [x, y, x + w, y, x + w, y + h, x, y + h]);

  for (const [width, height] of [[0, 0], [0, 5], [5, 0], [5, 7], [-5, 7], [0, -5]]) {
    it(`strokes the segments its outline in commands does, at ${width} by ${height}`, () => {
      const rect: RectPath = { kind: 'rect', x: 10, y: 20, width, height };
      expect(pathSegments(rect)).toEqual(pathSegments(asCommands(rect)));
      expect(pathCrossings([rect])).toEqual(pathCrossings([asCommands(rect)]));
    });
  }
});
