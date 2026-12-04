/** The one table for CSS's viewport units, shared by geometry lengths and media queries. */

type Viewport = { readonly width: number; readonly height: number };

/** How many px one of `unit`, lowercase, is against `viewport`; `undefined` for a unit that is not `vw`, `vh`, `vmin`, or `vmax`. */
export function viewportUnitPx(unit: string, viewport: Viewport): number | undefined {
  switch (unit) {
    case 'vw': return viewport.width / 100;
    case 'vh': return viewport.height / 100;
    case 'vmin': return Math.min(viewport.width, viewport.height) / 100;
    case 'vmax': return Math.max(viewport.width, viewport.height) / 100;
    default: return undefined;
  }
}

export const isViewportUnit = (unit: string): boolean => viewportUnitPx(unit, { width: 0, height: 0 }) != null;
