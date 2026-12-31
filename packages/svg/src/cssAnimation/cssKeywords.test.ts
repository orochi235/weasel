import { describe, expect, it } from 'vitest';
import { sampleTrack, type ClipSampledTrack } from '@weasel-js/animator';
import { boundsOfPath } from '@weasel-js/geom';
import { parseSvg } from '../read/parse';
import type { SvgNode } from '../types';
import { cssTransformMatrix } from './cssTransformTrack';

const parse = (css: string, body: string) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><style>${css}</style>${body}</svg>`);
const valuesOf = (css: string, body: string, target: string) => {
  const { clip, warnings } = parse(css, body);
  expect(warnings).toEqual([]);
  return (clip?.tracks.find((t) => (t as ClipSampledTrack).target === target) as ClipSampledTrack | undefined)?.keys.map((k) => k.value);
};
const boxOf = (css: string, body: string) => {
  const { nodes, warnings } = parse(css, body);
  expect(warnings).toEqual([]);
  let [n]: SvgNode[] = nodes;
  while (n.kind === 'group') [n] = n.children;
  return boundsOfPath((n as Extract<SvgNode, { kind: 'path' }>).path);
};

describe('a CSS-wide keyword', () => {
  const RUN = '#r { animation: k 1s linear both }';

  it.each([
    ['opacity', '0', 'initial', 1], ['opacity', '0', 'inherit', 0.5], ['opacity', '0', 'unset', 1], ['opacity', '0', 'revert', 1], ['opacity', '0', 'revert-layer', 0.25],
    ['stroke-width', '9px', 'unset', 6], ['stroke-width', '9px', 'initial', 1], ['x', '1px', 'initial', 0], ['x', '1px', 'revert-layer', 3],
    ['x', '1px', 'inherit', 20], ['y', '1px', 'inherit', 50], ['fill', '#000', 'inherit', [1, 0, 0, 1]], ['display', 'none', 'initial', 1],
  ])('in a keyframe of %s from %s stands for its value: %s', (prop, from, keyword, value) => {
    expect(valuesOf(`@keyframes k { from { ${prop}: ${from} } to { ${prop}: ${keyword} } } ${RUN}`,
      '<g opacity=".5" fill="red" stroke-width="6" font-size="10" style="x: 2em; y: 50%"><rect id="r" x="3" width="9" height="9" opacity=".25" font-size="40"/></g>', `r.${prop}`)?.at(-1)).toEqual(value);
  });

  it('in a keyframe of d or transform stands for the element\'s, its parent\'s, or none', () => {
    const d = (word: string) => valuesOf(`@keyframes k { from { d: path("M0 0L5 0") } to { d: ${word} } } ${RUN}`, '<g style="d: path(\'M1 1L2 2\')"><path id="r" d="M0 0L9 0"/></g>', 'r.d')?.at(-1);
    expect(['initial', 'inherit', 'revert-layer'].map(d)).toEqual(['', 'M1 1L2 2', 'M0 0L9 0']);
    const x = (word: string) => (valuesOf(`@keyframes k { from { transform: translateX(9px) } to { transform: ${word} } } ${RUN}`,
      '<g style="transform: translateX(10%)"><rect id="r" width="9" height="9" transform="translate(4 0)"/></g>', 'r.transform.css:t')?.at(-1) as number[])[2];
    expect(['initial', 'unset', 'inherit', 'revert-layer'].map(x)).toEqual([0, 0, 20, 4]);
  });

  it('takes an em the parent gives a transform or its origin at the parent\'s font size', () => {
    const rect = (style: string) => '<g font-size="20" style="transform: translateX(1em); transform-origin: 2em 1em">'
      + `<rect id="r" width="10" height="10" font-size="50" style="${style}"/></g>`;
    expect(boxOf('', rect('transform: inherit')).x).toBe(40);
    expect(boxOf('', rect('transform-origin: inherit; transform: scale(2)'))).toMatchObject({ x: -20, y: -20, width: 20 });
    expect((valuesOf(`@keyframes k { from { transform: none } to { transform: inherit } } ${RUN}`, rect(''), 'r.transform.css:t')?.at(-1) as number[])[2]).toBe(20);
  });

  it('names no animation, or the parent\'s', () => {
    const rect = (style: string) => parse('@keyframes k { to { opacity: 0 } }', `<g style="animation: k 2s 1s; "><rect id="r" width="9" height="9" style="${style}"/></g>`);
    for (const style of ['animation: initial', 'animation: k 1s; animation-name: unset']) {
      const { clip, warnings } = rect(style);
      expect([clip!.tracks.length, warnings]).toEqual([1, []]);
    }
    expect((rect('animation: inherit').clip!.tracks[1] as ClipSampledTrack).keys.map((k) => k.t)).toEqual([0, 1000, 3000, 3000]);
  });

  it('gives a shape its parent\'s CSS geometry, a percentage of its own viewport and an em of the parent\'s font', () => {
    const rect = '<rect style="width: inherit" width="5" height="10" font-size="50"/>';
    expect(boxOf('', `<g style="width: 80px">${rect}</g>`).width).toBe(80);
    expect(boxOf('', `<g style="width: 25%">${rect}</g>`).width).toBe(50);
    expect(boxOf('', `<g font-size="10" style="width: 3em">${rect}</g>`).width).toBe(30);
    expect(boxOf('', `<g width="80" style="width: 60px"><g style="width: inherit">${rect}</g></g>`).width).toBe(60);
  });

  it('places a transform\'s origin at the center for initial, and the parent\'s for inherit', () => {
    const rect = (style: string) => `<rect x="40" y="30" width="10" height="10" style="${style}"/>`;
    expect(boxOf('', rect('transform-box: fill-box; transform-origin: initial; transform: scale(2)'))).toMatchObject({ x: 35, y: 25, width: 20 });
    expect(boxOf('', rect('transform-box: fill-box; transform-origin: revert; transform: scale(2)'))).toMatchObject({ x: 40, y: 30, width: 20 });
    const inherited = boxOf('', `<g style="transform-origin: 50% 50%; transform-box: fill-box">${rect('transform-origin: inherit; transform-box: inherit; transform: scale(3)')}</g>`);
    expect(inherited).toMatchObject({ x: 30, y: 20, width: 30 });
    expect(boxOf('', `<g style="transform: translateX(10%)">${rect('transform: inherit')}</g>`)).toMatchObject({ x: 80 });
  });

  it('leaves a percentage translation its box where the origin cannot be read', () => {
    const { clip, warnings, nodes } = parse('@keyframes k { to { transform: translateX(50%) } } #r { animation: k 1s linear both; transform-origin: 2ch 0 }',
      '<rect id="r" width="9" height="9"/><rect width="9" height="9" style="transform-origin: 2ch 0; transform: translateX(50%)"/>');
    const track = clip!.tracks[0] as ClipSampledTrack;
    expect(cssTransformMatrix(track.target!.split('.transform.')[1], sampleTrack({ kind: 'sampled', keys: track.keys } as never, 1000) as number[])).toEqual([1, 0, 0, 1, 100, 0]);
    expect(boundsOfPath((nodes[1] as Extract<SvgNode, { kind: 'path' }>).path).x).toBe(100);
    expect(warnings).toHaveLength(2);
  });
});
