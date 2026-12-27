import { describe, expect, it } from 'vitest';
import { transformOriginOf, referenceBoxOf } from './cssTransformBox';
import { userBoxOf } from './cssUserBox';
import { parseSvg } from '../index';

const docOf = (body: string, attrs = 'viewBox="0 0 400 400"') =>
  new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${attrs}>${body}</svg>`, 'image/svg+xml');
/** The box of `#r` in `body`, its strokes counted where `stroke`. */
const boxOf = (body: string, stroke = false) => {
  const b = userBoxOf(docOf(body).getElementById('r')!, stroke);
  return b && [b.x, b.y, b.width, b.height];
};
const near = (got: readonly number[] | null, want: readonly number[], digits = 2): void => {
  expect(got).not.toBeNull();
  want.forEach((x, i) => expect(got![i], `[${i}] of ${JSON.stringify(got)}`).toBeCloseTo(x, digits));
};

describe('userBoxOf', () => {
  it('counts what a stroke covers: its caps, its miters, and its round corners', () => {
    const line = (more = '') => `<line id="r" x2="100" stroke="red" stroke-width="20" ${more}/>`;
    near(boxOf(line(), true), [0, -10, 100, 20]);
    near(boxOf(line('stroke-linecap="square"'), true), [-10, -10, 120, 20]);
    near(boxOf(line('stroke-dasharray="1 1000"'), true), [0, -10, 100, 20]);
    const triangle = (join: string) => boxOf(`<polygon id="r" points="0,20 10,0 20,20" stroke="red" stroke-width="4" stroke-linejoin="${join}"/>`, true)![1];
    expect(triangle('miter')).toBeCloseTo(-2 * Math.sqrt(5), 2);
    expect(triangle('round')).toBeCloseTo(-2, 1);
    near(boxOf('<circle id="r" r="10" stroke="red" stroke-width="4"/>', true), [-12, -12, 24, 24]);
    near(boxOf('<circle id="r" r="10" stroke="none" stroke-width="4"/>', true), [-10, -10, 20, 20]);
  });

  it('measures a child through its transform, not the child\'s own box', () => {
    near(boxOf('<g id="r"><circle cx="5" cy="5" r="10" transform="rotate(45 5 5)"/></g>'), [-5, -5, 20, 20]);
    near(boxOf('<g id="r"><g transform="scale(2)"><circle r="10" stroke="red" stroke-width="4" transform="rotate(45)"/></g></g>', true), [-24, -24, 48, 48]);
  });

  it('measures what a <use> draws, at its place and with what it inherits from there', () => {
    const defs = '<defs><rect id="s" width="20" height="10"/><symbol id="y"><rect x="1" width="5" height="5"/></symbol></defs>';
    near(boxOf(`${defs}<g id="r"><use href="#s" x="5" y="6"/></g>`), [5, 6, 20, 10]);
    near(boxOf(`${defs}<use id="r" xlink:href="#s" x="5" stroke="red" stroke-width="2"/>`, true), [4, -1, 22, 12]);
    near(boxOf(`${defs}<g id="r"><use href="#y" transform="translate(10 0)"/></g>`), [11, 0, 5, 5]);
    // A reference cycle draws nothing.
    near(boxOf('<g id="r"><rect width="3" height="3"/><use href="#r"/></g>'), [0, 0, 3, 3]);
  });

  it('gives up on references that copy without end', () => {
    const doubling = Array.from({ length: 40 }, (_, i) => `<g id="d${i + 1}"><use href="#d${i}"/><use href="#d${i}"/></g>`).join('');
    expect(boxOf(`<defs><rect id="d0" width="1" height="1"/>${doubling}</defs><g id="r"><use href="#d40"/></g>`)).toBeNull();
  });
});

describe('transformOriginOf', () => {
  const rootOf = (attrs: string) => transformOriginOf(docOf('', attrs).documentElement);

  it('turns the outermost <svg> about the center of its own box', () => {
    expect(rootOf('viewBox="0 0 200 100"').origin).toEqual([100, 50]);
    expect(rootOf('viewBox="10 20 200 100" width="20" height="10"').origin).toEqual([110, 70]);
    expect(rootOf('width="100" height="60"').origin).toEqual([50, 30]);
    expect(rootOf('viewBox="10 20 200 100" style="transform-origin: right 10px"').origin).toEqual([210, 30]);
    const nested = docOf('<svg id="r" width="50" height="50"/>');
    expect(transformOriginOf(nested.getElementById('r')!).origin).toEqual([0, 0]);
    expect(referenceBoxOf(nested.getElementById('r')!)).toEqual({ x: 0, y: 0, width: 400, height: 400 });
  });

  it('draws the outermost <svg>\'s own transform about its center, from CSS and from its attribute', () => {
    const at = (attrs: string) => {
      const { nodes } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" ${attrs}><rect width="10" height="20"/></svg>`);
      return JSON.stringify(nodes);
    };
    const plain = at('style="transform: translate(100px, 0) rotate(90deg); transform-origin: 0 0"');
    expect(at('style="transform: rotate(90deg)"')).toBe(plain);
    expect(at('transform="rotate(90)"')).toBe(plain);
  });

  it('reads an origin in any length unit, at the element\'s font size', () => {
    const origin = (css: string) => transformOriginOf(docOf(`<rect id="r" style="${css}"/>`).getElementById('r')!);
    expect(origin('font-size: 20px; transform-origin: 2em 1em').origin).toEqual([40, 20]);
    expect(origin('transform-origin: 1in 50%').origin).toEqual([96, 200]);
    expect(origin('transform-origin: 1ch 0')).toMatchObject({ origin: [0, 0], error: expect.any(String) as string });
  });
});
