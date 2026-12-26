import { deepEqual } from '@weasel-js/registry';
import { tryParseColor } from './color';
import { isSolidPaint, type SolidPaint } from './commandPaint';
import type { Paint } from './paint';

/** Below this, two channels or two alphas read as one: well under an 8-bit step. */
const SAME = 1e-9;

/** A solid paint as it draws: its color's channels, and its color's own alpha times its `opacity`. A color the kit
 *  cannot read gives null. */
function drawnSolid(paint: SolidPaint): readonly [number, number, number, number] | null {
  const rgba = tryParseColor(paint.color);
  return rgba && [rgba[0], rgba[1], rgba[2], rgba[3] * (paint.opacity ?? 1)];
}

/**
 * Whether two paints paint the same, reading the defaults a paint may leave out: a missing `kind` is solid, a
 * missing `opacity` is 1, and a solid color's own alpha folds into its opacity, as `solid()` moves it. So
 * `{ color: '#ff0000' }`, `{ kind: 'solid', color: '#FF0000FF', opacity: 1 }` and `{ color: 'red' }` are one paint.
 * A solid color the kit cannot read compares as written. Other kinds compare field by field, `opacity` defaulted.
 * `null` and `undefined`, no paint, equal each other and nothing else.
 */
export function paintsEqual(a: Paint | null | undefined, b: Paint | null | undefined): boolean {
  if (a == null || b == null) return a == null && b == null;
  const solidA = isSolidPaint(a);
  if (solidA !== isSolidPaint(b)) return false;
  if (solidA) {
    const [x, y] = [drawnSolid(a as SolidPaint), drawnSolid(b as SolidPaint)];
    if (x === null || y === null) {
      return (a as SolidPaint).color === (b as SolidPaint).color && (a.opacity ?? 1) === (b.opacity ?? 1);
    }
    return x.every((v, i) => Math.abs(v - y[i]!) < SAME);
  }
  return (a.opacity ?? 1) === (b.opacity ?? 1)
    && deepEqual({ ...a, opacity: undefined }, { ...b, opacity: undefined }, { undefinedAsAbsent: true });
}
