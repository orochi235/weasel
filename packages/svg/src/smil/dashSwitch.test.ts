import { describe, expect, it } from 'vitest';
import { sampleTrack, type ClipSampledTrack } from '@weasel-js/animator';
import { parseSvg } from '../index';

/** The dash track `body` animates `#p` by, sampled at `t`. */
function dashesOf(body: string): (t: number) => unknown {
  const { clip, warnings } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
  expect(warnings).toEqual([]);
  const track = clip!.tracks[0] as ClipSampledTrack;
  return (t) => sampleTrack({ kind: 'sampled', keys: track.keys } as never, t);
}
const css = (keyframes: string, animation = 'k 1s linear forwards', attrs = '') => dashesOf(
  `<style>@keyframes k { ${keyframes} } #p { animation: ${animation} }</style><path id="p" d="M0 0L9 0" stroke="#000" ${attrs}/>`,
);
const smil = (attrs: string) => dashesOf(`<path id="p" d="M0 0L9 0" stroke="#000"><animate attributeName="stroke-dasharray" dur="1s" fill="freeze" ${attrs}/></path>`);
const at = (dashes: (t: number) => unknown, ...ts: number[]) => ts.map(dashes);

const SOLID = [0, 0];
const LIST = [8, 4];

describe('a dash animation between none and a pattern', () => {
  it('turns over halfway in CSS and SMIL, whichever way it goes', () => {
    const to = 'stroke-dasharray: 8 4';
    expect(at(css(`from { stroke-dasharray: none } to { ${to} }`), 250, 499, 501, 750)).toEqual([SOLID, SOLID, LIST, LIST]);
    expect(at(css(`from { ${to} } to { stroke-dasharray: none }`), 250, 750)).toEqual([LIST, SOLID]);
    expect(at(smil('values="none;8 4"'), 250, 499, 501, 750)).toEqual([SOLID, SOLID, LIST, LIST]);
  });

  it('counts an element\'s own none where a keyframe is missing', () => {
    expect(at(css('to { stroke-dasharray: 8 4 }'), 250, 750)).toEqual([SOLID, LIST]);
    expect(at(smil('to="8 4"'), 250, 750)).toEqual([SOLID, LIST]);
  });

  it('turns over where the easing is halfway, not the clock', () => {
    const from = 'from { stroke-dasharray: none } to { stroke-dasharray: 8 4 }';
    // ease-in reaches half its progress past 60% of its time.
    expect(at(css(from, 'k 1s ease-in forwards'), 600, 750)).toEqual([SOLID, LIST]);
    expect(at(css(from, 'k 1s steps(4, start) forwards'), 200, 300)).toEqual([SOLID, LIST]);
    expect(at(css(from, 'k 1s step-start forwards'), 1)).toEqual([LIST]);
    // Past half, back under it, and past it again.
    expect(at(css(from, 'k 1s linear(0, 1, 0, 1) forwards'), 100, 333, 667, 900)).toEqual([SOLID, LIST, SOLID, LIST]);
  });

  it('turns over however briefly the easing is past halfway, and however near its end', () => {
    const from = 'from { stroke-dasharray: none } to { stroke-dasharray: 8 4 }';
    expect(at(css(from, 'k 1s linear(0 99.8%, 1 100%) forwards'), 998, 999.5)).toEqual([SOLID, LIST]);
    expect(at(css(from, 'k 1s linear(0 50%, 1 50.1%, 0 50.2%) forwards'), 500, 501, 502, 999)).toEqual([SOLID, LIST, SOLID, SOLID]);
    expect(at(css(from, 'k 1s linear(0, 1 99.8%, 0 99.9%, 0) forwards'), 990, 999.5, 1000)).toEqual([LIST, SOLID, SOLID]);
  });

  it('turns back at the same place on an alternate pass', () => {
    const dashes = css('from { stroke-dasharray: none } to { stroke-dasharray: 8 4 }', 'k 1s ease-in 2 alternate forwards');
    expect(at(dashes, 600, 750, 1250, 1400)).toEqual([SOLID, LIST, LIST, SOLID]);
  });

  it('still interpolates between two patterns of the same animation', () => {
    const dashes = css('from { stroke-dasharray: none } 50% { stroke-dasharray: 8 4 } to { stroke-dasharray: 16 8 }');
    expect(at(dashes, 200, 300, 750)).toEqual([SOLID, LIST, [12, 6]]);
    expect(at(smil('values="none;8 4;16 8"'), 200, 300, 750)).toEqual([SOLID, LIST, [12, 6]]);
  });
});
