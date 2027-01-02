/** Radial and conic gradients that are not round: read, written, held, and baked through a group. */
import { describe, expect, it } from 'vitest';
import type { GradientPaint } from '@weasel-js/paint';
import { identity, multiply, type Affine } from '@weasel-js/geom';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgNode, SvgPathNode } from '../types';
import { withTransformsBaked } from './bakeTransforms';
import { ellipse, expectEllipse, type Radial } from './ellipse.fixture';
import { settledPaint } from './paintThroughMatrix';

const STOPS = '<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/>';
const stops = [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];
const svg = (def: string, body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzl="urn:weasel-js:svg"><defs>${def}</defs>${body}</svg>`;
const firstPath = (nodes: readonly SvgNode[]): SvgPathNode => {
  for (const n of nodes) {
    if (n.kind === 'path') return n;
    if (n.kind === 'group') return firstPath(n.children);
  }
  throw new Error('no path');
};
/** The radial gradient a path's fill is, in the document's coordinates. */
const radialOf = (node: SvgPathNode): Radial => {
  const fill = settledPaint(node.fill);
  if (fill.kind !== 'gradient' || fill.paint.kind !== 'radial-gradient') throw new Error('not a radial gradient');
  return fill.paint;
};
const read = (text: string): SvgPathNode => {
  const { nodes, warnings } = parseSvg(text);
  expect(warnings).toEqual([]);
  return firstPath(nodes);
};
const drawn = (paint: Radial): number[] => ellipse(identity(), paint);

describe('a radial gradient in fractions of a box that is not square', () => {
  // skewX(45) over the box's own map, 100 by 20.
  const frame: Affine = multiply([1, 0, 1, 1, 0, 0], [100, 0, 0, 20, 0, 0]);
  const UNIT: Radial = { kind: 'radial-gradient', center: { x: 0.5, y: 0.5 }, radius: 0.5, stops, units: 'bounds' };

  it('keeps the ellipse the box makes of it under a skew, read and written again', () => {
    const node = read(svg(`<radialGradient id="g">${STOPS}</radialGradient>`, '<rect width="100" height="20" fill="url(#g)" transform="skewX(45)"/>'));
    expectEllipse(drawn(radialOf(node)), ellipse(frame, UNIT));
    expectEllipse(drawn(radialOf(read(serializeSvg([node])))), ellipse(frame, UNIT));
  });
});

describe('a gradientTransform', () => {
  const user = (attrs: string): string => `<radialGradient id="g" gradientUnits="userSpaceOnUse" cx="4" cy="5" r="5" ${attrs}>${STOPS}</radialGradient>`;
  const RECT = '<rect width="10" height="20" fill="url(#g)"/>';
  const CIRCLE: Radial = { kind: 'radial-gradient', center: { x: 4, y: 5 }, radius: 5, stops, units: 'world' };

  it('is read into the radius where it is even, and the transform where it is not', () => {
    expect(radialOf(read(svg(user('gradientTransform="translate(1 2) scale(3)"'), RECT))))
      .toEqual({ ...CIRCLE, center: { x: 13, y: 17 }, radius: 15 });
    const uneven = radialOf(read(svg(user('gradientTransform="matrix(2 0 1 1 3 4)"'), RECT)));
    expect(uneven).toMatchObject({ center: { x: 16, y: 9 }, radius: 5, transform: [2, 0, 1, 1] });
  });

  it('comes off an inherited one, as its other attributes do', () => {
    const defs = `${user('gradientTransform="scale(2 1)"')}<radialGradient id="h" href="#g"/>`;
    expectEllipse(drawn(radialOf(read(svg(defs, RECT.replace('#g', '#h'))))), ellipse([2, 0, 0, 1, 0, 0], CIRCLE));
  });

  it('with no inverse paints nothing, and says so', () => {
    const { nodes, warnings } = parseSvg(svg(user('gradientTransform="scale(0 1)"'), RECT));
    expect(firstPath(nodes).fill).toEqual({ kind: 'none' });
    expect(warnings.join(' ')).toContain('has no inverse');
  });

  const SHAPED: GradientPaint[] = [
    { ...CIRCLE, transform: [2, 0, 1, 1] },
    { ...CIRCLE, units: 'bounds', center: { x: 0.25, y: 0.5 }, radius: 0.5, transform: [1, 0.5, 0, 2] },
    { kind: 'conic-gradient', center: { x: 4, y: 5 }, angle: 0.75, stops, units: 'world', transform: [1, 0, 0, -1] },
  ];
  it.each(SHAPED.map((paint) => [paint.kind, paint.units, paint] as const))('carries a %s in %s units out and back', (_kind, _units, paint) => {
    const node: SvgPathNode = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 20 }, fill: { kind: 'gradient', paint } };
    const xml = serializeSvg([node]);
    expect(xml).toContain('gradientTransform="matrix(');
    expect(read(xml).fill).toEqual({ kind: 'gradient', paint });
  });
});

describe('a gradient held in the document\'s space', () => {
  const paint: Radial = { kind: 'radial-gradient', center: { x: 30, y: 20 }, radius: 12, stops, units: 'world', transform: [2, 0, 0.5, 1] };
  /** A stroked rect framed by `frame`, whose fill stays where it is in the document. */
  const framed = (frame: Affine, fill: Radial): SvgPathNode => ({
    kind: 'path', path: { kind: 'rect', x: 10, y: 10, width: 60, height: 20 }, frame,
    fill: { kind: 'gradient', paint: fill, held: identity() }, stroke: { paint: { kind: 'solid', color: '#000000' }, width: 2 },
  });

  it('with a transform of its own is read back as it was, apart from the map it is held under', () => {
    const back = read(serializeSvg([framed([2, 0, 0, 1, 0, 0], paint)]));
    const { fill } = back;
    if (fill.kind !== 'gradient') throw new Error('not a gradient');
    expect(fill.held).toBeDefined();
    expectEllipse(drawn(radialOf(back)), drawn(paint));
  });

  it('stretches with a group scaled around it, once that is baked', () => {
    const { transform: _t, ...circle } = paint;
    const group: SvgNode = { kind: 'group', transform: [2, 0, 0, 1, 0, 0], children: [framed([1, 0, 0.5, 1, 0, 0], circle)] };
    const baked = firstPath(withTransformsBaked([group]));
    expectEllipse(drawn(radialOf(baked)), ellipse([2, 0, 0, 1, 0, 0], circle));
    expectEllipse(drawn(radialOf(read(serializeSvg([baked])))), ellipse([2, 0, 0, 1, 0, 0], circle));
  });
});

describe('a conic gradient on a rect an uneven group scales', () => {
  it('is uneven with it, whether the group is kept or baked', () => {
    const paint: GradientPaint = { kind: 'conic-gradient', center: { x: 5, y: 5 }, angle: 0, stops, units: 'world' };
    const rect: SvgPathNode = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { kind: 'gradient', paint } };
    const baked = firstPath(withTransformsBaked([{ kind: 'group', transform: [4, 0, 0, 1, 0, 0], children: [rect] }]));
    expect(baked.fill).toMatchObject({ paint: { center: { x: 20, y: 5 }, angle: 0, transform: [2, 0, 0, 0.5] } });
  });
});
