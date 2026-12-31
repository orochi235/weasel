import { rampSteps, THEMES, weaselTheme, type ResolvedTheme, type Theme } from '@weasel-js/theme';
import { getOwn } from '@weasel-js/registry';
import { wrapPositive } from '@weasel-js/geom';

/** The face a chart's text is set in. */
export interface PlotFont {
  fontFamily: string;
  fontSize: number;
  /** Default 400. */
  fontWeight?: number;
}

/** The colors a chart is drawn in, by role, and its face. Plain strings, so a scene can keep it. */
export interface PlotTheme {
  /** Titles, labels and values. */
  text: string;
  /** Axis rules and ticks. */
  axis: string;
  /** Grid lines behind the marks. */
  grid: string;
  /** The colors series take in turn. Never empty. */
  series: readonly string[];
  font: PlotFont;
}

/** A plot theme from a resolved weasel theme: text in `fg`, axes in `border-strong`, grid in `border`, series in
 *  the source theme’s swatch ramp. */
export function plotThemeFrom(
  resolved: Readonly<Record<string, string>> | ResolvedTheme, font: PlotFont = PLOT_FONT, theme: Theme = weaselTheme,
): PlotTheme {
  const at = (token: string) => getOwn(resolved as Readonly<Record<string, string>>, `--wzl-${token}`) ?? '#888888';
  const series = rampSteps(theme, 'swatch').map((step) => at(`swatch-${step}`));
  return {
    text: at('fg'),
    axis: at('border-strong'),
    grid: at('border'),
    series: series.length > 0 ? series : [at('fg')],
    font,
  };
}

/** 12px sans-serif. */
export const PLOT_FONT: PlotFont = { fontFamily: 'sans-serif', fontSize: 12 };

/** The weasel theme in its dark mode. */
export const PLOT_THEME: PlotTheme = plotThemeFrom(THEMES.weasel.selections['mode=dark,density=comfortable']);

/** The `i`th series' color, wrapping. */
export const seriesColor = (theme: PlotTheme, i: number): string =>
  theme.series[wrapPositive(i, theme.series.length)] ?? theme.text;
