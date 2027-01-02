import { tryParseColor } from '@weasel-js/paint';
import { CSS_LENGTH_UNITS } from '@weasel-js/quantity';
import { getOwn } from '@weasel-js/registry';
import { DIAGRAM_THEMES } from './themes';
import type { DiagramTheme } from './types';

/** `value`, a CSS length, in px: a bare number, an absolute unit, or a `rem` of `rootFontSize`. `null` for any other. */
function lengthPx(value: string, rootFontSize: number | undefined): number | null {
  const [, digits, unit] = /^([+-]?\d*\.?\d+(?:e[+-]?\d+)?)([a-z]*)$/i.exec(value.trim().toLowerCase()) ?? [];
  if (digits === undefined || unit === undefined) return null;
  const px = unit === 'rem' ? rootFontSize : getOwn(CSS_LENGTH_UNITS as Readonly<Record<string, number>>, unit || 'px');
  return px === undefined ? null : Number(digits) * px;
}

/**
 * A theme matching its host's chrome, built from resolved `--wzl-*` values:
 * `read` answers a custom property's value, as `getComputedStyle(el)
 * .getPropertyValue` does. A token that reads empty, or as a color the kit cannot parse (a
 * custom property's value is not computed, so relative color syntax arrives as written), takes
 * `paper`'s color. The font size is a plain number, an absolute length such as `10.5pt`, or, given
 * the root element's font size in px as `rootFontSize`, a `rem`; any other (`em`, `%`, `calc()`, or a `rem`
 * without it) takes `paper`'s.
 */
export function diagramThemeFromTokens(
  read: (token: string) => string,
  opts: { id?: string; name?: string; rootFontSize?: number } = {},
): DiagramTheme {
  const paper = DIAGRAM_THEMES.paper!;
  const raw = (name: string): string => read(`--wzl-${name}`).trim();
  const t = (name: string, fallback: string): string => { const v = raw(name); return v !== '' && tryParseColor(v) !== null ? v : fallback; };
  const fg = t('fg', paper.roles.default!.text);
  const muted = t('fg-muted', paper.roles.muted!.text);
  const raised = t('surface-raised', paper.roles.default!.fill);
  const sunken = t('surface-sunken', paper.roles.muted!.fill);
  const border = t('border-strong', t('border', paper.roles.default!.stroke));
  const accent = t('accent', paper.roles.accent!.stroke);
  const success = t('success', paper.roles.positive!.stroke);
  const warning = t('warning', paper.roles.warning!.stroke);
  const danger = t('danger', paper.roles.negative!.stroke);
  const size = lengthPx(raw('font-size'), opts.rootFontSize);
  const shape = (stroke: string) => ({ fill: raised, stroke, text: fg });
  return {
    id: opts.id ?? 'tokens',
    name: opts.name ?? 'Match chrome',
    roles: {
      default: shape(border),
      accent: { fill: t('accent-soft', raised), stroke: accent, text: fg },
      muted: { fill: sunken, stroke: border, text: muted },
      positive: shape(success),
      warning: shape(warning),
      negative: shape(danger),
    },
    defaultRole: 'default',
    edge: { ...paper.edge, stroke: muted },
    label: { fill: fg },
    container: { ...paper.container, fill: sunken, stroke: border, text: muted },
    lane: {
      header: { fill: sunken, stroke: border, text: fg, strokeWidth: 1 },
      bodies: [
        { fill: t('surface', paper.page), stroke: border, text: fg, strokeWidth: 1 },
        { fill: raised, stroke: border, text: fg, strokeWidth: 1 },
      ],
    },
    page: t('surface', paper.page),
    font: { family: raw('font-ui') || paper.font.family, size: size !== null && Number.isFinite(size) && size > 0 ? size : paper.font.size },
    series: [accent, success, warning, danger, t('accent-strong', accent), muted],
  };
}
