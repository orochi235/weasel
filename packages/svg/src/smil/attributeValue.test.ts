import { describe, expect, it } from 'vitest';
import { parseSvg } from '../index';
import { smilValue } from './smilValues';

const valuesOf = (svg: string, target: string): unknown[] | undefined => {
  const track = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${svg}</svg>`).clip?.tracks
    .find((t) => (t as { target?: string }).target === target) as { keys: { value: unknown }[] } | undefined;
  return track?.keys.map((k) => k.value);
};

describe('animated stroke values', () => {
  it('reads a dash list\'s none in any case, in SMIL and in CSS keyframes', () => {
    expect(smilValue('dashes', 'NONE')).toEqual([]);
    expect(valuesOf(
      '<style>@keyframes k { from { stroke-dasharray: NONE } to { stroke-dasharray: 4 2 } } #p { animation: k 1s linear forwards }</style>'
      + '<path id="p" d="M0 0L9 0" stroke="#000"/>',
      'p.stroke-dasharray',
    )).toEqual([[0, 0], [4, 2], [4, 2]]);
  });

  it('reads display none in any case as hidden', () => {
    expect(smilValue('display', ' NONE ')).toBe(0);
    expect(valuesOf('<rect id="r" width="5" height="5"><set attributeName="display" to="NONE" dur="1s"/></rect>', 'r.display')?.[0]).toBe(0);
  });

  it('reads currentColor as the target\'s color, in SMIL and in CSS keyframes, and as the inherited one for color', () => {
    const [red, green, blue] = [[1, 0, 0, 1], [0, 1, 0, 1], [0, 0, 1, 1]];
    const smil = (attr: string) => valuesOf(
      `<g color="lime"><rect id="r" width="5" height="5" color="red"><animate attributeName="${attr}" from="currentColor" to="blue" dur="1s" fill="freeze"/></rect></g>`, `r.${attr}`,
    );
    expect(smil('fill')).toEqual([red, blue]);
    expect(smil('color')).toEqual([green, blue]);
    expect(valuesOf(
      '<style>@keyframes k { from { stroke: CurrentColor } to { stroke: blue } } #r { color: red; animation: k 1s linear forwards }</style><rect id="r" width="5" height="5"/>',
      'r.stroke',
    )).toEqual([red, blue]);
  });

  it('repeats an odd dash list, so it interpolates to an even one', () => {
    expect(smilValue('dashes', '4')).toEqual([4, 4]);
    expect(valuesOf(
      '<path id="p" d="M0 0L9 0" stroke="#000"><animate attributeName="stroke-dasharray" from="4" to="8 8" dur="1s" fill="freeze"/></path>',
      'p.stroke-dasharray',
    )).toEqual([[4, 4], [8, 8]]);
  });

  it('reads em stroke widths, dashes, and offsets at the target\'s font size', () => {
    const path = (attr: string, values: string) => `<path id="p" d="M0 0L9 0" stroke="#000" font-size="20"><animate attributeName="${attr}" values="${values}" dur="1s" fill="freeze"/></path>`;
    expect(valuesOf(path('stroke-width', '0.1em;0.3em'), 'p.stroke-width')).toEqual([2, 6]);
    expect(valuesOf(path('stroke-dasharray', '1em 2em;2em 1em'), 'p.stroke-dasharray')).toEqual([[20, 40], [40, 20]]);
    expect(valuesOf(path('stroke-dashoffset', '0.5em;0'), 'p.stroke-dashoffset')).toEqual([10, 0]);
  });
});
