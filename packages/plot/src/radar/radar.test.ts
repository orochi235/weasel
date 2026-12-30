import { describe, expect, it } from 'vitest';
import { PLOT_THEME, seriesColor } from '../theme';
import { compileRadar, RADAR_MAX_RINGS, radarDomain } from './compile';
import { radarSchema } from './schema';
import { radarValueAt, setRadarAxisLabel, setRadarCurveLabel, setRadarValue } from './edit';
import { radarEditor } from './editor';
import type { RadarData } from './types';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const SIZE = { width: 600, height: 500 };

const GRADES: RadarData = {
  kind: 'radar',
  title: 'Grades',
  axes: [{ id: 'm', label: 'Math' }, { id: 's', label: 'Science' }, { id: 'e' }, { id: 'h', label: 'History' }],
  curves: [
    { id: 'a', label: 'Alice', values: [80, 90, 70, 60] },
    { id: 'b', values: [50, 40, 100, 75] },
  ],
  max: 100,
};

const byKey = (data: RadarData, size = SIZE) => {
  const { marks, layout } = compileRadar(data, size, PLOT_THEME, measure);
  return { layout, marks, get: (key: string) => marks.find((m) => m.key === key) };
};

const centerOf = (pose: { x: number; y: number; width: number; height: number }) => ({ x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 });

