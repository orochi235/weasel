import type { ChromeColorRole } from '@weasel-js/core';

/** The theme roles the path tools draw in, past the kit's own (`CHROME_COLORS`). */
export const PATH_TOOL_COLORS = {
  /** A subpath the pen has finished, behind the one it is drawing. */
  penDone: { token: '--wzl-canvas-pen-done', fallback: '#8a7a5e' },
  comb: { token: '--wzl-canvas-comb', fallback: 'rgba(224, 102, 58, 0.75)' },
  direction: { token: '--wzl-canvas-direction', fallback: '#e8590c' },
  poise: { token: '--wzl-canvas-poise', fallback: '#9b6bd6' },
  constraint: { token: '--wzl-canvas-constraint', fallback: '#0e9f8e' },
  constraintConflict: { token: '--wzl-canvas-constraint-conflict', fallback: '#e5484d' },
} as const satisfies Readonly<Record<string, ChromeColorRole>>;

/** `base` with every entry of `over` laid on it that is not undefined: a
 *  style or option set to undefined keeps `base`'s value, the resolved theme
 *  color or the default, as one left out does. */
export function laidOver<T extends object>(base: T, over: { readonly [K in keyof T]?: T[K] | undefined } | undefined): T {
  const out = { ...base };
  if (!over) return out;
  for (const key of Object.keys(over) as (keyof T)[]) {
    const value = over[key];
    if (value !== undefined) out[key] = value as T[keyof T];
  }
  return out;
}
