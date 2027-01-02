import type { CommandPaint, CommandStroke } from '@weasel-js/paint';
import { getOwn } from '@weasel-js/registry';
import { CHROME_COLORS, chromeColorFrom, type ChromeColorRole } from 'core/selection/chromeColors';

type RoleStroke = Omit<CommandStroke, 'paint'> & { color: ChromeColorRole };

/** How each `polyline` overlay role reads. An action publishes the run and
 *  the word; this table is the whole of the paint. */
const STROKES: Readonly<Record<string, RoleStroke>> = {
  cut: { color: CHROME_COLORS.cut, width: 1, dash: [6, 4] },
  connector: { color: CHROME_COLORS.connector, width: 2, dash: [4, 4] },
  falloff: { color: CHROME_COLORS.falloff, width: 10, cap: 'round', join: 'round' },
  lock: { color: CHROME_COLORS.lock, width: 1.5 },
  /** What a dragged item would be dropped on. */
  target: { color: CHROME_COLORS.target, width: 1.5, dash: [5, 3] },
  /** Where a dragged item would land. */
  insert: { color: CHROME_COLORS.target, width: 3, cap: 'round' },
  /** Where a dragged item is over but cannot land. */
  refused: { color: CHROME_COLORS.refused, width: 3, cap: 'round' },
};

/** The stroke the kit draws a `polyline` overlay of `role` in, or undefined for a role it has none for. For the
 *  dispatcher overlay, and for a tool previewing the same kind of run between gestures: `source` is what the
 *  layer's `draw` is handed, which says what color the view's theme gives it. */
export function overlayRoleStroke(role: string, source: unknown): (CommandStroke & { paint: CommandPaint }) | undefined {
  const entry = getOwn(STROKES, role);
  if (!entry) return undefined;
  const { color, dash, ...stroke } = entry;
  return { ...stroke, ...(dash ? { dash: [...dash] } : {}), paint: { color: chromeColorFrom(source, color) } };
}
