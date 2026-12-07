import { describe, expect, it } from 'vitest';
import type { ClipSampledTrack } from '@weasel-js/animator';
import { parseSvg } from './parse';

const firstValue = (css: string, body: string, target: string): unknown => {
  const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><style>${css}</style>${body}</svg>`);
  return (parsed.clip?.tracks.find((t) => (t as ClipSampledTrack).target === target) as ClipSampledTrack | undefined)?.keys[0].value;
};

describe('an animation\'s underlying value', () => {
  it('is the initial value where author CSS reverts the presentation attribute', () => {
    expect(firstValue('@keyframes f { to { opacity: 0.5 } } #r { opacity: revert; animation: f 1s linear forwards }',
      '<rect id="r" opacity="0.25" width="10" height="10"/>', 'r.opacity')).toBe(1);
  });

  it('resolves a currentColor paint to the color it computes to', () => {
    expect(firstValue('@keyframes f { to { fill: #00f } } #r { animation: f 1s linear forwards }',
      '<rect id="r" color="red" fill="currentColor" width="10" height="10"/>', 'r.fill')).toEqual([1, 0, 0, 1]);
  });

  it('computes an inherited font-relative stroke width against the font size where it is set', () => {
    expect(firstValue('@keyframes f { to { stroke-width: 10px } } #p { animation: f 1s linear forwards }',
      '<g font-size="20" stroke-width="2em"><path id="p" d="M0 0L10 0" stroke="black"/></g>', 'p.stroke-width')).toBe(40);
  });
});
