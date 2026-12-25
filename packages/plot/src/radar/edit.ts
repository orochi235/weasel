/** Edits to a radar, as plain data in and out. */
import type { PlotPoint } from '../marks/types';
import { snapToDomain } from '../valueSnap';
import type { RadarLayout } from './compile';
import type { RadarData } from './types';

/** `data` with curve `curve`'s value on axis `axis` set to `value`. A short curve grows only as far as `axis`, any value
 *  it skips missing (`NaN`), drawn as no point. Throws on a curve or axis it does not hold. */
export function setRadarValue(data: RadarData, curve: number, axis: number, value: number): RadarData {
  const target = data.curves[curve];
  if (target === undefined || !Number.isInteger(axis) || axis < 0 || axis >= data.axes.length) throw new Error(`setRadarValue: curve ${curve} holds no value on axis ${axis}`);
  if (target.values[axis] === value) return data;
  const values = Array.from({ length: Math.max(target.values.length, axis + 1) }, (_, i) => (i === axis ? value : target.values[i] ?? Number.NaN));
  return { ...data, curves: data.curves.map((c, i) => (i === curve ? { ...c, values } : c)) };
}

/** `items` with item `index`'s label set to `text`, trimmed; an empty one, or its id, drops it. `null` when that changes nothing. */
function relabel<T extends { id: string; label?: string }>(items: readonly T[], index: number, text: string, what: string): T[] | null {
  const item = items[index];
  if (item === undefined) throw new Error(`${what}: no item ${index}`);
  const label = text.trim();
  const next = label === '' || label === item.id ? undefined : label;
  if (next === item.label) return null;
  const { label: _, ...rest } = item;
  return items.map((x, i) => (i === index ? (next === undefined ? rest : { ...rest, label: next }) as T : x));
}

/** `data` with axis `axis`'s label set to `text`; an empty label falls back to the axis's id. Throws on an axis it does not hold. */
export function setRadarAxisLabel(data: RadarData, axis: number, text: string): RadarData {
  const axes = relabel(data.axes, axis, text, 'setRadarAxisLabel');
  return axes === null ? data : { ...data, axes };
}

/** `data` with curve `curve`'s label set to `text`; an empty label falls back to the curve's id. Throws on a curve it does not hold. */
export function setRadarCurveLabel(data: RadarData, curve: number, text: string): RadarData {
  const curves = relabel(data.curves, curve, text, 'setRadarCurveLabel');
  return curves === null ? data : { ...data, curves };
}

/** The value on axis `axis` nearest `at`, rounded to a tenth of the scale's tick step, the center's value and (without
 *  `open`) the rim's reached exactly; with `open`, a point past the rim reads past the rim's value, as it should where
 *  the rim fits the largest value rather than a set `max`. */
export function radarValueAt(layout: RadarLayout, axis: number, at: PlotPoint, open = false): number {
  const raw = layout.scale.valueAt(axis, at, open);
  const [inner, outer] = layout.scale.domain;
  const forward = inner <= outer;
  return snapToDomain(raw, layout.scale.domain, layout.scale.tickStep() / 10, { lo: forward || !open, hi: !forward || !open });
}
