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
});
