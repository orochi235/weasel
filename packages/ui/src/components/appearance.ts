import type { ColorSource } from '@weasel-js/paint';
import { EMPHASIS_FG, type Emphasis, GRADE_TOKENS, type Grade, type Stance, TINT_REF } from '@weasel-js/theme';
import { useColorCss, useTintCss } from '@weasel-js/theme/react';
import type { CSSProperties } from 'react';
import { readsAccent } from './accentFamily';

export type { Emphasis, Grade, Stance } from '@weasel-js/theme';
export { EMPHASIS_ICONS, GRADE_ICONS } from './appearanceIcons';

/**
 * How a component looks, as hints: each component decides what it draws from
 * each one. Color resolves as tint, then grade, then stance; emphasis sets how
 * loudly that color shows.
 */
export interface AppearanceProps {
  /** The angle it comes from: for advanced users, debug output, the confirming action. */
  stance?: Stance;
  /** How serious, or how good. */
  grade?: Grade;
  /** How loudly it reads. Passes to everything inside it as `--wzl-emphasis-fg`. */
  emphasis?: Emphasis;
  /**
   * An exact color: an index into the theme's tint list, wrapping, or a color
   * source. Belongs to this element alone.
   */
  tint?: number | ColorSource;
}

/** The attributes and inline custom properties a component spreads onto its root to carry its appearance. */
export interface AppearanceAttrs {
  'data-stance'?: Stance;
  'data-grade'?: Grade;
  'data-emphasis'?: Emphasis;
  'data-tint'?: string;
  /** Set when the tint reads the accent, so the surface keeps the accent it inherited rather than rescoping it from the tint. */
  'data-tint-accent'?: '';
  style?: CSSProperties;
}

/** A tint as a color source: a number is an index into the theme's tint list. */
export function tintSource(tint: number | ColorSource | undefined): ColorSource | undefined {
  return typeof tint === 'number' ? { ref: TINT_REF, index: tint } : tint;
}

/** Turns a tint into a CSS color under the theme in force: a number is read from the theme's tint list itself, which
 *  a palette entry named `tint` does not stand in for, and a color source resolves as `useColorCss` resolves it. */
export function useTintColorCss(): (tint: number | ColorSource | undefined) => string | undefined {
  const css = useColorCss();
  const tintCss = useTintCss();
  return (tint) => (typeof tint === 'number' ? tintCss(tint) : css(tint));
}

/** Turns appearance props into the `data-*` attributes and inline custom properties the stance rules read. */
export function useAppearance({ stance, grade, emphasis, tint }: AppearanceProps): AppearanceAttrs {
  const tintCss = useTintColorCss();
  if (stance === undefined && grade === undefined && emphasis === undefined && tint === undefined) return {};
  const color = tintCss(tint);
  const style: Record<string, string> = {};
  if (color !== undefined) style['--wzl-tint'] = color;
  if (grade !== undefined) style['--wzl-grade'] = `var(${GRADE_TOKENS[grade]})`;
  if (emphasis !== undefined) {
    style['--_emphasis'] = emphasis;
    style['--wzl-emphasis-fg'] = EMPHASIS_FG[emphasis];
  }
  return {
    'data-stance': stance,
    'data-grade': grade,
    'data-emphasis': emphasis,
    'data-tint': color === undefined ? undefined : typeof tint === 'number' ? String(tint) : color,
    'data-tint-accent': color !== undefined && readsAccent(color) ? '' : undefined,
    style: Object.keys(style).length === 0 ? undefined : (style as CSSProperties),
  };
}
