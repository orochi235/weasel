import { describe, expect, it } from 'vitest';
import type { ClipSampledTrack } from '@weasel-js/animator';
import { parseSvg } from '../index';

/** The keys of the one track of `#r`, `body`'s, under `css`, and what the import warns of. */
const read = (css: string, body: string) => {
  const { clip, warnings } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><style>${css}</style>${body}</svg>`);
  return { keys: (clip?.tracks[0] as ClipSampledTrack | undefined)?.keys, warnings };
};

describe('an animation longhand in a keyframe', () => {
  it.each([
    ['initial', { bezier: [0.25, 0.1, 0.25, 1] }], ['unset', { bezier: [0.25, 0.1, 0.25, 1] }], ['revert', { bezier: [0.25, 0.1, 0.25, 1] }],
    ['inherit', { steps: 3, jump: 'end' }], ['revert-layer', undefined],
  ])('eases by what `animation-timing-function: %s` comes to', (word, easing) => {
    const { keys, warnings } = read(`@keyframes k { from { opacity: 0; animation-timing-function: ${word} } to { opacity: 1 } } #r { animation: k 1s linear both }`,
      '<g style="animation-timing-function: steps(3), linear"><rect id="r" width="9" height="9"/></g>');
    expect([keys?.[1].easing, warnings]).toEqual([easing, []]);
  });

  const add = 'animation-composition: add';
  const own = '<rect id="r" x="20" width="9" height="9" transform="translate(5 0)"/>';
  const xs = (frames: string, on = '') => {
    const { keys, warnings } = read(`@keyframes k { ${frames} } #r { animation: k 1s linear both; ${on} }`, own);
    expect(warnings).toEqual([]);
    return keys?.map((k) => k.value);
  };

  it('composites each keyframe as it says, or else as the animation does', () => {
    expect(xs(`from { x: 0px; ${add} } to { x: 10px; ${add} }`)).toEqual([20, 30]);
    expect(xs(`from { x: 1px } to { x: 10px; ${add} }`)).toEqual([1, 30]);
    expect(xs(`to { x: 10px; ${add} }`)).toEqual([20, 30]);
    for (const word of ['replace', 'initial', 'inherit']) expect(xs(`from { x: 1px } to { x: 10px; animation-composition: ${word} }`, add)).toEqual([21, 10]);
    expect(xs('from { x: 1px } to { x: 10px; animation-composition: revert-layer }', add)).toEqual([21, 30]);
    // The translate of each: its x after the origin's two numbers.
    const moved = xs(`from { transform: translateX(1px) translateX(2px) } to { transform: translateX(10px); ${add} }`) as number[][];
    expect(moved.map((v) => v[2] + v[4])).toEqual([3, 15]);
  });

  it('adds onto another animation where every keyframe composites, and says where only some do', () => {
    const two = (frames: string) => read(`@keyframes a { from { opacity: 0 } to { opacity: .5 } } @keyframes b { ${frames} } #r { animation: a 1s linear, b 1s linear }`, own).warnings;
    expect(two(`to { opacity: .1; ${add} }`)).toEqual([]);
    expect(two(`from { opacity: 0 } to { opacity: .1; ${add} }`)).toContainEqual(expect.stringContaining('composites opacity by add'));
  });
});