describe('compileRadar', () => {
  it('puts a point on each value along its axis, keeping curve and axis', () => {
    const { layout, get } = byKey(GRADES);
    const point = get('point:0:1')!;
    const at = layout.scale.point(1, 90);
    expect(centerOf(point.pose).x).toBeCloseTo(at.x);
    expect(centerOf(point.pose).y).toBeCloseTo(at.y);
    expect(point.data.plotMark).toEqual({ kind: 'point', datum: { curve: 0, axis: 1 } });
    expect(point.data.fill?.paint.color).toBe(seriesColor(PLOT_THEME, 0));
  });

  it('fills each curve as a closed polygon in its series color', () => {
    const { get } = byKey(GRADES);
    const area = get('curve:1')!;
    expect(area.data.plotMark).toEqual({ kind: 'area', datum: { curve: 1 } });
    expect(area.data.fill?.paint.color).toBe(seriesColor(PLOT_THEME, 1));
    expect(get('curve:1:outline')!.data.stroke?.paint.color).toBe(seriesColor(PLOT_THEME, 1));
  });

  it('draws a ring per tick and a spoke per axis, and labels each axis beyond the rim', () => {
    const { layout, marks, get } = byKey({ ...GRADES, ticks: 4 });
    expect(marks.filter((m) => m.key.startsWith('grid:ring:'))).toHaveLength(4);
    expect(get('grid:ring:4')!.pose.width).toBeCloseTo(2 * layout.scale.radius[1], 0);
    expect(marks.filter((m) => m.key.startsWith('grid:spoke:'))).toHaveLength(4);
    const label = get('axis:0:label')!;
    expect(label.data.text).toBe('Math');
    expect(label.data.plotMark.datum).toEqual({ edit: 'axis', axis: 0 });
    expect(label.pose.y + label.pose.height).toBeLessThan(layout.scale.center.y - layout.scale.radius[1]);
    expect(get('axis:2:label')!.data.text).toBe('e');
  });

  it('draws polygon rings through the spokes when asked', () => {
    const { layout, get } = byKey({ ...GRADES, graticule: 'polygon' });
    const ring = get('grid:ring:5')!;
    expect(ring.pose.y).toBeCloseTo(layout.scale.point(0, 100).y);
    expect(ring.pose.height).toBeCloseTo(2 * layout.scale.radius[1]);
  });

  it('cuts a curve to the rim the graticule draws: the polygon through the spokes, else the circle', () => {
    const tri: RadarData = { kind: 'radar', axes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], curves: [{ id: 'x', values: [20, 20, 0] }], max: 10, showLegend: false };
    const poly = byKey({ ...tri, graticule: 'polygon' });
    const { center, radius } = poly.layout.scale;
    const right = center.x + radius[1] * Math.sin((2 * Math.PI) / 3);
    for (const key of ['curve:0', 'curve:0:outline']) {
      const m = poly.get(key)!;
      expect(m.pose.x + m.pose.width).toBeLessThanOrEqual(right + 1e-3);
    }
    // A circle rim lets the same edge out to the circle.
    const round = byKey(tri);
    const fill = round.get('curve:0')!;
    expect(fill.pose.x + fill.pose.width).toBeGreaterThan(round.layout.scale.center.x + round.layout.scale.radius[1] * 0.99);
    // Every value at the rim keeps one whole outline along the polygon.
    const full = byKey({ ...tri, graticule: 'polygon', curves: [{ id: 'x', values: [10, 10, 10] }] });
    expect(full.get('curve:0:outline')).toBeDefined();
    expect(full.get('curve:0:outline:1')).toBeUndefined();
    expect(full.marks.filter((m) => m.key.startsWith('point:0:'))).toHaveLength(3);
    // One or two axes draw circle rings, so they clip to the circle.
    for (const axes of [[{ id: 'a' }], [{ id: 'a' }, { id: 'b' }]]) {
      const few = byKey({ ...tri, graticule: 'polygon', axes, curves: [{ id: 'x', values: axes.map(() => 10) }] });
      expect(few.get('curve:0:outline')).toBeDefined();
    }
  });

  it('keeps a legend at its right edge unless told not to', () => {
    const { layout, get } = byKey(GRADES);
    const label = get('legend:1:label')!;
    expect(label.data.text).toBe('b');
    expect(label.data.plotMark.datum).toEqual({ edit: 'curve', curve: 1 });
    expect(label.pose.x).toBeGreaterThan(layout.scale.center.x + layout.scale.radius[1]);
    expect(byKey({ ...GRADES, showLegend: false }).get('legend:0:label')).toBeUndefined();
  });

  it('spans its own ends, else zero to the largest value', () => {
    expect(radarDomain(GRADES)).toEqual([0, 100]);
    expect(radarDomain({ ...GRADES, max: undefined })).toEqual([0, 100]);
    expect(radarDomain({ ...GRADES, max: undefined, curves: [{ id: 'c', values: [3, 7] }] })).toEqual([0, 7]);
    expect(radarDomain({ kind: 'radar', axes: [], curves: [], min: 2 })).toEqual([2, 3]);
    expect(radarDomain({ kind: 'radar', axes: [], curves: [], max: -3 })).toEqual([-4, -3]);
    // A rim at or below zero with no center fits the center to the data below it.
    expect(radarDomain({ kind: 'radar', axes: [], curves: [{ id: 'c', values: [-10, -5, -2] }], max: 0 })).toEqual([-10, 0]);
    expect(radarDomain({ kind: 'radar', axes: [], curves: [{ id: 'c', values: [-10, NaN, 4] }], max: -3 })).toEqual([-10, -3]);
    expect(radarDomain({ kind: 'radar', axes: [], curves: [{ id: 'c', values: [1, 2] }], max: 0 })).toEqual([-1, 0]);
    // Equal set ends from a file keep the rim asked for and widen inward.
    expect(radarDomain({ kind: 'radar', axes: [], curves: [], min: 5, max: 5 })).toEqual([4, 5]);
    expect(radarDomain({ kind: 'radar', axes: [], curves: [], min: 5 })).toEqual([5, 6]);
    const long = Array.from({ length: 3_000_000 }, (_, i) => i % 50);
    expect(radarDomain({ kind: 'radar', axes: [], curves: [{ id: 'c', values: long }] })).toEqual([0, 49]);
  });

  it('sizes its radius from each label\'s own angle and anchor, so one wide label does not collapse it', () => {
    const wide = (text: string) => ({ width: text === 'top' ? 220 : text.length * 7, height: 14 });
    const four: RadarData = { kind: 'radar', axes: [{ id: 'top' }, { id: 'r' }, { id: 'b' }, { id: 'l' }], curves: [], max: 10, showLegend: false };
    const inside = (marks: { key: string; pose: { x: number; y: number; width: number; height: number } }[], size: { width: number; height: number }) => {
      for (const m of marks.filter((k) => k.key.startsWith('axis:'))) {
        expect(m.pose.x).toBeGreaterThanOrEqual(-1e-6);
        expect(m.pose.x + m.pose.width).toBeLessThanOrEqual(size.width + 1e-6);
        expect(m.pose.y).toBeGreaterThanOrEqual(-1e-6);
        expect(m.pose.y + m.pose.height).toBeLessThanOrEqual(size.height + 1e-6);
      }
    };
    // A 220 px label centered over the top spoke of a 400 px chart takes no width from the sides.
    const size = { width: 400, height: 400 };
    const top = compileRadar(four, size, PLOT_THEME, wide);
    expect(top.layout.scale.radius[1]).toBeGreaterThan(120);
    inside(top.marks, size);
    // Long side labels take their width on their own side only, and stay inside.
    const sides = { ...four, axes: [{ id: 't' }, { id: 'a_long_right_label' }, { id: 'b' }, { id: 'left' }] };
    const side = compileRadar(sides, SIZE, PLOT_THEME, measure);
    inside(side.marks, SIZE);
    const right = side.marks.find((m) => m.key === 'axis:1:label')!;
    expect(right.pose.x + right.pose.width).toBeCloseTo(SIZE.width - 12, 0);
    // A centered label wider than the whole chart overflows; it does not shrink the radius to nothing.
    const huge = (text: string) => ({ width: text === 'top' ? 900 : 7, height: 14 });
    expect(compileRadar(four, size, PLOT_THEME, huge).layout.scale.radius[1]).toBeGreaterThan(100);
    // One, two and many axes.
    for (const n of [1, 2, 9]) {
      const many: RadarData = { kind: 'radar', axes: Array.from({ length: n }, (_, i) => ({ id: `axis_${i}` })), curves: [], showLegend: false };
      const out = compileRadar(many, size, PLOT_THEME, measure);
      expect(out.layout.scale.radius[1]).toBeGreaterThan(80);
      inside(out.marks, size);
    }
  });

  it('does not throw on an empty chart or a tiny box', () => {
    expect(byKey({ kind: 'radar', axes: [], curves: [] }).marks.length).toBeGreaterThan(0);
    expect(() => byKey(GRADES, { width: 5, height: 5 })).not.toThrow();
  });

  it('keeps every key unique', () => {
    const keys = byKey(GRADES).marks.map((m) => m.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('radar edits', () => {
  it('setRadarValue replaces one value and nothing else', () => {
    const next = setRadarValue(GRADES, 1, 2, 55);
    expect(next.curves[1]!.values).toEqual([50, 40, 55, 75]);
    expect(next.curves[0]).toBe(GRADES.curves[0]);
    expect(setRadarValue(GRADES, 0, 0, 80)).toBe(GRADES);
    expect(() => setRadarValue(GRADES, 0, 9, 1)).toThrow(/axis 9/);
    expect(() => setRadarValue(GRADES, 5, 0, 1)).toThrow(/curve 5/);
  });

  it('setRadarValue grows a short curve only to the edited axis, a skipped value missing', () => {
    const short: RadarData = { kind: 'radar', axes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], curves: [{ id: 'y', values: [4] }] };
    expect(setRadarValue(short, 0, 0, 3).curves[0]!.values).toEqual([3]);
    expect(setRadarValue(short, 0, 2, 7).curves[0]!.values).toEqual([4, NaN, 7]);
    // Drawn: only the values it holds get a point.
    const marks = compileRadar(setRadarValue(short, 0, 0, 3), SIZE, PLOT_THEME, measure).marks;
    expect(marks.filter((m) => m.key.startsWith('point:0:')).map((m) => m.key)).toEqual(['point:0:0']);
    // The table reads a missing value as missing and clears one to missing.
    const table = radarSchema.tables[0]!;
    const column = table.columns(short, undefined as never).find((c) => c.key === 'curve.0')!;
    expect(column.get(short, undefined as never, 1)).toBeUndefined();
    expect(column.set(setRadarValue(short, 0, 2, 7), undefined as never, 2, undefined).curves[0]!.values).toEqual([4, NaN, NaN]);
  });

  it('relabels an axis or a curve, an empty label falling back to its id', () => {
    expect(setRadarAxisLabel(GRADES, 2, 'English').axes[2]).toEqual({ id: 'e', label: 'English' });
    expect(setRadarAxisLabel(GRADES, 0, ' ').axes[0]).toEqual({ id: 'm' });
    expect(setRadarAxisLabel(GRADES, 0, 'Math')).toBe(GRADES);
    expect(setRadarCurveLabel(GRADES, 1, 'Bob').curves[1]).toEqual({ id: 'b', label: 'Bob', values: [50, 40, 100, 75] });
    expect(() => setRadarAxisLabel(GRADES, 7, 'x')).toThrow(/no item 7/);
  });

  it('radarValueAt reads along the axis, rounded to a tenth of a tick', () => {
    const { layout } = byKey(GRADES);
    const at = layout.scale.point(3, 42.3);
    expect(radarValueAt(layout, 3, { x: at.x, y: at.y + 30 })).toBe(42);
  });

  it('radarValueAt reaches an end off the rounding grid exactly, either way round', () => {
    const at = (data: RadarData, value: number, open = false) => {
      const { layout } = byKey(data);
      return radarValueAt(layout, 0, layout.scale.point(0, value), open);
    };
    const odd: RadarData = { ...GRADES, max: 9.81 };
    expect(at(odd, 9.81)).toBe(9.81);
    expect(at(odd, 12)).toBe(9.81);
    expect(at(odd, 5.04)).toBe(5);
    const inner: RadarData = { ...GRADES, min: 0.07, max: 10 };
    expect(at(inner, 0.07)).toBe(0.07);
    expect(at(inner, -3)).toBe(0.07);
    // Open, only the center is exact; past the rim reads on.
    expect(at({ ...inner, max: undefined, curves: [{ id: 'c', values: [9.81] }] }, 0.07, true)).toBe(0.07);
    // A reversed domain: the center holds the larger value.
    const reversed: RadarData = { ...GRADES, min: 9.81, max: 0.07 };
    expect(at(reversed, 9.81)).toBe(9.81);
    expect(at(reversed, 0.07)).toBe(0.07);
    expect(at(reversed, -1)).toBe(0.07);
  });

  it('the editor puts a move handle on each point, and a drag proposes the value under the pointer', () => {
    const { layout, get } = byKey(GRADES);
    const point = get('point:1:1')!;
    const handle = radarEditor.handle(GRADES, { trait: point.data.plotMark, pose: point.pose }) as { at: { x: number; y: number }; cursor: string };
    expect(handle.cursor).toBe('move');
    expect(handle.at.x).toBeCloseTo(centerOf(point.pose).x);
    expect(radarEditor.handle(GRADES, { trait: get('curve:1')!.data.plotMark, pose: get('curve:1')!.pose })).toBeNull();
    const drag = radarEditor.drag(GRADES, point.data.plotMark, SIZE, PLOT_THEME, measure)!;
    expect(drag(layout.scale.point(1, 64.3)).curves[1]!.values).toEqual([50, 64, 100, 75]);
    const offGrid = { ...GRADES, curves: GRADES.curves.map((curve, i) => i === 1 ? { ...curve, values: [50, 64.3, 100, 75] } : curve) };
    const held = radarEditor.drag(offGrid, point.data.plotMark, SIZE, PLOT_THEME, measure)!;
    const original = layout.scale.point(1, 64.3);
    const angle = layout.scale.angle(1);
    expect(held({ x: original.x + 20 * Math.cos(angle), y: original.y + 20 * Math.sin(angle) })).toBe(offGrid);
  });

  it('a drag past the rim raises a value where the rim fits the largest value, and stops at a set max', () => {
    const fitted: RadarData = { ...GRADES, max: undefined };
    const { layout, get } = byKey(fitted);
    const point = get('point:1:2')!;
    const beyond = layout.scale.point(2, 120);
    expect(radarEditor.drag(fitted, point.data.plotMark, SIZE, PLOT_THEME, measure)!(beyond).curves[1]!.values[2]).toBe(120);
    const capped = byKey(GRADES).layout.scale.point(2, 120);
    expect(radarEditor.drag(GRADES, point.data.plotMark, SIZE, PLOT_THEME, measure)!(capped).curves[1]!.values[2]).toBe(100);
  });

  it('a held preview draws a point past a fitted rim on the rim, and hides one past a set max', () => {
    const fitted: RadarData = { ...GRADES, max: undefined };
    const proposed = setRadarValue(fitted, 1, 2, 120);
    const held = { domain: radarEditor.hold!(fitted).domain };
    const preview = compileRadar(proposed, SIZE, PLOT_THEME, measure, held);
    const point = preview.marks.find((m) => m.key === 'point:1:2')!;
    const rim = preview.layout.scale.point(2, 100);
    expect(centerOf(point.pose).x).toBeCloseTo(rim.x);
    expect(centerOf(point.pose).y).toBeCloseTo(rim.y);
    // The commit refits the rim to 120 and draws the point there.
    const commit = byKey(proposed);
    expect(commit.layout.scale.domain[1]).toBe(120);
    expect(centerOf(commit.get('point:1:2')!.pose).y).toBeCloseTo(commit.layout.scale.point(2, 120).y);
    // Past a set max the point is hidden, held or not.
    const capped = setRadarValue(GRADES, 1, 2, 120);
    expect(compileRadar(capped, SIZE, PLOT_THEME, measure, { domain: [0, 100] }).marks.find((m) => m.key === 'point:1:2')).toBeUndefined();
    expect(byKey(capped).get('point:1:2')).toBeUndefined();
  });

  it('edits the title, axis labels and curve labels in place', () => {
    expect(radarEditor.text!(GRADES, { edit: 'title' }, 'Marks').title).toBe('Marks');
    expect(radarEditor.text!(GRADES, { edit: 'axis', axis: 1 }, 'Physics').axes[1]!.label).toBe('Physics');
    expect(radarEditor.text!(GRADES, { edit: 'curve', curve: 0 }, 'Al').curves[0]!.label).toBe('Al');
    expect(radarEditor.text!(GRADES, { edit: 'other' }, 'x')).toBe(GRADES);
  });
});

describe('radar size limits', () => {
  it('draws at most 20 rings, from a spec or typed in the editor, so a huge count draws rather than hangs', () => {
    const { marks } = byKey({ ...GRADES, ticks: 1e9 });
    expect(marks.filter((m) => m.key.startsWith('grid:ring:'))).toHaveLength(RADAR_MAX_RINGS);
    expect(byKey({ ...GRADES, ticks: NaN }).marks.filter((m) => m.key.startsWith('grid:ring:'))).toHaveLength(5);
    const rings = radarSchema.fields.find((f) => f.key === 'ticks')!;
    expect(rings.set(GRADES, 1e9).ticks).toBe(RADAR_MAX_RINGS);
  });
});
