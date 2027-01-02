/** Whether a value read from a file is a marker a connector can be drawn with. */
import {
  isPaint, tryParseColor, type MarkerDrawing, type MarkerRef, type Paint, type GradStop, type ColorSpace,
  type PaintUnits,
} from '@weasel-js/paint';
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

const isOpacity: Check = (v) => isLength(v) && (v as number) <= 1;
const oneOf = <T extends string>(...values: T[]): Check => (v) => values.some((value) => value === v);
const isString: Check = (v) => typeof v === 'string';
const point = holds<{ x: number; y: number }>({ x: need(isFiniteNumber), y: need(isFiniteNumber) });
const units = maybe(oneOf<PaintUnits>('bounds', 'local', 'world', 'screen'));
const opacity = maybe(isOpacity);
const stop = holds<GradStop>({ offset: need(isFiniteNumber), color: need(isColor), ease: maybe(() => true) });
const ramp = {
  opacity, units, stops: need((v) => Array.isArray(v) && v.every(stop)),
  interpolate: maybe(oneOf<ColorSpace>('rgb', 'srgb-linear', 'hsl', 'oklab', 'oklch')),
  hue: maybe(oneOf('shorter', 'longer')),
};
const transform = maybe((v) => Array.isArray(v) && v.length === 4 && [...v].every(isFiniteNumber));
const pattern = { opacity, units, origin: maybe(point), transform };
const extent = { width: maybe(isFiniteNumber), height: maybe(isFiniteNumber) };
const tile = { ...pattern, color: need(isColor), size: maybe(isFiniteNumber) };
const hatch = { ...tile, lineWidth: maybe(isFiniteNumber) };

type PaintKind = NonNullable<Paint['kind']>;
type PaintOf<K extends PaintKind> = K extends 'solid' ? Extract<Paint, { kind?: 'solid' }> : Extract<Paint, { kind: K }>;
const paintFields = {
  solid: holds<PaintOf<'solid'>>({ kind: maybe(oneOf('solid')), color: need(isColor), opacity }),
  'linear-gradient': holds<PaintOf<'linear-gradient'>>({ kind: need(oneOf('linear-gradient')), ...ramp, from: need(point), to: need(point) }),
  'radial-gradient': holds<PaintOf<'radial-gradient'>>({ kind: need(oneOf('radial-gradient')), ...ramp, center: need(point), radius: need(isFiniteNumber), transform }),
  'conic-gradient': holds<PaintOf<'conic-gradient'>>({ kind: need(oneOf('conic-gradient')), ...ramp, center: need(point), angle: need(isFiniteNumber), transform }),
  hatch: holds<PaintOf<'hatch'>>({ kind: need(oneOf('hatch')), ...hatch }),
  crosshatch: holds<PaintOf<'crosshatch'>>({ kind: need(oneOf('crosshatch')), ...hatch }),
  dots: holds<PaintOf<'dots'>>({ kind: need(oneOf('dots')), ...tile, radius: maybe(isFiniteNumber) }),
  chunks: holds<PaintOf<'chunks'>>({
    kind: need(oneOf('chunks')), ...tile, bg: maybe(isColor), density: maybe(isFiniteNumber),
    chunkSize: maybe(isFiniteNumber), seed: maybe(isFiniteNumber),
  }),
  image: holds<PaintOf<'image'>>({ kind: need(oneOf('image')), ...pattern, ...extent, src: need(isString) }),
  texture: holds<PaintOf<'texture'>>({
    kind: need(oneOf('texture')), ...pattern, ...extent, texture: need(holds<{ id: string }>({ id: need(isString) })),
  }),
} satisfies Record<PaintKind, Check>;

const isMarkerPaint: Check = (v) => {
  if (v === 'line' || v === 'none') return true;
  // Also checks gradient easing and recognizes registered paint kinds.
  if (!isPaint(v)) return false;
  const check = getOwn(paintFields, v.kind ?? 'solid');
  const alpha = getOwn(v as Record<string, unknown>, 'opacity');
  return check === undefined ? alpha === undefined || isOpacity(alpha) : check(v);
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
  opacity,
  drawing: maybe(isDrawing),
});

/** Whether `v` is a marker's key, a whole `MarkerRef` object, or `null` for no marker. */
export const isMarker: Check = (v) => v === null || isKey(v) || isMarkerObject(v);
