import { getOwn, isFiniteNumber } from '@weasel-js/registry';
import { isEase } from './ease';
import type { Paint, PaintUnits } from './paint';
import { TILE_SPEC_FIELDS } from './patternPaint';

type Fields = Record<string, unknown>;

const isPoint = (v: unknown): boolean =>
  typeof v === 'object' && v !== null && typeof (v as Fields).x === 'number' && typeof (v as Fields).y === 'number';
const isStops = (v: unknown): boolean =>
  Array.isArray(v) && v.every((s) => typeof s === 'object' && s !== null && typeof (s as Fields).offset === 'number' && typeof (s as Fields).color === 'string'
    && isEase((s as Fields).ease));
/** What a gradient of any kind blends by. Any `interpolate` passes, since a space there is none of blends through OKLab. */
const isRamp = (p: Fields): boolean =>
  isStops(p.stops) && (p.hue === undefined || p.hue === 'shorter' || p.hue === 'longer');
/** A linear map, `[a, b, c, d]`. */
const isLinearMap = (v: unknown): boolean => Array.isArray(v) && v.length === 4 && [...v].every(isFiniteNumber);
const colored = (p: Fields): boolean => typeof p.color === 'string';

const UNITS = new Set<PaintUnits>(['bounds', 'local', 'world', 'screen']);
const optional = (v: unknown, valid: (v: unknown) => boolean): boolean => v === undefined || valid(v);

function optionalFields(p: Fields, kind: NonNullable<Paint['kind']>): boolean {
  if (!optional(p.opacity, isFiniteNumber)
    || !optional(p.units, (v) => typeof v === 'string' && UNITS.has(v as PaintUnits))) return false;
  const tileFields = getOwn(TILE_SPEC_FIELDS, kind);
  const hasExtent = kind === 'image' || kind === 'texture';
  if (tileFields === undefined && !hasExtent) return true;
  if (!optional(p.origin, isPoint)
    || !optional(p.transform, isLinearMap)) return false;
  if (tileFields === undefined) return optional(p.width, isFiniteNumber) && optional(p.height, isFiniteNumber);
  return Object.entries(tileFields).every(([key, type]) => optional(getOwn(p, key), (v) => typeof v === type));
}

/** What each built-in kind needs beyond its `kind` to be drawn. A kind not listed is a registered one, whose
 *  fields its own drawer reads. */
const BUILTIN_SHAPES: Readonly<Record<NonNullable<Paint['kind']>, (paint: Fields) => boolean>> = {
  solid: colored,
  hatch: colored,
  crosshatch: colored,
  dots: colored,
  chunks: colored,
  image: (p) => typeof p.src === 'string',
  texture: (p) => typeof p.texture === 'object' && p.texture !== null && typeof (p.texture as Fields).id === 'string',
  'linear-gradient': (p) => isPoint(p.from) && isPoint(p.to) && isRamp(p),
  'radial-gradient': (p) => isPoint(p.center) && typeof p.radius === 'number' && optional(p.transform, isLinearMap) && isRamp(p),
  'conic-gradient': (p) => isPoint(p.center) && typeof p.angle === 'number' && optional(p.transform, isLinearMap) && isRamp(p),
};

/** Whether a value is a `Paint` at all: an object naming a kind, or one carrying a color, which is the solid
 *  member with its optional tag left off. A built-in kind checks its required fields and any optional drawing fields
 *  supplied; a registered kind's fields are its own, so `color` stays unknown. What stands between
 *  code expecting a paint and a value read from storage or a file, which may be anything. */
export function isPaint(value: unknown): value is { kind?: string; color?: unknown } {
  if (typeof value !== 'object' || value === null) return false;
  const paint = value as Fields;
  const kind = paint.kind === undefined ? 'solid' : paint.kind;
  if (typeof kind !== 'string') return false;
  const shape = getOwn(BUILTIN_SHAPES, kind);
  return shape === undefined || (shape(paint) && optionalFields(paint, kind as NonNullable<Paint['kind']>));
}
