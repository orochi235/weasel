/** Whether a value read from a file is a marker a connector can be drawn with. */
import { isPaint, tryParseColor, type MarkerDrawing, type MarkerRef } from '@weasel-js/core';
import { pathFromD } from '@weasel-js/geom';
import { getOwn, isPlainObject } from '@weasel-js/registry';

type Check = (v: unknown) => boolean;
/** A check for every field of `T`, so a field added to it does not compile until it has one. */
type Checks<T> = { readonly [K in keyof Required<T>]: { required: undefined extends T[K] ? false : true; ok: Check } };

const need = (ok: Check) => ({ required: true, ok }) as const;
const maybe = (ok: Check) => ({ required: false, ok }) as const;

const holds = <T>(checks: Checks<T>): Check => (v) => isPlainObject(v)
  && Object.entries<{ required: boolean; ok: Check }>(checks).every(([key, { required, ok }]) => {
    const held = getOwn(v, key);
    return held === undefined ? !required : ok(held);
  });

const isFiniteNumber: Check = (v) => typeof v === 'number' && Number.isFinite(v);
const isLength: Check = (v) => isFiniteNumber(v) && (v as number) >= 0;
const isColor: Check = (v) => typeof v === 'string' && tryParseColor(v) !== null;
const isKey: Check = (v) => typeof v === 'string' && v !== '';

const isMarkerPaint: Check = (v) => {
  if (v === 'line' || v === 'none') return true;
  if (!isPaint(v)) return false;
  const { color, stops } = v as { color?: unknown; stops?: unknown };
  return (color === undefined || isColor(color))
    && (!Array.isArray(stops) || stops.every((s) => isColor((s as { color?: unknown } | null)?.color)));
};

const isPathData: Check = (v) => {
  if (typeof v !== 'string') return false;
  let ok = true;
  pathFromD(v, () => { ok = false; });
  return ok;
};

const isOutline = holds<NonNullable<MarkerDrawing['outline']>>({ width: need(isLength), paint: maybe(isMarkerPaint) });

const isDrawing = holds<MarkerDrawing>({
  d: need(isPathData),
  fillRule: maybe((v) => v === 'nonzero' || v === 'evenodd'),
  fill: maybe(isMarkerPaint),
  outline: maybe(isOutline),
  inset: maybe(isFiniteNumber),
  orient: maybe((v) => v === 'auto' || isFiniteNumber(v)),
});

const isMarkerObject = holds<Exclude<MarkerRef, string>>({
  key: need(isKey),
  size: maybe((v) => isLength(v) || (isPlainObject(v) && isLength(v.px))),
  opacity: maybe((v) => isLength(v) && (v as number) <= 1),
  drawing: maybe(isDrawing),
});

/** Whether `v` is a marker's key, a whole `MarkerRef` object, or `null` for no marker. */
export const isMarker: Check = (v) => v === null || isKey(v) || isMarkerObject(v);
