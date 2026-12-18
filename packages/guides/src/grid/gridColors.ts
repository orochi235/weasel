import type { ChromeColorRole } from '@weasel-js/core';

/** The theme roles a grid is drawn in: its lines, the accent every N cells, the subdivisions, and a highlighted cell.
 *  A mid gray weighted by opacity shows on a white canvas and a dark one alike. */
export const GRID_COLORS = {
  line: { token: '--wzl-canvas-grid', fallback: 'rgba(128, 128, 128, 0.25)' },
  accent: { token: '--wzl-canvas-grid-accent', fallback: 'rgba(128, 128, 128, 0.45)' },
  sub: { token: '--wzl-canvas-grid-sub', fallback: 'rgba(128, 128, 128, 0.12)' },
  cell: { token: '--wzl-canvas-grid-cell', fallback: 'rgba(127, 176, 105, 0.15)' },
} as const satisfies Readonly<Record<string, ChromeColorRole>>;
