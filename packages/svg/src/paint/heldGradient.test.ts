import { describe, expect, it } from 'vitest';
import { asPaint, registerPaintKind } from '@weasel-js/paint-kinds';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgNode } from '../types';

/** Where the linear gradient filling the one shape of a document with `defs` runs, in the shape's coordinates. */
const spanOf = (defs: string, fill: string): unknown => {
  const { nodes, warnings } = parseSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzl="urn:weasel-js:svg">${defs}<rect width="10" height="10" fill="${fill}"/></svg>`,
  );
  expect(warnings).toEqual([]);
  const { from, to } = (nodes[0] as unknown as { fill: { paint: { from: { x: number }; to: { x: number } } } }).fill.paint;
  return [from.x, to.x];
};
const STOPS = '<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/>';
const gradient = (id: string, x: number, more = ''): string =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x}" y1="0" x2="${x + 10}" y2="0" ${more}>${STOPS}</linearGradient>`;

describe("a held gradient's transform", () => {
  it('comes from its template where it states none', () => {
    expect(spanOf(
      `<linearGradient id="t" gradientTransform="translate(40 0)" wzl:held="true"/>${gradient('g', 0, 'href="#t" wzl:held="true"')}`, 'url(#g)',
    )).toEqual([40, 50]);
  });

  it('moves no other gradient whose id decodes to its own', () => {
    const defs = gradient('a%20b', 0) + gradient('a b', 100, 'gradientTransform="translate(40 0)" wzl:held="true"');
    expect(spanOf(defs, 'url(#a%20b)')).toEqual([0, 10]);
    expect(spanOf(gradient('a b', 100, 'gradientTransform="translate(40 0)" wzl:held="true"'), 'url(#a%20b)')).toEqual([140, 150]);
  });
});

describe('a held gradient whose kind writes its own def', () => {
  const PAINT = { kind: 'linear-gradient', units: 'world', from: { x: 0, y: 0 }, to: { x: 10, y: 0 }, stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }] };
  const node = {
    kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, frame: [2, 0, 0, 1, 0, 0],
    fill: { kind: 'gradient', paint: PAINT, held: [0.5, 0, 0, 1, 0, 0] },
  } as unknown as SvgNode;
  const exported = (toSvg: (id: string) => string): { svg: string; warnings: string[] } => {
    const dispose = registerPaintKind({ id: 'linear-gradient', label: 'Linear', seed: (color) => asPaint({ ...PAINT, color }), colorOf: () => '#ff0000', toSvg });
    const warnings: string[] = [];
    try {
      return { svg: serializeSvg([node], { onWarn: (m) => warnings.push(m) }), warnings };
    } finally {
      dispose();
    }
  };

  it('is written by it, under the transform that holds it', () => {
    const { svg, warnings } = exported((id) => `<linearGradient id="${id}" data-own="1"><stop offset="0"/></linearGradient>`);
    expect(svg).toMatch(/<linearGradient id="grad0" data-own="1" gradientTransform="matrix\([^)]*\)" wzl:held="true"><stop/);
    expect(warnings).toEqual([]);
  });

  it('keeps a transform of its own inside that one', () => {
    expect(exported((id) => `<pattern id='${id}' patternTransform='rotate(9)'/>`).svg)
      .toMatch(/<pattern id='grad0' patternTransform="matrix\([^)]*\) rotate\(9\)" wzl:held="true"\/>/);
  });

  it('warns where its element takes no transform', () => {
    const { svg, warnings } = exported((id) => `<solidColor id="${id}"/>`);
    expect(svg).toContain('<solidColor id="grad0"/>');
    expect(warnings).toEqual([expect.stringContaining('takes no transform')]);
  });
});
