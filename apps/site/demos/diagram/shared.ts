/** What the diagram demos have in common: the theme, the port look, the type size, and how a connect joins the data. */
import { DIAGRAM_THEMES, edgeIdOf, type DataEdge, type DiagramTheme, type DiagramViewProps } from '@weasel-js/diagram';
import { useThemeOptional } from '@weasel-js/theme/react';

export const FONT = { fontFamily: 'sans-serif', fontSize: 13 } as const;

/** The theme a diagram is drawn in under the site's color mode: ink on white in light mode, and the kit's own dark
 *  colors, its default, in dark. Spread into the options `diagramScene` takes. */
export function useDiagramTheme(): { theme?: DiagramTheme } {
  return useThemeOptional()?.selection.mode === 'light' ? LIGHT : DARK;
}
const LIGHT = { theme: DIAGRAM_THEMES.paper! };
const DARK = {};

export const PORTS: DiagramViewProps['portOptions'] = { fill: { paint: { color: '#e0913f' } }, cursor: 'crosshair' };

/** `edges` with `edge` added, unless one with its id is already there: the scene
 *  draws one edge per id, so a second would be data nothing shows. */
export function connected<E extends readonly DataEdge[]>(edges: E, edge: DataEdge): E | DataEdge[] {
  const id = edgeIdOf(edge);
  return edges.some((e) => edgeIdOf(e) === id) ? edges : [...edges, edge];
}
