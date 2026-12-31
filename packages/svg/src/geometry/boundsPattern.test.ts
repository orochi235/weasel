import { describe, expect, it } from 'vitest';
import type { Paint } from '@weasel-js/paint';
import { parseSvg } from '../read/parse';
import type { Matrix, SvgGroupNode, SvgPaint, SvgPathNode } from '../types';
import { withTransformsBaked } from './bakeTransforms';

// 10-unit tiles, offset from the corner of the box they fill.
const TILES: Paint = { kind: 'dots', color: '#000000', size: 10, units: 'bounds', origin: { x: 2, y: 3 } };
const FILL: SvgPaint = { kind: 'gradient', paint: TILES };
const bakedUnder = (transform: Matrix): SvgGroupNode => withTransformsBaked([{
  kind: 'group', transform, fill: FILL,
  children: [{ kind: 'path', path: { kind: 'rect', x: 5, y: 5, width: 40, height: 40 }, fill: FILL, inherits: { fill: true } }],
}])[0] as SvgGroupNode;

describe('a pattern anchored to its box, under a baked transform', () => {
  it.each<[string, Matrix, object]>([
    ['scale(2)', [2, 0, 0, 2, 7, 9], { units: 'bounds', origin: { x: 4, y: 6 }, transform: [2, 0, 0, 2] }],
    ['scale(2 3)', [2, 0, 0, 3, 0, 0], { units: 'bounds', origin: { x: 4, y: 9 }, transform: [2, 0, 0, 3] }],
  ])('takes its tiles and its offset through %s, on a path and on its group', (_name, m, want) => {
    const group = bakedUnder(m);
    const path = group.children[0] as SvgPathNode;
    expect(path.fill).toMatchObject({ paint: want });
    expect(group.fill).toEqual(path.fill);
  });

  it('is unchanged by a move', () => {
    expect((bakedUnder([1, 0, 0, 1, 30, 40]).children[0] as SvgPathNode).fill).toEqual(FILL);
  });
});

describe('a shape whose own transform changes the box-relative paint its group sets', () => {
  it('holds the paint as its own', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g"><stop offset="0" stop-color="#f00"/>'
      + '<stop offset="1" stop-color="#00f"/></linearGradient></defs><g fill="url(#g)"><rect width="10" height="10" transform="scale(-1 1)"/><rect width="10" height="10" transform="scale(2)"/></g></svg>';
    const [mirrored, scaled] = (parseSvg(svg).nodes[0] as SvgGroupNode).children as SvgPathNode[];
    expect(mirrored!.fill).toMatchObject({ paint: { from: { x: 1 }, to: { x: 0 } } });
    expect(mirrored!.inherits).toBeUndefined();
    expect(scaled!.inherits).toEqual({ fill: true });
  });
});
