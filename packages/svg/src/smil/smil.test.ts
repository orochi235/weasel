import { describe, expect, it } from 'vitest';
import type { ClipSampledTrack, ClipTimelineTrack } from '@weasel-js/animator';
import type { BezierEasing } from '@weasel-js/geom';
import { parseSvg } from '../index';
import { clockValue, timeList } from './smilTime';

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${body}</svg>`;
const read = (body: string) => {
  const result = parseSvg(svg(body));
  return { ...result, tracks: (result.clip?.tracks ?? []) as ClipSampledTrack[] };
};
const keys = (t: ClipSampledTrack) => t.keys.map((k) => [k.t, k.value]);

describe('SMIL clock values', () => {
  it('reads full and partial clocks, and counts in each unit', () => {
    expect(['02:30:03', '01:02.5', '3.2h', '45min', '30s', '5ms', '12.467'].map(clockValue))
      .toEqual([9_003_000, 62_500, 11_520_000, 2_700_000, 30_000, 5, 12_467]);
    expect(clockValue('soon')).toBeNull();
  });

  it('reads begin lists of offsets, syncbases, and what it has no clock for', () => {
    expect(timeList('1s; -0.5s; a.end+2s; b\\.c.begin; a.repeat(2)-1s; click; r.click; accessKey(a); indefinite')).toEqual([
      { kind: 'offset', ms: 1000 }, { kind: 'offset', ms: -500 },
      { kind: 'sync', id: 'a', edge: 'end', ms: 2000 }, { kind: 'sync', id: 'b.c', edge: 'begin', ms: 0 },
      { kind: 'repeat', id: 'a', n: 2, ms: -1000 },
      { kind: 'other', raw: 'click' }, { kind: 'other', raw: 'r.click' }, { kind: 'other', raw: 'accessKey(a)' }, { kind: 'other', raw: 'indefinite' },
    ]);
  });
});

describe('SMIL as a clip', () => {
  it('has none for a document without animation', () => {
    expect(parseSvg(svg('<rect width="1" height="1"/>')).clip).toBeUndefined();
  });

  it('names a track by its target node and attribute, giving an unnamed target an id', () => {
    const { nodes, tracks } = read('<circle r="5"><animate attributeName="r" from="5" to="9" dur="2s" fill="freeze"/></circle>');
    expect(nodes[0].id).toBe('smil-1');
    expect(tracks[0].target).toBe('smil-1.r');
    expect(keys(tracks[0])).toEqual([[0, 5], [2000, 9]]);
  });

  it('targets an href, and spreads values evenly or by keyTimes', () => {
    const { tracks } = read(
      '<rect id="r" width="1" height="1" opacity="1"/>'
      + '<animate href="#r" attributeName="opacity" values="0;1;0.5" dur="1s" fill="freeze"/>'
      + '<animate href="#r" attributeName="opacity" values="0;1;0.5" keyTimes="0;0.2;1" dur="1s" fill="freeze"/>',
    );
    expect(keys(tracks[0])).toEqual([[0, 0], [500, 1], [1000, 0.5]]);
    expect(keys(tracks[1])).toEqual([[0, 0], [200, 1], [1000, 0.5]]);
  });

  it('eases each segment by its keySpline, and steps a discrete one', () => {
    const { tracks } = read(
      '<rect id="r" width="1" height="1"/>'
      + '<animate href="#r" attributeName="x" values="0;10" calcMode="spline" keySplines="0.4 0 0.2 1" dur="1s" fill="freeze"/>'
      + '<animate href="#r" attributeName="x" values="0;10" calcMode="discrete" dur="1s" fill="freeze"/>',
    );
    expect(tracks[0].keys[1].easing).toEqual({ bezier: [0.4, 0, 0.2, 1] });
    expect(tracks[1].keys.map((k) => [k.t, k.value, k.easing])).toEqual([[0, 0, undefined], [500, 10, { steps: 1 }], [1000, 10, { steps: 1 }]]);
  });

  it('paces values by how far apart they are', () => {
    const { tracks } = read('<rect id="r" width="1" height="1"/><animate href="#r" attributeName="x" values="0;30;40" calcMode="paced" dur="4s" fill="freeze"/>');
    expect(keys(tracks[0])).toEqual([[0, 0], [3000, 30], [4000, 40]]);
  });

  it('reads colors as RGBA and lists as numbers', () => {
    const { tracks } = read(
      '<rect id="r" width="1" height="1"/>'
      + '<animate href="#r" attributeName="fill" from="#ff0000" to="#0000ff" dur="1s" fill="freeze"/>'
      + '<animate href="#r" attributeName="stroke-dasharray" from="0 10" to="10, 0" dur="1s" fill="freeze"/>',
    );
    expect(keys(tracks[0])).toEqual([[0, [1, 0, 0, 1]], [1000, [0, 0, 1, 1]]]);
    expect(keys(tracks[1])).toEqual([[0, [0, 10]], [1000, [10, 0]]]);
  });

  it('lays out a finite repeat as keys, cutting the last pass where it ends', () => {
    const { tracks } = read('<rect id="r" width="1" height="1"/><animate href="#r" attributeName="x" from="0" to="10" dur="1s" repeatCount="1.5" begin="2s" fill="freeze"/>');
    expect(keys(tracks[0])).toEqual([[2000, 0], [3000, 10], [3000, 0], [3500, 5]]);
  });

  it('goes back to the attribute at its end unless it freezes', () => {
    const { tracks } = read('<rect id="r" x="3" width="1" height="1"/><animate href="#r" attributeName="x" to="10" dur="1s"/>');
    expect(keys(tracks[0])).toEqual([[0, 3], [1000, 10], [1000, 3]]);
  });

  it('loops the clip when every animation repeats forever from 0 on one period', () => {
    const { clip } = read('<rect id="r" width="1" height="1"/><animate href="#r" attributeName="x" from="0" to="1" dur="2s" repeatCount="indefinite"/>');
    expect(clip).toMatchObject({ loop: true, duration: 2000 });
  });

  it('nests an animation repeating forever on its own period as a looping timeline, and plays the clip for good', () => {
    const { clip } = read(
      '<rect id="r" width="1" height="1"/>'
      + '<animate href="#r" attributeName="x" from="0" to="1" dur="2s" repeatCount="indefinite"/>'
      + '<animate href="#r" attributeName="y" from="0" to="1" dur="3s" begin="1s" repeatCount="indefinite"/>'
      + '<animate href="#r" attributeName="width" from="1" to="2" dur="1s" fill="freeze"/>',
    );
    expect(clip).toMatchObject({ duration: null });
    expect(clip?.loop).toBeUndefined();
    const [x, y, width] = clip!.tracks;
    expect(x).toMatchObject({ kind: 'timeline', at: 0, loop: true, timeline: { duration: 2000 } });
    expect(x).not.toHaveProperty('window');
    expect(y).toMatchObject({ kind: 'timeline', at: 1000, window: [1000, null], loop: true, timeline: { duration: 3000 } });
    expect(keys((y as ClipTimelineTrack).timeline.tracks[0] as ClipSampledTrack)).toEqual([[0, 0], [3000, 1]]);
    expect(width).toMatchObject({ kind: 'sampled', target: 'r.width' });
  });

  it('weighs a to animation over the one beneath it, and keys it from the attribute where it is alone', () => {
    const { tracks, warnings } = read(
      '<rect id="r" x="3" width="1" height="1"/>'
      + '<animate href="#r" attributeName="x" values="0;10" dur="2s"/>'
      + '<animate href="#r" attributeName="x" to="20" dur="1s" begin="0.5s"/>'
      + '<animate href="#r" attributeName="width" to="5" dur="1s" fill="freeze"/>',
    );
    expect(warnings).toEqual([]);
    expect(tracks[1]).toMatchObject({
      composite: 'replace', keys: [{ t: 500, value: 20 }, { t: 1500, value: 20 }, { t: 1500, value: 3 }],
      weight: [{ t: 500, value: 0 }, { t: 1500, value: 1 }, { t: 1500, value: 1 }],
    });
    expect(keys(tracks[2])).toEqual([[0, 1], [1000, 5]]);
    expect(tracks[2]).not.toHaveProperty('weight');
  });

  it('adds an additive animation onto the attribute, and warns where another animation is under it', () => {
    const { tracks, warnings } = read(
      '<rect id="r" x="3" opacity="0.5" fill="#800000" width="1" height="1"/>'
      + '<animate href="#r" attributeName="x" values="0;10" dur="1s" additive="sum" fill="freeze"/>'
      + '<animate href="#r" attributeName="fill" from="#000000" to="#ff0000" dur="1s" additive="sum" fill="freeze"/>'
      + '<animate href="#r" attributeName="opacity" to="1" dur="1s" additive="sum" fill="freeze"/>',
    );
    expect(keys(tracks[0])).toEqual([[0, 3], [1000, 13]]);
    expect(keys(tracks[1])).toEqual([[0, [128 / 255, 0, 0, 1]], [1000, [1, 0, 0, 1]]]);
    // A to animation never adds.
    expect(keys(tracks[2])).toEqual([[0, 0.5], [1000, 1]]);
    expect(warnings).toEqual([]);
    const stacked = read(
      '<rect id="r" x="3" width="1" height="1"/>'
      + '<animate href="#r" attributeName="x" values="0;10" dur="1s"/>'
      + '<animate id="b" href="#r" attributeName="x" values="0;10" dur="1s" additive="sum"/>',
    );
    expect(stacked.warnings).toEqual([]);
    // Over another animation of x, it adds what it adds onto whatever that shows.
    expect(stacked.tracks.map((t) => [t.composite, keys(t)])).toEqual([['replace', [[0, 0], [1000, 10], [1000, 3]]], ['add', [[0, 0], [1000, 10], [1000, 0]]]]);
  });

  it('accumulates each repeat onto the end of the one before', () => {
    const { tracks, warnings } = read(
      '<rect id="r" x="2" width="1" height="1"/>'
      + '<animate href="#r" attributeName="x" values="0;10" dur="1s" repeatCount="2.5" accumulate="sum" fill="freeze"/>'
      + '<animate href="#r" attributeName="y" by="5" dur="1s" repeatCount="2" accumulate="sum" fill="freeze"/>'
      + '<animate href="#r" attributeName="width" values="1;2" dur="1s" repeatCount="indefinite" accumulate="sum"/>',
    );
    expect(keys(tracks[0])).toEqual([[0, 0], [1000, 10], [1000, 10], [2000, 20], [2000, 20], [2500, 25]]);
    expect(keys(tracks[1])).toEqual([[0, 0], [1000, 5], [1000, 5], [2000, 10]]);
    // Repeating for good, each pass adds its end onto the next, a step a pass.
    expect(tracks[3]).toMatchObject({ target: 'r.width', composite: 'add', keys: [{ t: 0, value: 0 }, { t: 1e12, value: 2e9, easing: { steps: 1e9 } }] });
    expect(warnings).toEqual([]);
  });

  it('times one animation by another\'s end', () => {
    const { tracks } = read(
      '<rect id="r" width="1" height="1"/>'
      + '<animate id="a" href="#r" attributeName="x" from="0" to="1" dur="1s" begin="0.5s" fill="freeze"/>'
      + '<animate href="#r" attributeName="y" from="0" to="1" dur="1s" begin="a.end+250ms" fill="freeze"/>',
    );
    expect(keys(tracks[1])).toEqual([[1750, 0], [2750, 1]]);
  });

  it('times one animation by another\'s repeat, and warns, naming the element and its begin, where nothing places it', () => {
    const { tracks, warnings } = read(
      '<rect id="r" width="1" height="1"/>'
      + '<animate id="a" href="#r" attributeName="x" from="0" to="1" dur="1s" begin="0.5s" repeatCount="3" fill="freeze"/>'
      + '<animate id="b" href="#r" attributeName="y" from="0" to="1" dur="1s" begin="a.repeat(2)+100ms" fill="freeze"/>'
      + '<animate id="c" href="#r" attributeName="width" from="0" to="1" dur="1s" begin="r.click" fill="freeze"/>'
      + '<animate id="d" href="#r" attributeName="height" from="0" to="1" dur="1s" begin="c.end" fill="freeze"/>'
      + '<animate id="e" href="#r" attributeName="opacity" from="0" to="1" dur="1s" begin="0s; accessKey(x)" end="click" fill="freeze"/>',
    );
    // #a's repeats come first, as a nested timeline.
    const sampled = tracks.filter((t) => t.kind === 'sampled');
    expect(sampled.map((t) => t.target)).toEqual(['r.x', 'r.y', 'r.opacity']);
    expect(keys(sampled[1])).toEqual([[2600, 0], [3600, 1]]);
    expect(keys(sampled[2])).toEqual([[0, 0], [1000, 1]]);
    expect(warnings).toEqual([
      '#c begins on "r.click", which waits on an event, a key, a wall clock or a script; a clip has no such clock, so it never begins there',
      '#c has no begin the import can place; it is not imported',
      '#d begins by #c, which has no time the import knows',
      '#d has no begin the import can place; it is not imported',
      '#e begins on "accessKey(x)", which waits on an event, a key, a wall clock or a script; a clip has no such clock, so it never begins there',
      '#e ends on "click", which waits on an event, a key, a wall clock or a script; a clip has no such clock, so it never ends there',
    ]);
  });

  it('reads animateTransform values to the type\'s arity under transform.<type>', () => {
    const { tracks } = read('<g id="g"><animateTransform attributeName="transform" type="rotate" from="0" to="90 5 5" dur="1s" fill="freeze"/></g>');
    expect(tracks[0].target).toBe('g.transform.rotate');
    expect(keys(tracks[0])).toEqual([[0, [0, 0, 0]], [1000, [90, 5, 5]]]);
  });

  it("reads an animation's fill as its timing, never as a paint", () => {
    const { warnings } = read('<path d="M0 0L5 0" stroke="#000"><animate attributeName="opacity" values="0;1" dur="1s" fill="freeze"/></path>');
    expect(warnings).toEqual([]);
  });

  it('steps a set, and a string that does not interpolate', () => {
    const { tracks } = read('<rect id="r" width="1" height="1"/><set href="#r" attributeName="visibility" to="hidden" begin="1s" dur="2s" fill="freeze"/>');
    expect(tracks[0].keys.map((k) => [k.t, k.value, k.easing])).toEqual([[1000, 'hidden', undefined], [3000, 'hidden', { steps: 1 }]]);
  });

  it('reports, and leaves out, what it has no clock or reading for', () => {
    const { tracks, warnings } = read(
      '<rect id="r" width="1" height="1"/>'
      + '<animate id="e" href="#r" attributeName="x" from="0" to="1" dur="1s" begin="click"/>'
      + '<animate href="#r" attributeName="x" from="0" to="wide" dur="1s"/>',
    );
    expect(tracks).toHaveLength(0);
    expect(warnings).toEqual(expect.arrayContaining([
      expect.stringContaining('"click"'), expect.stringContaining('<animate attributeName="x"> on #r animates from or to a value it cannot read'),
    ]));
  });
});

describe('SMIL motion', () => {
  it('moves along a path, its curves as handles and its keys timed by distance', () => {
    const { tracks, warnings } = read('<rect id="r" width="1" height="1"/>'
      + '<animateMotion href="#r" path="M0 0 L30 0 C30 10 40 10 40 0" dur="1s" fill="freeze"/>');
    expect(warnings).toEqual([]);
    const [t] = tracks;
    expect(t.target).toBe('r.transform.motion');
    expect(t.pace).toBe('stop');
    expect(t.keys.map((k) => k.value)).toEqual([[0, 0], [30, 0], [40, 0]]);
    expect(t.keys[1].handles).toEqual({ out: [0, 10] });
    expect(t.keys[2].handles).toEqual({ in: [0, 10] });
    // The line is 30 of a path 50 long: the curve's arc is 20, twice its chord.
    expect(t.keys[1].t).toBeCloseTo(600, 3);
  });

  it('takes its path from an mpath, and its points from values at one speed by default', () => {
    const { tracks } = read('<path id="p" d="M0 0 H10"/><rect id="r" width="1" height="1">'
      + '<animateMotion dur="1s"><mpath href="#p"/></animateMotion></rect>'
      + '<rect id="s" width="1" height="1"><animateMotion values="0,0; 10,0; 10,30" dur="4s"/></rect>');
    expect(keys(tracks[0]).slice(0, 2)).toEqual([[0, [0, 0]], [1000, [10, 0]]]);
    expect(keys(tracks[1]).slice(0, 3)).toEqual([[0, [0, 0]], [1000, [10, 0]], [4000, [10, 30]]]);
  });

  it('lifts the pen at a moveto, covering no distance there', () => {
    const { tracks } = read('<rect id="r" width="1" height="1"/><animateMotion href="#r" path="M0 0 H10 M20 0 H30" dur="2s" fill="freeze"/>');
    expect(keys(tracks[0])).toEqual([[0, [0, 0]], [1000, [10, 0]], [1000, [20, 0]], [2000, [30, 0]]]);
  });

  it('turns its target to face along its path, backward, or to a fixed angle', () => {
    const motion = (rotate: string) => read(`<rect id="r" width="1" height="1"/><animateMotion href="#r" path="M0 0 H10" rotate="${rotate}" dur="1s"/>`);
    const auto = motion('auto');
    expect(auto.warnings).toEqual([]);
    expect(auto.tracks[0].face).toEqual({});
    expect(keys(auto.tracks[0]).slice(0, 2)).toEqual([[0, [0, 0, 0]], [1000, [10, 0, 0]]]);
    expect(motion('auto-reverse').tracks[0].face).toEqual({ offset: 180 });
    const fixed = motion('30').tracks[0];
    expect(fixed.face).toBeUndefined();
    expect(keys(fixed).slice(0, 2)).toEqual([[0, [0, 0, 30]], [1000, [10, 0, 30]]]);
  });

  it('splits its path at its keyPoints, which keyTimes place, timing the stops between by distance', () => {
    const along = (points: string, times: string) => read('<rect id="r" width="1" height="1"/>'
      + `<animateMotion href="#r" path="M0 0 H10 H20" keyPoints="${points}" keyTimes="${times}" calcMode="linear" dur="1s" fill="freeze"/>`);
    const ahead = along('0;0.25;1', '0;0.5;1');
    expect(ahead.warnings).toEqual([]);
    expect(ahead.tracks[0].keys.map((k) => [Math.round(k.t), k.value])).toEqual([[0, [0, 0]], [500, [5, 0]], [667, [10, 0]], [1000, [20, 0]]]);
    const back = along('1;0', '0;1').tracks[0];
    expect(keys(back)).toEqual([[0, [20, 0]], [500, [10, 0]], [1000, [0, 0]]]);
    expect(back.keys.map((k) => k.back)).toEqual([undefined, true, true]);
    // Two alike hold the point between their times.
    expect(keys(along('0;0.5;0.5;1', '0;0.2;0.6;1').tracks[0])).toEqual([[0, [0, 0]], [200, [10, 0]], [600, [10, 0]], [1000, [20, 0]]]);
  });

  it('cuts a keySpline at the stops between two keyPoints', () => {
    const { tracks } = read('<rect id="r" width="1" height="1"/>'
      + '<animateMotion href="#r" path="M0 0 H10 H20" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.5 0 0.5 1" dur="1s"/>');
    const [, half, end] = tracks[0].keys;
    expect(half.t).toBeCloseTo(500, 6);
    expect(half.value).toEqual([10, 0]);
    // Each half of the symmetric curve, as a curve of its own.
    expect((half.easing as BezierEasing).bezier.map((x) => Number(x.toFixed(6)))).toEqual([0.5, 0, 0.75, 0.5]);
    expect((end.easing as BezierEasing).bezier.map((x) => Number(x.toFixed(6)))).toEqual([0.25, 0.5, 0.5, 1]);
  });
});

describe('SMIL against the computed value', () => {
  it('animates to a value from the computed one, where the target sets none of its own', () => {
    const { tracks, warnings } = read('<g fill-opacity="0.4"><rect id="r" width="10" height="10">'
      + '<animate attributeName="fill-opacity" to="1" dur="1s"/><animate attributeName="opacity" to="0" dur="1s"/></rect></g>');
    expect(tracks.map(keys)).toEqual([[[0, 0.4], [1000, 1], [1000, 0.4]], [[0, 1], [1000, 0], [1000, 1]]]);
    expect(warnings).toEqual([]);
  });

  it('starts a property that does not inherit from its parent\'s value where the target says inherit', () => {
    const { tracks } = read('<g opacity="0.4"><rect id="r" width="10" height="10" opacity="inherit">'
      + '<animate attributeName="opacity" to="0.8" dur="1s"/></rect></g>');
    expect(tracks.map(keys)).toEqual([[[0, 0.4], [1000, 0.8], [1000, 0.4]]]);
    const unset = read('<g opacity="0.4"><rect id="r" width="10" height="10" opacity="unset">'
      + '<animate attributeName="opacity" to="0.8" dur="1s"/></rect></g>');
    expect(unset.tracks.map(keys)).toEqual([[[0, 1], [1000, 0.8], [1000, 1]]]);
  });
});

describe('SMIL number lists', () => {
  it('reads a sign or a second decimal point as the start of the next number', () => {
    const { tracks } = read('<polygon id="p" points="0,0 1,1 2,2"><animate attributeName="points" values="0,0 10-5 1.5.5;0,0 1,1 2,2" dur="1s"/></polygon>'
      + '<rect id="r" width="1" height="1"><animateTransform attributeName="transform" type="translate" values="10-5;0 0" dur="1s"/></rect>');
    expect(tracks.map((t) => t.keys[0].value)).toEqual([[0, 0, 10, -5, 1.5, 0.5], [10, -5]]);
  });
});
