import { signed, spokenSign, textOf, type DisplayKind, type Part } from '../kind';
import { parseNumberIn, unsignedZero } from '../number';
import { roundToPlaces } from '../places';
import { percentKind, type PercentDisplay } from './proportion';

/**
 * A zoom factor. At 2x and below a percentage reads naturally; past it a
 * multiplier is what people say, so 2.5 shows `2.5x`. The choice is made on
 * the text shown, so a readout commits back to itself: `2x` never shows, and
 * percentages run to `205%`, short of the first multiplier past 2x, `2.1x`. Past
 * 100x a tenth is noise: `1009.74` shows `1,010x`. Typed text without a sign
 * reads as percent.
 */
export type ZoomDisplay = {
  kind: 'zoom';
};

/** A {@link ZoomDisplay}. */
export function zoom(): ZoomDisplay {
  return { kind: 'zoom' };
}

const ZOOM_PERCENT: PercentDisplay = { kind: 'percent' };

/** A zoom factor as a multiplier; a percentage is the percent kind's. */
function zoomMultiplier(z: number, locale: string): Part[] {
  const n = (v: number, grouping = false): Part => ({
    type: 'number',
    value: signed(unsignedZero(v, (x) => x.toLocaleString(locale, { useGrouping: grouping, maximumFractionDigits: 1 }))),
  });
  const tenth = roundToPlaces(z, 1);
  return tenth >= 100 ? [n(roundToPlaces(z, 0), true), { type: 'symbol', value: 'x' }] : [n(tenth), { type: 'symbol', value: 'x' }];
}

/**
 * Whether a zoom factor shows as a percentage: up to `205%`, since the first multiplier past 2x a tenth can write is
 * `2.1x`. Below it, `2x` would show; past it, `206%` would commit a factor that shows as `2.1x`.
 */
const zoomAsPercent = (z: number): boolean => roundToPlaces(z, 2) <= 2.05;

/** The built-in `zoom` kind, to spread into a `registerDisplayKind` replacement. */
export const zoomKind: DisplayKind<ZoomDisplay> = {
  kind: 'zoom',
  format: (value, _d, ctx) => {
    if (!Number.isFinite(value)) return [{ type: 'number', value: String(value) }];
    return zoomAsPercent(value) ? percentKind.format(value, ZOOM_PERCENT, ctx) : zoomMultiplier(value, ctx.locale);
  },
  speak: (value, _d, ctx) => {
    if (!Number.isFinite(value)) return String(value);
    if (zoomAsPercent(value)) return percentKind.speak!(value, ZOOM_PERCENT, ctx);
    return spokenSign(`${textOf(zoomMultiplier(value, ctx.locale).slice(0, 1))} times`, ctx.locale);
  },
  parse: (text, _d, ctx) => {
    const t = text.trim();
    if (/[x×X]$/.test(t)) return parseNumberIn(t.slice(0, -1), undefined, ctx.locale);
    return percentKind.parse!(t, ZOOM_PERCENT, ctx);
  },
};
