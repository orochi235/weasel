import { emsPer, fixedPx } from './fontSize';
import { isViewportUnit } from '../stylesheets/viewportUnits';

export const LENGTH = /^\s*([-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?)\s*([a-z%]*)\s*$/i;

/** An SVG length in units the geometry reader can place, tested without a particular element. */
export function supportedLength(raw: string, percentages = false): number | null {
  const m = LENGTH.exec(raw);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (!Number.isFinite(n)) return null;
  if (unit === '%') return percentages ? n : null;
  return unit === '' || fixedPx(unit) !== undefined || emsPer(unit) !== undefined || isViewportUnit(unit) ? n : null;
}
