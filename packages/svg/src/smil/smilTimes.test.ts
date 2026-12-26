import { describe, expect, it } from 'vitest';
import type { ClipSampledTrack, ClipTimelineTrack } from '@weasel-js/animator';
import { parseSvg } from '../index';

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

describe('SMIL with an indefinite simple duration', () => {
  it('holds a set with no dur from its begin on', () => {
    const { clip, tracks } = read('<rect id="r" width="1" height="1" opacity="1"><set attributeName="opacity" to="0.5" begin="1s"/></rect>');
    expect(clip?.loop).toBeUndefined();
    expect(tracks.map((t) => t.keys)).toEqual([[{ t: 1000, value: 0.5 }]]);
  });

  it('holds an animate with no dur at its first value until it ends, then lets go', () => {
    const { tracks } = read('<rect id="r" x="3" width="1" height="1"><animate attributeName="x" values="0;10" end="2s"/></rect>');
    expect(tracks.map((t) => t.keys.map((k) => [k.t, k.value]))).toEqual([[[0, 0], [2000, 3]]]);
  });
});

describe('SMIL finite repeats', () => {
  const keysOf = (t: ClipSampledTrack) => t.keys.map((k) => [k.t, k.value]);

  it('loops a pass as a nested timeline for its whole repeats, then lays out the cut one and lets go', () => {
    const { clip } = read('<rect id="r" x="7" width="1" height="1"><animate attributeName="x" from="0" to="10" begin="1s" dur="1s" repeatCount="2.5"/></rect>');
    const [loop, tail] = clip!.tracks as [ClipTimelineTrack, ClipSampledTrack];
    expect(loop).toMatchObject({ kind: 'timeline', at: 1000, loop: 2, window: [1000, 3000], timeline: { duration: 1000 } });
    expect(keysOf(loop.timeline.tracks[0] as ClipSampledTrack)).toEqual([[0, 0], [1000, 10]]);
    expect(tail.target).toBe('r.x');
    expect(keysOf(tail)).toEqual([[3000, 0], [3500, 5], [3500, 7]]);
    expect(clip!.duration).toBeUndefined();
  });

  it('ends a whole number of repeats on the last value where it freezes', () => {
    const { clip } = read('<rect id="r" width="1" height="1"><animate attributeName="x" from="0" to="10" dur="1s" repeatCount="3" fill="freeze"/></rect>');
    expect(keysOf(clip!.tracks[1] as ClipSampledTrack)).toEqual([[3000, 10]]);
  });

  it('keeps a short cycle repeated for a day to a few keys', () => {
    const { clip } = read('<rect id="r" width="1" height="1"><animate attributeName="x" values="0;10;0" dur="0.1s" repeatDur="24h"/></rect>');
    const keys = clip!.tracks.reduce((n, t) => n + (t.kind === 'sampled' ? t.keys.length : (t as ClipTimelineTrack).timeline.tracks.reduce((m, u) => m + (u as ClipSampledTrack).keys.length, 0)), 0);
    expect(keys).toBeLessThan(10);
    expect(clip!.tracks[0]).toMatchObject({ kind: 'timeline', loop: 864_000 });
  });

  it('warns and stops accumulating past the key budget', () => {
    const { clip, warnings } = read('<rect id="r" width="1" height="1"><animate attributeName="x" by="1" dur="0.1s" repeatDur="24h" accumulate="sum"/></rect>');
    expect(clip!.tracks[0]).toMatchObject({ kind: 'timeline', loop: 864_000 });
    expect(warnings).toContain('<animate attributeName="x"> on #r accumulates over more repeats than the import lays out; each repeat is imported from its first value');
  });
});


describe('SMIL syncbase times', () => {
  const labels = (body: string) => read(`<rect id="r" width="1" height="1"/>${body}`);

  it('leaves unscheduled an animation that begins at the end of one that never ends', () => {
    const { tracks, warnings } = labels('<set id="a" href="#r" attributeName="x" to="5"/><animate id="b" href="#r" attributeName="y" from="0" to="1" dur="1s" begin="a.end"/>');
    expect(tracks.map((t) => t.label)).toEqual(['#a']);
    expect(warnings).toContain("#b begins at #a's end, which never comes");
  });

  it('never fires a repeat(0) reference, since repeat events count from 1', () => {
    const { tracks, warnings } = labels('<animate id="a" href="#r" attributeName="x" from="0" to="1" dur="1s" repeatCount="3"/><animate id="b" href="#r" attributeName="y" from="0" to="1" dur="1s" begin="a.repeat(0)"/>');
    expect(tracks.map((t) => t.label)).not.toContain('#b');
    expect(warnings).toContain("#b begins at #a's repeat 0, which it never reaches");
  });

  it('resolves an animation whose chain came back to one still being resolved, once that one has a time', () => {
    const { tracks, warnings } = labels('<animate id="a" href="#r" attributeName="x" from="0" to="1" dur="1s" begin="b.begin;1s"/><animate id="b" href="#r" attributeName="y" from="0" to="1" dur="1s" begin="a.begin+1s"/>');
    expect(tracks.map((t) => [t.label, t.keys[0].t])).toEqual([['#a', 1000], ['#b', 2000]]);
    expect(warnings.filter((w) => w.startsWith('#b'))).toEqual([]);
  });
});

describe('SMIL max and min', () => {
  it('ends the active duration at max and freezes the value reached there', () => {
    const { tracks } = read('<rect id="r" width="1" height="1"><animate attributeName="x" from="0" to="100" dur="10s" max="2s" fill="freeze"/></rect>');
    expect(tracks[0].keys.at(-1)).toMatchObject({ t: 2000, value: 20 });
  });

  it('warns of a min that would lengthen the active duration', () => {
    const { warnings } = read('<rect id="r" width="1" height="1"><animate attributeName="x" from="0" to="100" dur="1s" min="3s"/></rect>');
    expect(warnings).toContain('<animate attributeName="x"> on #r has a min past its active duration, which the import does not carry; it plays its own');
  });
});
