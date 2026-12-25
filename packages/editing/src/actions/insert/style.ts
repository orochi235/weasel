
/** The style params an insert reads, each a shape tool's option of the same name. */
export const STYLE_OPTION_KEYS = ['fill', 'stroke', 'strokeWidth', 'fillRule'] as const;
/** One of {@link STYLE_OPTION_KEYS}. */
export type StyleOptionKey = (typeof STYLE_OPTION_KEYS)[number];

/** The stroke width a new shape is drawn with, in world units, when nothing names one. */
export const DEFAULT_STROKE_WIDTH = 2;

/** The style an insert is drawn with, as `extras.style` hands it to the `insert` dep: core's, named here too. */
export type { InsertStyle } from '@weasel-js/core/engine';
import type { InsertStyle } from '@weasel-js/core/engine';

/** The style `params` carry, or `undefined` when they carry none. */
export function insertStyleOf(params: Readonly<Record<string, unknown>> | undefined): InsertStyle | undefined {
  if (!params) return undefined;
  let style: InsertStyle | undefined;
  for (const key of STYLE_OPTION_KEYS) {
    if (!Object.hasOwn(params, key) || params[key] === undefined) continue;
    (style ??= {})[key] = params[key] as never;
  }
  return style;
}
