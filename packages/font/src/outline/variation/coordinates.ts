/**
 * Where a variable font's instance stands on each axis: its `fvar` coordinates normalized to −1…1 and bent by
 * `avar`, the form every variation table states its regions in.
 */

import { getOwn } from '@weasel-js/registry';
import { tableOf } from '../container/sfnt';
import { tagAt } from '../container/tag';
import { deltaSetIndexes } from './advances';
import { itemVariationStore } from './itemVariationStore';
import { inRange } from './inRange';

/** An instance's place on each axis in user units, by axis tag. */
export type Coordinates = Readonly<Record<string, number>>;

/** Throws a `RangeError` on a table that runs past its end. */
function readAxes(fvar: DataView): { tag: string; min: number; standard: number; max: number }[] {
  const fixed = (at: number) => fvar.getInt32(at) / 65536;
  const start = fvar.getUint16(4);
  const size = fvar.getUint16(10);
  return Array.from({ length: fvar.getUint16(8) }, (_, i) => {
    const at = start + i * size;
    return { tag: tagAt(fvar, at), min: fixed(at + 4), standard: fixed(at + 8), max: fixed(at + 12) };
  });
}

/** A named instance as `fvar` lists it. */
export interface FvarInstance {
  readonly subfamilyNameID: number;
  /** `null` where it states none. */
  readonly postScriptNameID: number | null;
  readonly coordinates: Coordinates;
}

/** The named instances an `fvar` table lists, or none where they cannot be read. */
export function readInstances(fvar: DataView): FvarInstance[] {
  return inRange(() => {
    const axes = readAxes(fvar);
    const size = fvar.getUint16(14);
    const named = 4 + axes.length * 4;
    // Records laid over one another would list more instances than the table has bytes for.
    if (size < named) return [];
    const start = fvar.getUint16(4) + axes.length * fvar.getUint16(10);
    return Array.from({ length: fvar.getUint16(12) }, (_, i) => {
      const at = start + i * size;
      const postScriptNameID = size >= named + 2 ? fvar.getUint16(at + named) : 0xffff;
      return {
        subfamilyNameID: fvar.getUint16(at),
        postScriptNameID: postScriptNameID === 0xffff ? null : postScriptNameID,
        coordinates: Object.fromEntries(axes.map(({ tag }, a) => [tag, fvar.getInt32(at + 4 + a * 4) / 65536])),
      };
    });
  }) ?? [];
}

/** Applies the axis maps and cross-axis deltas, or returns `null` for an unreadable table. */
function readAvar(avar: DataView, axisCount: number, coords: readonly number[]): number[] | null {
  return inRange(() => {
    const version = avar.getUint32(0);
    if ((version !== 0x00010000 && version !== 0x00020000) || avar.getUint16(6) !== axisCount) return null;
    let at = 8;
    const mapped = coords.map((coord) => {
      const count = avar.getUint16(at);
      at += 2;
      const map = Array.from({ length: count }, () => {
        const pair = [avar.getInt16(at) / 16384, avar.getInt16(at + 2) / 16384] as const;
        at += 4;
        return pair;
      });
      const value = bent(map, coord);
      return version === 0x00020000 ? Math.round(value * 16384) / 16384 : value;
    });
    if (version === 0x00010000) return mapped;
    const map = avar.getUint32(at);
    const store = avar.getUint32(at + 4);
    const indexes = mapped.map((_, axis): [number, number] => {
      if (map === 0) return [0, axis];
      if (avar.getUint8(map) > 1) throw new RangeError('unknown axis index map format');
      return deltaSetIndexes(avar, map, axis);
    });
    if (store === 0) return mapped;
    const delta = itemVariationStore(avar, store, mapped, true);
    if (!delta) return null;
    return mapped.map((coord, axis) => {
      const [outer, inner] = indexes[axis]!;
      return Math.max(-1, Math.min(1, coord + Math.round(delta(outer, inner)) / 16384));
    });
  });
}

/** Can the `avar` of `sfnt` be read for the axes its `fvar` states? True of a font with no `avar`. */
export function hasReadableAvar(sfnt: ArrayBuffer): boolean {
  const fvar = tableOf(sfnt, 'fvar');
  const avar = tableOf(sfnt, 'avar');
  if (!avar) return true;
  const axes = fvar && inRange(() => readAxes(fvar));
  return !!axes && readAvar(avar, axes.length, axes.map(() => 0)) !== null;
}

/** `v` through the piecewise-linear `map`; unchanged by one whose stops do not ascend. */
function bent(map: readonly (readonly [number, number])[], v: number): number {
  for (let i = 1; i < map.length; i++) if (map[i]![0] <= map[i - 1]![0]) return v;
  const after = map.findIndex(([from]) => from >= v);
  if (map.length === 0) return v;
  if (after < 0) return v + map[map.length - 1]![1] - map[map.length - 1]![0];
  const [from, to] = map[after]!;
  if (from === v || after === 0) return v + to - from;
  const [prevFrom, prevTo] = map[after - 1]!;
  return prevTo + ((v - prevFrom) * (to - prevTo)) / (from - prevFrom);
}

/**
 * `coordinates` normalized, one number an axis in `fvar` order, rounded to the 1/16384 the tables count in. An axis it
 * does not name, or one whose range is out of order, stands at its default, 0. `null` when the font's `fvar` cannot be
 * read.
 */
export function normalizedCoordinates(sfnt: ArrayBuffer, coordinates: Coordinates): number[] | null {
  const fvar = tableOf(sfnt, 'fvar');
  const axes = fvar && inRange(() => readAxes(fvar));
  if (!axes) return null;
  const avar = tableOf(sfnt, 'avar');
  const linear = axes.map(({ tag, min, standard, max }) => {
    const asked = getOwn(coordinates, tag);
    if (asked === undefined || !Number.isFinite(asked) || min > standard || standard > max) return 0;
    const v = Math.min(max, Math.max(min, asked));
    const side = v < standard ? standard - min : max - standard;
    return side === 0 ? 0 : (v - standard) / side;
  });
  const mapped = avar && readAvar(avar, axes.length, linear);
  return (mapped ?? linear).map((coord) => Math.round(coord * 16384) / 16384);
}

/** The share of one axis's region `start…peak…end` that applies at `v`: 1 at the peak, 0 outside it. */
export function axisScalar(v: number, start: number, peak: number, end: number): number {
  // A region that does not depend on this axis, or whose stops the format calls invalid, leaves it out.
  if (peak === 0 || v === peak || start > peak || peak > end || (start < 0 && end > 0)) return 1;
  if (v <= start || v >= end) return 0;
  return v < peak ? (v - start) / (peak - start) : (end - v) / (end - peak);
}
