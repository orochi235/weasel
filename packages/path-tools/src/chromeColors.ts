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
