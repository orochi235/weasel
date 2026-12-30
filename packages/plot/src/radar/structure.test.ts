import { describe, expect, it } from 'vitest';
import { radarSchema } from './schema';
import { compilePlot } from '../plotData';
import { PLOT_THEME } from '../theme';
import {
  insertRadarAxis, insertRadarCurve, moveRadarAxis, moveRadarCurve, removeRadarAxis, removeRadarCurve, setRadarAxisId, setRadarCurveId,
  setRadarOption,
} from './structure';
import type { RadarData } from './types';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const compiles = (d: RadarData) => expect(compilePlot(d, { width: 600, height: 400 }, PLOT_THEME, measure).length).toBeGreaterThan(0);

const R: RadarData = { kind: 'radar', axes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], curves: [{ id: 'x', values: [1, 2, 3] }, { id: 'y', values: [4] }] };

describe('radar structure', () => {
  it('inserts a zero only within a curve’s reach, including interior gaps', () => {
    const data: RadarData = { kind: 'radar', axes: ['a', 'b', 'c'].map((id) => ({ id })), curves: [
      { id: 'short', values: [10] }, { id: 'trailing', values: [4, NaN, NaN] }, { id: 'gap', values: [1, NaN, 3] },
    ] };
    const moved = moveRadarAxis(moveRadarAxis(data, 0, 2), 2, 0);
    expect(moved.curves[0]!.values).toEqual([10]);
    expect(insertRadarAxis(moved, 2).curves[0]!.values).toEqual([10]);
    expect(insertRadarAxis(data, 2).curves.map((c) => c.values)).toEqual([[10], [4, NaN, NaN], [1, NaN, 0, 3]]);
  });

  it('renames hyphenated axis and curve IDs through the setters and tables', () => {
    const data: RadarData = { kind: 'radar', axes: [{ id: 'north-west' }], curves: [{ id: 'north-west', values: [2] }] };
    const axis = setRadarAxisId(data, 0, 'south-west');
    const curve = setRadarCurveId(data, 0, 'south-west');
    expect(axis.axes[0]!.id).toBe('south-west');
    expect(curve.curves[0]!.id).toBe('south-west');
    for (const [key, changed] of [['axes', axis], ['curves', curve]] as const) {
      const id = radarSchema.tables.find((table) => table.key === key)!.columns(data, [])[0]!;
      expect(id.set(data, [], 0, 'south-west')).toEqual(changed);
      expect(id.set(data, [], 0, 'south west')).toBe(data);
    }
    expect(() => setRadarAxisId(data, 0, 'south west')).toThrow();
    expect(() => setRadarCurveId(data, 0, 'south west')).toThrow();
  });

  it('builds a radar from nothing: axes, then curves of zeros', () => {
    let d: RadarData = { kind: 'radar', axes: [], curves: [] };
    d = insertRadarCurve(d, 0);
    for (let i = 0; i < 3; i++) d = insertRadarAxis(d, i);
    expect(d).toEqual({ kind: 'radar', axes: [{ id: 'axis1' }, { id: 'axis2' }, { id: 'axis3' }], curves: [{ id: 'curve1', values: [0, 0, 0] }] });
    compiles(d);
  });

  it('carries each curve\'s values with the axes as they come, go and move, a short curve staying short', () => {
    // The new axis takes 0 in each curve that reaches it; curve y stops at axis a, so it gains no value past it.
    expect(insertRadarAxis(R, 1, { id: 'n' }).curves.map((c) => c.values)).toEqual([[1, 0, 2, 3], [4, 0]]);
    expect(insertRadarAxis(R, 3, { id: 'n' }).curves.map((c) => c.values)).toEqual([[1, 2, 3, 0], [4]]);
    expect(removeRadarAxis(R, 0).curves.map((c) => c.values)).toEqual([[2, 3], []]);
    expect(removeRadarAxis(R, 2).curves.map((c) => c.values)).toEqual([[1, 2], [4]]);
    const moved = moveRadarAxis(R, 0, 2);
    expect(moved.axes.map((a) => a.id)).toEqual(['b', 'c', 'a']);
    expect(moved.curves.map((c) => c.values)).toEqual([[2, 3, 1], [NaN, NaN, 4]]);
    expect(moveRadarAxis(R, 2, 0).curves[1]!.values).toEqual([NaN, 4]);
    expect(moveRadarAxis(R, 1, 2).curves[1]!.values).toEqual([4]);
  });

  it('moves and removes curves and sets ids, refusing one already held', () => {
    expect(moveRadarCurve(R, 0, 1).curves.map((c) => c.id)).toEqual(['y', 'x']);
    expect(removeRadarCurve(R, 0).curves.map((c) => c.id)).toEqual(['y']);
    expect(setRadarAxisId(R, 0, 'z').axes[0]).toEqual({ id: 'z' });
    expect(() => setRadarAxisId(R, 0, 'b')).toThrow(/already has id "b"/);
    expect(() => setRadarCurveId(R, 0, 'a b')).toThrow(/letters, digits/);
  });

  it('sets and drops options', () => {
    const d = setRadarOption(setRadarOption(setRadarOption(R, 'max', 10), 'graticule', 'polygon'), 'ticks', 4);
    expect(d).toMatchObject({ max: 10, graticule: 'polygon', ticks: 4 });
    expect(setRadarOption(setRadarOption(setRadarOption(d, 'max', undefined), 'graticule', undefined), 'ticks', undefined)).toEqual(R);
    expect(() => setRadarOption(R, 'ticks', 0)).toThrow(/at least 1/);
    expect(() => setRadarOption(d, 'min', 10)).toThrow(new RangeError('The two explicit radar bounds must be different.'));
    expect(() => setRadarOption(setRadarOption(R, 'min', 5), 'max', 5)).toThrow(RangeError);
    expect(setRadarOption(d, 'min', 2)).toMatchObject({ min: 2, max: 10 });
    compiles(d);
  });
});
