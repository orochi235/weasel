/** How a gantt draws its line at today, read from the `todayMarker` style as written. */
import { seriesColor, type PlotTheme } from '../theme';

/** The today line's color and width: the `todayMarker` style's `stroke` and `stroke-width` where it gives them. */
export function todayStroke(style: string | undefined, theme: PlotTheme): { color: string; width: number } {
  // Declarations part at `;` or `,`, but not at a comma inside `rgb(…)`.
  const decls = new Map((style ?? '').split(/[;,](?![^(]*\))/).map((d) => {
    const colon = d.indexOf(':');
    return [colon < 0 ? '' : d.slice(0, colon).trim().toLowerCase(), d.slice(colon + 1).trim()] as const;
  }));
  const color = decls.get('stroke');
  const width = Number(/^[\d.]+/.exec(decls.get('stroke-width') ?? '')?.[0]);
  return { color: color || seriesColor(theme, 9), width: Number.isFinite(width) && width >= 0 ? width : 2 };
}
