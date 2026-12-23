import { describe, expect, it } from 'vitest';
import type { Track } from '@weasel-js/animator';
import { buildLanes, foldsOf, trackAtPath } from './lanes';

const sampled = (label: string, values: unknown[]): Track => ({
  kind: 'sampled',
  label,
  keys: values.map((value, i) => ({ t: i * 100, value })),
  onTick: () => {},
}) as Track;

const events = (label: string): Track => ({
  kind: 'event',
  label,
  events: [{ t: 50, fire: () => {} }],
}) as Track;

const nested = (label: string, at: number, children: Track[]): Track => ({
  kind: 'timeline',
  label,
  at,
  timeline: { tracks: children },
}) as Track;

describe('buildLanes', () => {
  it('ends a nested row where its timeline stops playing, within every timeline around it', () => {
    const inner = { kind: 'timeline', label: 'in', at: 20, timeline: { duration: 500, tracks: [sampled('x', [0, 1])] } } as Track;
    const outer = { kind: 'timeline', label: 'out', at: 100, timeline: { duration: 300, tracks: [inner] } } as Track;
    const rows = buildLanes([outer], new Set(['out', 'out/in']));
    expect(rows.map((r) => r.end)).toEqual([Infinity, 400, 400]);
  });

  it('ends a nested row whose duration is below 0 or not a number where its bar ends, at its start', () => {
    for (const duration of [-100, Number.NaN]) {
      const inner = { kind: 'timeline', label: 'n', at: 100, timeline: { duration, tracks: [sampled('x', [0])] } } as Track;
      expect(buildLanes([inner], new Set(['n'])).map((r) => r.end), String(duration)).toEqual([Infinity, 100]);
    }
  });

  it('ends a nested row with no declared duration where its parent ends', () => {
    const rows = buildLanes([nested('n', 100, [sampled('x', [0])])], new Set(['n']));
    expect(rows.map((r) => r.end)).toEqual([Infinity, Infinity]);
  });

  it('makes one row per top-level track, in order', () => {
    const rows = buildLanes([sampled('x', [0, 1]), events('step')], new Set());
    expect(rows.map((r) => r.label)).toEqual(['x', 'step']);
    expect(rows.map((r) => r.depth)).toEqual([0, 0]);
  });

  it('labels an unlabelled track by its kind and index', () => {
    const t = { kind: 'sampled', keys: [], onTick: () => {} } as unknown as Track;
    expect(buildLanes([t], new Set())[0].label).toBe('sampled 0');
  });

  it('folds a row by its timelines\' labels, so a track inserted before it leaves it open', () => {
    const open = new Set(['blink']);
    const before = buildLanes([nested('blink', 0, [sampled('o', [0])])], open);
    const after = buildLanes([sampled('x', [0]), nested('blink', 0, [sampled('o', [0])])], open);
    expect(before.map((r) => r.label)).toEqual(['blink', 'o']);
    expect(after.map((r) => r.label)).toEqual(['x', 'blink', 'o']);
  });

  it('bounds a windowed nested track\'s rows by its window, in its parent\'s time', () => {
    const windowed = { kind: 'timeline', label: 'w', at: 100, window: [200, 500], timeline: { duration: 1000, tracks: [sampled('o', [0])] } } as Track;
    const outer = nested('out', 50, [windowed]);
    const rows = buildLanes([outer], new Set(['out', 'out/w']));
    expect(rows.map((r) => [r.start, r.end])).toEqual([[-Infinity, Infinity], [50, Infinity], [250, 550]]);
  });

  it('keeps a seen track\'s fold when a same-labeled sibling before it is removed', () => {
    const [a, b, c] = [0, 1, 2].map(() => nested('Intro', 0, [sampled('o', [0])]));
    const open = new Set([buildLanes([a!, b!, c!], new Set())[1]!.fold]);
    const first = buildLanes([a!, b!, c!], open);
    expect(first.map((r) => r.label)).toEqual(['Intro', 'Intro', 'o', 'Intro']);
    const rows = buildLanes([b!, c!], open, foldsOf([b!, c!], foldsOf([a!, b!, c!])));
    expect(rows.map((r) => r.label)).toEqual(['Intro', 'o', 'Intro']);
  });

  it('gives a track not seen before a fold no seen track keeps', () => {
    const [a, b] = [0, 1].map(() => nested('Intro', 0, []));
    const first = buildLanes([b!], new Set());
    const rows = buildLanes([a!, b!], new Set(), foldsOf([a!, b!], foldsOf([b!])));
    expect(rows[1]!.fold).toBe(first[0]!.fold);
    expect(rows[0]!.fold).not.toBe(rows[1]!.fold);
  });

  it('gives one object in several places a fold in each, which each place keeps', () => {
    const twin = nested('Clip', 0, [sampled('o', [0])]);
    const other = sampled('x', [0]);
    const start = foldsOf([twin, twin]);
    const names = (tracks: Track[], prior = start) => foldsOf(tracks, prior).map((f) => f.fold);
    expect(names([twin, twin])).toEqual(['Clip', 'Clip#1']);
    expect(names([other, twin, twin])).toEqual(['x', 'Clip', 'Clip#1']);
    expect(names([{ ...twin }, twin])).toEqual(['Clip', 'Clip#1']);
    expect(names([twin, { ...twin }])).toEqual(['Clip', 'Clip#1']);
    expect(names([twin, twin, twin])).toEqual(['Clip', 'Clip#1', 'Clip#2']);
  });

  it('folds same-labeled and unlabeled siblings apart', () => {
    const anon = { kind: 'timeline', at: 0, timeline: { tracks: [] } } as unknown as Track;
    const rows = buildLanes([nested('a/b', 0, []), nested('a/b', 0, []), anon, sampled('(timeline)', [0])], new Set());
    expect(new Set(rows.map((r) => r.fold)).size).toBe(4);
    expect(rows[2].fold).toBe('(timeline)');
  });

  it('keeps a nested row open when a same-labeled track of another kind beside it comes or goes', () => {
    const open = new Set(['blink']);
    const alone = buildLanes([nested('blink', 0, [sampled('o', [0])])], open);
    const beside = buildLanes([sampled('blink', [0]), nested('blink', 0, [sampled('o', [0])])], open);
    expect(alone.map((r) => r.label)).toEqual(['blink', 'o']);
    expect(beside.map((r) => r.label)).toEqual(['blink', 'blink', 'o']);
  });

  it('folds the rows under an empty-labeled timeline apart from top-level rows of the same name', () => {
    const inner = nested('a', 0, []);
    const rows = buildLanes([nested('', 0, [inner]), nested('a', 0, [])], new Set(['']));
    expect(rows.map((r) => r.label)).toEqual(['', 'a', 'a']);
    expect(rows[1].fold).not.toBe(rows[2].fold);
  });

  it('gives each row a path-derived key', () => {
    const rows = buildLanes([sampled('x', [0]), sampled('y', [0])], new Set());
    expect(rows.map((r) => r.key)).toEqual(['0', '1']);
  });

  it('hides a collapsed nested timeline’s children', () => {
    const rows = buildLanes([nested('blink', 200, [sampled('o', [0, 1])])], new Set());
    expect(rows).toHaveLength(1);
    expect(rows[0].kind).toBe('timeline');
  });

  it('shows an expanded nested timeline’s children one level deeper', () => {
    const rows = buildLanes([nested('blink', 200, [sampled('o', [0, 1])])], new Set(['blink']));
    expect(rows.map((r) => r.label)).toEqual(['blink', 'o']);
    expect(rows.map((r) => r.depth)).toEqual([0, 1]);
    expect(rows.map((r) => r.key)).toEqual(['0', '0.0']);
  });

  it('accumulates the nested offset onto a child row', () => {
    const rows = buildLanes(
      [nested('outer', 200, [nested('inner', 50, [sampled('o', [0, 1])])])],
      new Set(['outer', 'outer/inner']),
    );
    expect(rows.map((r) => r.map.origin)).toEqual([0, 200, 250]);
  });

  it('marks an all-numeric sampled track as numeric', () => {
    expect(buildLanes([sampled('x', [0, 10])], new Set())[0].numeric).toBe(true);
  });

  it('does not mark a track with a non-numeric value as numeric', () => {
    expect(buildLanes([sampled('p', [{ x: 0 }, { x: 1 }])], new Set())[0].numeric).toBe(false);
  });

  it('does not mark an empty sampled track as numeric', () => {
    expect(buildLanes([sampled('empty', [])], new Set())[0].numeric).toBe(false);
  });

  it('never marks an event or nested row as numeric', () => {
    const rows = buildLanes([events('step'), nested('n', 0, [])], new Set());
    expect(rows.map((r) => r.numeric)).toEqual([false, false]);
  });
});

describe('trackAtPath', () => {
  it('finds a top-level track', () => {
    const tracks = [sampled('x', [0]), events('step')];
    expect(trackAtPath(tracks, [1])).toBe(tracks[1]);
  });

  it('descends into a nested timeline', () => {
    const child = sampled('o', [0]);
    const tracks = [nested('blink', 0, [child])];
    expect(trackAtPath(tracks, [0, 0])).toBe(child);
  });

  it('returns undefined for a path that does not exist', () => {
    expect(trackAtPath([sampled('x', [0])], [4])).toBeUndefined();
    expect(trackAtPath([sampled('x', [0])], [0, 0])).toBeUndefined();
  });
});
