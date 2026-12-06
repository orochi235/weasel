import { describe, expect, it } from 'vitest';
import type { ClipSampledTrack } from '@weasel-js/animator';
import { parseSvg } from './index';

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const read = (body: string) => {
  const result = parseSvg(svg(body));
  return { ...result, tracks: (result.clip?.tracks ?? []) as ClipSampledTrack[] };
};

describe('SMIL end times', () => {
  it('plays nothing where an animation ends where it begins', () => {
    const { clip, warnings } = read('<rect id="r" width="1" height="1"/><animate href="#r" attributeName="x" from="0" to="9" begin="1s" end="1s" dur="3s"/>');
    expect(clip).toBeUndefined();
    expect(warnings).toContain('<animate attributeName="x"> on #r ends where it begins; it plays nothing');
  });

  it('ends at the first end at or after its begin, and plays nothing where every end comes before it', () => {
    const { tracks } = read('<rect id="r" width="1" height="1"/><animate href="#r" attributeName="x" from="0" to="10" begin="1s" end="0.5s; 1.5s" dur="1s" fill="freeze"/>');
    expect(tracks[0].keys.at(-1)).toMatchObject({ t: 1500, value: 5 });
    expect(read('<rect id="r" width="1" height="1"/><animate href="#r" attributeName="x" from="0" to="10" begin="1s" end="0.5s" dur="1s"/>').clip).toBeUndefined();
  });
});

describe('SMIL document order', () => {
  it('lists animations of different tags in document order, so the later one wins', () => {
    const { tracks } = read(
      '<rect id="r" width="1" height="1"/>'
      + '<set id="a" href="#r" attributeName="opacity" to="0.5" dur="1s"/>'
      + '<animate id="b" href="#r" attributeName="opacity" from="0" to="1" dur="1s"/>',
    );
    expect(tracks.map((t) => t.label)).toEqual(['#a', '#b']);
  });
});
