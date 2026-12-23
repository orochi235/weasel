import { describe, expect, it, vi } from 'vitest';
import { pathFromD } from './pathFromD';
import { linePath, rectPath } from './builder';
import { boundsOfPath } from './bounds';
import { MAX_COPIES, repeatAlongPath, stationsAlongPath, type RepeatAlongPathOptions } from './repeatAlongPath';

const line = linePath({ x: 0, y: 0 }, { x: 100, y: 0 });
const at = (opts: RepeatAlongPathOptions) => stationsAlongPath(line, opts).map((s) => s.distance);

describe('stationsAlongPath', () => {
  it('spreads a count end to end on an open path', () => {
    expect(at({ count: 5 })).toEqual([0, 25, 50, 75, 100]);
  });

  it('spreads a count evenly round a closed path, with no copy on the seam twice', () => {
    expect(stationsAlongPath(rectPath(0, 0, 10, 10), { count: 4 }).map((s) => s.distance)).toEqual([0, 10, 20, 30]);
  });

  it('places as many as fit at a spacing, aligned within the leftover', () => {
    expect(at({ spacing: 30 })).toEqual([0, 30, 60, 90]);
    expect(at({ spacing: 30, align: 'end' })).toEqual([10, 40, 70, 100]);
    expect(at({ spacing: 30, align: 'center' })).toEqual([5, 35, 65, 95]);
    expect(at({ spacing: 30, count: 2 })).toEqual([0, 30]);
  });

  it('places no more than one lap of copies round a closed path far shorter than 1', () => {
    const tiny = rectPath(0, 0, 1e-10, 1e-10);
    expect(stationsAlongPath(tiny, { spacing: 1e-10 })).toHaveLength(4);
  });

  it('drops a copy slid off an open end', () => {
    expect(at({ count: 3, offset: 10 })).toEqual([10, 60]);
  });

  it('spreads copies of a size end to end when the spacing is 0, as when it is unset', () => {
    const sized = (opts: RepeatAlongPathOptions) => stationsAlongPath(line, opts, 10).map((s) => s.distance);
    expect(sized({ count: 3, spacing: 0 })).toEqual(sized({ count: 3 }));
    expect(sized({ count: 3, spacing: 0 })).toEqual([5, 50, 95]);
  });

  it('lays copies of a size as items: within the ends, spaced edge to edge', () => {
    const sized = (opts: RepeatAlongPathOptions) => stationsAlongPath(line, opts, 10).map((s) => s.distance);
    expect(sized({ count: 3 })).toEqual([5, 50, 95]);
    expect(sized({ spacing: 20 })).toEqual([5, 35, 65, 95]);
    expect(sized({ spacing: 20, align: 'center', count: 2 })).toEqual([35, 65]);
    expect(stationsAlongPath(rectPath(0, 0, 10, 10), { count: 4 }, 4).map((s) => s.distance)).toEqual([2, 12, 22, 32]);
  });

  it('keeps a copy slid partly off an open end, and drops one slid wholly off', () => {
    expect(stationsAlongPath(line, { count: 2, offset: 95 }, 10).map((s) => s.distance)).toEqual([100]);
  });

  it('wraps a slid copy round a closed path', () => {
    expect(stationsAlongPath(rectPath(0, 0, 10, 10), { count: 4, offset: 15 }).map((s) => s.distance)).toEqual([15, 25, 35, 5]);
  });

  it('caps a spacing too fine to place at MAX_COPIES, with a warning, rather than failing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const stations = at({ spacing: 1e-8 });
      expect(stations).toHaveLength(MAX_COPIES);
      expect(stations[1]).toBeCloseTo(1e-8, 12);
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });

  it('fits one copy at an infinite spacing on an open path, and none round a closed one', () => {
    expect(at({ spacing: Infinity })).toEqual([0]);
    expect(at({ spacing: Infinity, count: 1 })).toEqual([0]);
    expect(stationsAlongPath(line, { spacing: Infinity }, 200)).toEqual([]);
    expect(stationsAlongPath(rectPath(0, 0, 10, 10), { spacing: Infinity })).toEqual([]);
  });

  it('stacks an even spread of copies wider than an open path at its middle, never in reverse', () => {
    const short = linePath({ x: 0, y: 0 }, { x: 10, y: 0 });
    expect(stationsAlongPath(short, { count: 2 }, 20).map((s) => s.distance)).toEqual([5, 5]);
  });

  it('centers a lone copy wider than an open path at its middle', () => {
    const short = linePath({ x: 0, y: 0 }, { x: 10, y: 0 });
    expect(stationsAlongPath(short, { count: 1 }, 20).map((s) => s.distance)).toEqual([5]);
  });

  it('keeps a capped run\'s first copies where the whole run puts them, whatever its alignment', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      // 200,001 stations fill the line exactly, so each alignment lays them from 0.
      for (const align of ['start', 'center', 'end'] as const) {
        const stations = at({ spacing: 0.0005, align });
        expect(stations).toHaveLength(MAX_COPIES);
        expect(stations[0]).toBeCloseTo(0, 6);
        expect(stations[1]).toBeCloseTo(0.0005, 6);
      }
    } finally {
      warn.mockRestore();
    }
  });

  it('reports the heading', () => {
    const [s] = stationsAlongPath(linePath({ x: 0, y: 0 }, { x: 0, y: 10 }), { count: 1 });
    expect(s!.angle).toBeCloseTo(Math.PI / 2);
  });
});

describe('repeatAlongPath', () => {
  it('centers each copy on its station', () => {
    const copies = repeatAlongPath(rectPath(-100, -100, 4, 2), line, { count: 3, orient: false });
    expect(copies.map((c) => boundsOfPath(c).x)).toEqual([0, 48, 96]);
  });

  it('turns copies to the heading when oriented', () => {
    const [copy] = repeatAlongPath(rectPath(0, 0, 4, 2), linePath({ x: 0, y: 0 }, { x: 0, y: 10 }), { count: 1 });
    const b = boundsOfPath(copy!);
    expect(b.width).toBeCloseTo(2);
    expect(b.height).toBeCloseTo(4);
  });
});

it('centers five default copies on a closed point', () => {
  const copies = repeatAlongPath(rectPath(0, 0, 2, 4), pathFromD('M5 5 L5 5 Z'));
  expect(copies.map((copy) => {
    const { x, y, width, height } = boundsOfPath(copy);
    return { x, y, width, height };
  })).toEqual(
    Array.from({ length: 5 }, () => ({ x: 4, y: 3, width: 2, height: 4 })),
  );
});
