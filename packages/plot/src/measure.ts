import { measureTextBounds } from '@weasel-js/text';
import type { PlotFont } from './theme';

/** How wide and tall one line of text is set in `font`. */
export type PlotMeasure = (text: string, font: PlotFont) => { width: number; height: number };

/** Measures as the kit's text renderer lays text out, from the registered face's metrics; a line is 1.2 sizes tall. */
export const textMeasure: PlotMeasure = (text, font) => {
  const { width, height } = measureTextBounds(text, {
    fontFamily: font.fontFamily, fontSize: font.fontSize, ...(font.fontWeight !== undefined ? { fontWeight: font.fontWeight } : {}),
  });
  return { width: Math.ceil(width), height: Math.ceil(Math.max(height, text.split(/\r?\n/).length * font.fontSize * 1.2)) };
};

/** `font` at `scale` times its size, and a measure of text set in it: that of the full size scaled, so what fits at one
 *  scale fits at every other. Asked about another size, the measure answers for that size the same way, `scale` times
 *  `measure` at the size over `scale`, so text fitted smaller still is measured as it is drawn. */
export function scaledText(font: PlotFont, measure: PlotMeasure, scale: number): { font: PlotFont; measure: PlotMeasure } {
  if (scale === 1) return { font, measure };
  return {
    font: { ...font, fontSize: font.fontSize * scale },
    measure: (text, style) => {
      // The scaled font's own size divides back to exactly the full one.
      const size = style.fontSize === font.fontSize * scale ? font.fontSize : style.fontSize / scale;
      const bounds = measure(text, { ...style, fontSize: size });
      return { width: bounds.width * scale, height: bounds.height * scale };
    },
  };
}
