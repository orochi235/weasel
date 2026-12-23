/** A chart's title: one bold line across its top, which a text edit sets. Every kind draws its title this way. */
import { boldFont, textMark } from './marks/text';
import type { PlotMark } from './marks/types';
import type { PlotMeasure } from './measure';
import type { PlotFont, PlotTheme } from './theme';

/** The room every chart leaves around its edge. */
export const CHART_PAD = 12;
const GAP = 8;
/** The least size a title shrinks to, however narrow its box. */
const MIN_SIZE = 1;

/** `title` centered across the top of a box `width` wide, keyed `title`, and where the rest of the chart starts below
 *  it: {@link CHART_PAD} down when there is no title, or one of only whitespace. A title wider than the box inside its
 *  padding is set smaller until it fits, and written whole. */
export function chartTitle(
  title: string | undefined, width: number, theme: PlotTheme, measure: PlotMeasure,
): { marks: PlotMark[]; top: number } {
  if (!title?.trim()) return { marks: [], top: CHART_PAD };
  const font = fittedFont(title, Math.max(0, width - 2 * CHART_PAD), theme.font, measure);
  const mark = textMark({
    key: 'title', text: title, x: width / 2, y: CHART_PAD, baseline: 'top', font, color: theme.text, measure, bold: true,
    datum: { edit: 'title' },
  });
  return { marks: [mark], top: CHART_PAD + mark.pose.height + GAP };
}

/** `font` at the largest size up to its own, down to {@link MIN_SIZE}, at which `title` set bold is at most `room`
 *  wide. A measure that rounds can need a second step. */
function fittedFont(title: string, room: number, font: PlotFont, measure: PlotMeasure): PlotFont {
  let size = font.fontSize;
  for (let step = 0; step < 4; step++) {
    const wide = measure(title, boldFont({ ...font, fontSize: size })).width;
    if (wide <= room || size <= MIN_SIZE) break;
    size = Math.max(MIN_SIZE, Math.min(size * room / wide, size - 0.5));
  }
  return size === font.fontSize ? font : { ...font, fontSize: size };
}

/** `data` with its title set to `text`, trimmed; an empty one drops it. `data` itself when that changes nothing. Only a
 *  `data` whose `title` is optional and takes any string is taken, since clearing the title removes it and setting it
 *  writes whatever was typed. */
export function withTitle<
  D extends ('title' extends keyof D
    ? Partial<Pick<D, 'title' & keyof D>> extends Pick<D, 'title' & keyof D>
      ? string extends D['title' & keyof D] ? { title?: string } : never
      : never
    : { title?: string }),
>(data: D, text: string): D {
  const title = text.trim();
  if (title === '' ? !('title' in data) : data.title === title) return data;
  const { title: _, ...rest } = data;
  return (title === '' ? rest : { ...rest, title }) as D;
}
