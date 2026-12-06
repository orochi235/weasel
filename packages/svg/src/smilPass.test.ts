import { describe, expect, it } from 'vitest';
import type { ClipSampledTrack } from '@weasel-js/animator';
import { parseSvg } from './index';

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const read = (body: string) => {
  const result = parseSvg(svg(body));
  return { ...result, tracks: (result.clip?.tracks ?? []) as ClipSampledTrack[] };
};
const keys = (t: ClipSampledTrack) => t.keys.map((k) => [k.t, k.value]);

describe("one pass of a SMIL animation's values", () => {
  it('leaves out, warned, an animation whose from it cannot read, rather than starting from the attribute', () => {
    const { tracks, warnings } = read('<rect id="r" width="30" height="1"/><animate href="#r" attributeName="width" from="oops" to="50" dur="1s"/>');
    expect(tracks).toHaveLength(0);
    expect(warnings).toContain('<animate attributeName="width"> on #r animates from or to a value it cannot read');
  });

  it('paces values by distance whatever keyTimes it gives, as SMIL ignores them for paced', () => {
    const { tracks } = read('<rect id="r" width="1" height="1"/><animate href="#r" attributeName="x" values="0;10;100" calcMode="paced" keyTimes="0;0.5;1" dur="1s" fill="freeze"/>');
    expect(keys(tracks[0])).toEqual([[0, 0], [100, 10], [1000, 100]]);
  });
});
