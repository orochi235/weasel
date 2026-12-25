import { describe, expect, it } from 'vitest';
import { ABSENT, changedPaths, hasContainer, putAt, valueAt } from './pathChanges';

describe('pathChanges', () => {
  it('names each changed leaf path, and a path whose shape changed as a whole', () => {
    const style = { stroke: { width: 1 } };
    const was = { pose: { x: 0, y: 0 }, data: { style, points: [1, 2] } };
    const now = { pose: { x: 5, y: 0 }, data: { style, points: [1, 2, 3], fill: 'red' } };
    expect(changedPaths(was, now)).toEqual([['pose', 'x'], ['data', 'points'], ['data', 'fill']]);
    expect(changedPaths(was, was)).toEqual([]);
  });

  it('reads ABSENT for a missing key and puts a key back, or removes it, copying each level', () => {
    const data = { style: { color: 'red' }, other: {} };
    const roots = { data };
    expect(valueAt(roots, ['data', 'style', 'width'])).toBe(ABSENT);
    expect(valueAt(roots, ['data', 'style', 'color', 'deeper'])).toBe(ABSENT);
    const put = putAt(data, ['style', 'width'], 2) as typeof data;
    expect(put).toEqual({ style: { color: 'red', width: 2 }, other: {} });
    expect(put.other).toBe(data.other);
    expect(data.style).toEqual({ color: 'red' });
    expect(putAt(data, ['style', 'color'], ABSENT)).toEqual({ style: {}, other: {} });
    expect(hasContainer(roots, ['data', 'style', 'color'])).toBe(true);
    expect(hasContainer(roots, ['data', 'gone', 'color'])).toBe(false);
  });
});
