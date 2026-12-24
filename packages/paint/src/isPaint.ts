import { curve, type Ease } from '@msb235/blits';
import { getOwn } from '@weasel-js/registry';
import { isColorSpace } from './colorSpaces';
import type { Paint } from './paint';

type Fields = Record<string, unknown>;

const isPoint = (v: unknown): boolean =>
  typeof v === 'object' && v !== null && typeof (v as Fields).x === 'number' && typeof (v as Fields).y === 'number';
/** Whether a stop's `ease` is absent or one that can be drawn. A sampler throws on any other, in the middle of a frame. */
const isEase = (v: unknown): boolean => {
  if (v === undefined) return true;
  if (typeof v !== 'string' && typeof v !== 'object') return false;
  try {
    curve(v as Ease);
    return true;
  } catch {
    return false;
  }
};
const isStops = (v: unknown): boolean =>
  Array.isArray(v) && v.every((s) => typeof s === 'object' && s !== null && typeof (s as Fields).offset === 'number' && typeof (s as Fields).color === 'string'
    && isEase((s as Fields).ease));
/** What a gradient of any kind blends by. */
const isRamp = (p: Fields): boolean =>
  isStops(p.stops) && (p.interpolate === undefined || isColorSpace(p.interpolate)) && (p.hue === undefined || p.hue === 'shorter' || p.hue === 'longer');
const colored = (p: Fields): boolean => typeof p.color === 'string';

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
  'radial-gradient': (p) => isPoint(p.center) && typeof p.radius === 'number' && isRamp(p),
  'conic-gradient': (p) => isPoint(p.center) && typeof p.angle === 'number' && isRamp(p),
};

/** Whether a value is a `Paint` at all: an object naming a kind, or one carrying a color, which is the solid
 *  member with its optional tag left off. A built-in kind must carry the fields it is drawn from, so a gradient
 *  cut short is no paint; a registered kind's fields are its own, so `color` stays unknown. What stands between
 *  code expecting a paint and a value read from storage or a file, which may be anything. */
export function isPaint(value: unknown): value is { kind?: string; color?: unknown } {
  if (typeof value !== 'object' || value === null) return false;
  const paint = value as Fields;
  if (paint.kind === undefined) return colored(paint);
  if (typeof paint.kind !== 'string') return false;
  const shape = getOwn(BUILTIN_SHAPES, paint.kind);
  return shape === undefined || shape(paint);
}
