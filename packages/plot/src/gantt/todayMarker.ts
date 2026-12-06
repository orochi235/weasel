/** How a gantt draws its line at today, read from the `todayMarker` style as written. */
import { seriesColor, type PlotTheme } from '../theme';

/** The today line's stroke, from the `todayMarker` style's `stroke`, `stroke-width`, `opacity` and `stroke-opacity`
 *  where it gives them. */
export function todayStroke(style: string | undefined, theme: PlotTheme): { color: string; width: number; opacity?: number } {
  // Declarations part at `;` or `,`, but not at a comma inside `rgb(…)`.
  const decls = new Map((style ?? '').split(/[;,](?![^(]*\))/).map((d) => {
    const colon = d.indexOf(':');
    return [colon < 0 ? '' : d.slice(0, colon).trim().toLowerCase(), d.slice(colon + 1).trim()] as const;
  }));
  const color = decls.get('stroke');
  const width = Number(/^[\d.]+/.exec(decls.get('stroke-width') ?? '')?.[0]);
  const alphas = [decls.get('opacity'), decls.get('stroke-opacity')].map(alphaOf).filter((a) => a !== undefined);
  return {
    color: color || seriesColor(theme, 9),
    width: Number.isFinite(width) && width >= 0 ? width : 2,
    ...(alphas.length > 0 ? { opacity: alphas.reduce((a, b) => a * b, 1) } : {}),
  };
}

/** A CSS `<alpha-value>`, a number or a percentage, clamped to 0..1; `undefined` for one that does not read. */
function alphaOf(text: string | undefined): number | undefined {
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+))(%?)$/.exec(text ?? '');
  if (m === null) return undefined;
  const value = Number(m[1]) / (m[2] === '%' ? 100 : 1);
  return Math.min(1, Math.max(0, value));
}
