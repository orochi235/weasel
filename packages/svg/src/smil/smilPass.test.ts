import { describe, expect, it } from 'vitest';
import { sampleTrack, type ClipSampledTrack, type SampledTrack } from '@weasel-js/animator';
import { parseSvg } from '../index';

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

  it('leaves out, warned, keyTimes that do not start at 0, rise, and end at 1 where the values interpolate', () => {
    const { tracks, warnings } = read(
      '<rect id="r" width="1" height="1"/>'
      + '<set id="a" href="#r" attributeName="display" to="none" dur="1s"/>'
      + '<animate id="b" href="#r" attributeName="display" values="inline;none" keyTimes="0.2;0.5" calcMode="discrete" dur="1s" end="0.1s"/>'
      + '<animate id="c" href="#r" attributeName="x" values="0;5;10" keyTimes="0;0.6;0.4" dur="1s"/>'
      + '<animate id="d" href="#r" attributeName="x" values="0;10" keyTimes="0;0.5" dur="1s"/>',
    );
    expect(tracks.map((t) => t.label)).toEqual(['#a']);
    expect(warnings.filter((w) => w.includes('keyTimes'))).toEqual(['#b', '#c', '#d'].map((id) => `${id} has keyTimes that do not run from 0 in order, to 1 where its values interpolate; it is not imported`));
  });

  // What each calcMode reads: keyTimes unless it is paced, and keySplines, one for each segment, for spline alone.
  it.each(['linear', 'discrete', 'paced', 'spline'].flatMap((mode) => ['none', 'matching', 'mismatched'].flatMap((times) => ['none', 'matching', 'mismatched'].map((splines) => [mode, times, splines] as const))))(
    'judges calcMode="%s" with %s keyTimes and %s keySplines by the attributes that mode reads', (mode, times, splines) => {
      const CASES: [string, string[]][] = [['x', ['5']], ['x', ['0', '10', '100']], ['display', ['inline', 'none', 'inline']]];
      for (const [attribute, values] of CASES) {
        const n = values.length;
        const keyTimes = { none: '', matching: ` keyTimes="${n === 1 ? '0' : '0;0.5;1'}"`, mismatched: ' keyTimes="0;1"' }[times];
        const keySplines = { none: '', matching: n === 1 ? '' : ' keySplines="0 0 1 1;0.4 0 1 1"', mismatched: ' keySplines="0 0 1"' }[splines];
        const { tracks, warnings } = read(`<rect id="r" width="1" height="1"/><animate href="#r" attributeName="${attribute}" values="${values.join(';')}" calcMode="${mode}"${keyTimes}${keySplines} dur="1s" fill="freeze"/>`);
        const badTimes = mode !== 'paced' && times === 'mismatched';
        const badSplines = mode === 'spline' && n > 1 && splines !== 'matching';
        expect(tracks).toHaveLength(badTimes || badSplines ? 0 : 1);
        expect(warnings.some((w) => w.includes(badTimes ? 'keyTimes that do not match' : 'keySplines that do not match'))).toBe(badTimes || badSplines);
      }
    });

  it('holds the one point of a motion through its interval, whatever keyTimes an editor left', () => {
    const { tracks } = read('<rect id="r" width="1" height="1"/><animateMotion href="#r" values="3,4" keyTimes="0;1" dur="1s" fill="freeze"/>');
    expect(keys(tracks[0])).toEqual([[0, [3, 4]], [1000, [3, 4]]]);
  });

  it('adds a by animation onto the attribute once, additive or not', () => {
    const { tracks, warnings } = read(
      '<rect id="r" x="20" y="20" width="1" height="1"/>'
      + '<animate href="#r" attributeName="x" by="10" additive="sum" dur="1s" fill="freeze"/>'
      + '<animate href="#r" attributeName="y" by="10" dur="1s" fill="freeze"/>',
    );
    expect(tracks.map(keys)).toEqual([[[0, 20], [1000, 30]], [[0, 20], [1000, 30]]]);
    expect(warnings).toEqual([]);
  });

  it('cuts a path morph partway through its pass at the shape it has reached', () => {
    const { tracks } = read('<path id="p" d="M0 0L10 0"><animate attributeName="d" from="M0 0L10 0" to="M0 0L30 0" dur="2s" repeatCount="0.5" fill="freeze"/></path>');
    expect(keys(tracks[0])).toEqual([[0, 'M0 0L10 0'], [1000, 'M0 0L20 0']]);
  });

  it('keeps the easing of a pass cut partway through its last segment', () => {
    const { tracks } = read('<rect id="r" width="1" height="1"><animate attributeName="x" from="0" to="100" dur="2s" calcMode="spline" keySplines="0.42 0 1 1" repeatCount="0.5" fill="freeze"/></rect>');
    const whole: SampledTrack<number> = { kind: 'sampled', keys: [{ t: 0, value: 0 }, { t: 2000, value: 100, easing: { bezier: [0.42, 0, 1, 1] } }] };
    const cut = { kind: 'sampled', keys: tracks[0].keys } as SampledTrack<number>;
    expect(cut.keys.at(-1)).toMatchObject({ t: 1000, value: expect.closeTo(sampleTrack(whole, 1000)!, 5) });
    for (const ms of [250, 500, 750]) expect(sampleTrack(cut, ms)).toBeCloseTo(sampleTrack(whole, ms)!, 3);
  });
});
