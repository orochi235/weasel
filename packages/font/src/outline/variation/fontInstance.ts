/** A variable font opened at one place on its axes: what each of its variation tables says there. */

import { instanceAdvances } from './advances';
import { type Coordinates, normalizedCoordinates } from './coordinates';
import { type GlyfInstance, glyfInstance } from './glyfInstance';
import { type DeltaOf, gdefVariationStore } from './itemVariationStore';
import { type MetricDelta, metricDeltas } from './metricDeltas';

/** Values are in whole font units, and each is the default instance's where the table that varies it is damaged. */
export interface FontInstance {
  readonly postScriptName: string;
  readonly subfamilyNameID?: number;
  /** User units, by axis tag. */
  readonly coordinates: Coordinates;
  /** The same place normalized, one number an axis. */
  readonly normalized: readonly number[];
  /** Reads GDEF's variation store, which GPOS values vary through; `null` in a font without one. */
  readonly valueDelta: DeltaOf | null;
  /** `null` for a font whose outlines are not in `glyf`. */
  readonly glyf: GlyfInstance | null;
  /** `null` for a glyph past the last one `hmtx` covers. */
  advanceOf(gid: number): number | null;
  /** What it changes of the font-wide metrics. */
  readonly metrics: readonly MetricDelta[];
}

/** Whether `instance` stands at every axis's default, where the font's tables already hold its values as stored. */
export const isDefaultInstance = ({ normalized }: FontInstance): boolean =>
  normalized.length > 0 && normalized.every((coord) => coord === 0);

/** `sfnt`, a single variable font, at `coordinates`, the place its instance `postScriptName` stands. */
export function openInstance(
  sfnt: ArrayBuffer, coordinates: Coordinates, postScriptName: string, subfamilyNameID?: number,
): FontInstance {
  const normalized = normalizedCoordinates(sfnt, coordinates) ?? [];
  const glyf = glyfInstance(sfnt, normalized);
  const advanceOf = instanceAdvances(sfnt, normalized, glyf);
  const advances = new Map<number, number | null>();
  return {
    postScriptName,
    subfamilyNameID,
    coordinates,
    normalized,
    valueDelta: gdefVariationStore(sfnt, normalized),
    glyf,
    metrics: metricDeltas(sfnt, normalized),
    advanceOf: (gid) => {
      let advance = advances.get(gid);
      if (advance === undefined) advances.set(gid, advance = advanceOf(gid));
      return advance;
    },
  };
}
