/** The length a shape states for itself (`pathLength`), which its dashes are measured by. */
import { pathLengthTable, type Path } from '@weasel-js/geom';
import { dimension } from './propertyLengths';

/** What a dash length on `el` is multiplied by to be in user units: the length `shape` draws over the one `el` states as
 *  its `pathLength`, 1 where that is no number SVG takes, and 0 for a `pathLength` of 0, which SVG strokes solid. */
export function statedDashScale(el: Element, shape: () => Path | null): number {
  const stated = dimension(el.getAttribute('pathLength')?.trim() ?? '');
  if (!stated || stated.unit !== '' || stated.n < 0) return 1;
  if (stated.n === 0) return 0;
  const path = shape();
  return path ? pathLengthTable(path).total / stated.n : 1;
}

/** `T` as {@link withDashScale} returns it: every other field kept, and `dash` and `dashOffset` optional and widened,
 *  since a scale changes their values and a scale of 0 drops them. */
export type DashScaled<T> = Omit<T, 'dash' | 'dashOffset'> & { dash?: number[]; dashOffset?: number };

/** `stroke` with its dashes and their offset times `scale`, a {@link statedDashScale}: `stroke` itself where that
 *  leaves them as they are, and a solid stroke at 0. */
export function withDashScale<T extends { dash?: number[]; dashOffset?: number }>(stroke: T, scale: number): DashScaled<T> {
  // Left as it is, `T` already has the shape the widened type allows.
  if (scale === 1 || (!stroke.dash?.length && !stroke.dashOffset)) return stroke as DashScaled<T>;
  const { dash, dashOffset, ...rest } = stroke;
  if (scale === 0) return rest;
  return { ...rest, ...(dash ? { dash: dash.map((d) => d * scale) } : {}), ...(dashOffset ? { dashOffset: dashOffset * scale } : {}) };
}
