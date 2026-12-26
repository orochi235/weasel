/**
 * Media Queries 4 evaluation against a fixed environment.
 *
 * A parse represents one static render, so `@media` and `<style media>` are
 * answered once, against an {@link SvgMediaEnvironment}, rather than tracked
 * as live conditions.
 */

import { ConditionSyntaxError, evaluateCondition, triAnd, triNot, type Tri } from './condition';
import { splitTopLevel, stripComments } from './cssScan';
import { cssTokens, isDelim, type CssToken } from './cssTokens';
import { DEFAULT_FONT_SIZE, fontSizeOf } from '../properties/fontSize';
import { outerViewportOf } from '../properties/lengths';
import { presentationAttribute } from '../properties/properties';
import { rootStyleOf } from '../cascade/rootStyle';
import { evaluateFeature, type FeatureContext } from './featureTest';
import { FEATURES } from './mediaFeatures';
import { getOwn } from '@weasel-js/registry';

/** The media a parse is taken to be rendered on. */
export interface SvgMediaEnvironment {
  /** Media type, in any case; `all` always matches as well. */
  readonly type: string;
  /** Viewport width in CSS px. */
  readonly width: number;
  /** Viewport height in CSS px. */
  readonly height: number;
  /** Device pixels per CSS px. */
  readonly resolution: number;
  readonly prefersColorScheme: 'light' | 'dark';
  readonly prefersReducedMotion: 'no-preference' | 'reduce';
  /** Answers both `hover` and `any-hover`. */
  readonly hover: 'none' | 'hover';
  /** Answers both `pointer` and `any-pointer`. */
  readonly pointer: 'none' | 'coarse' | 'fine';
  /** How often the output can change once rendered. */
  readonly update: 'none' | 'slow' | 'fast';
  /** Bits per color component; 0 on a monochrome device. */
  readonly color: number;
  /** Bits per pixel of a monochrome device; 0 otherwise. */
  readonly monochrome: number;
  /** `none` when omitted, as are the two after it. */
  readonly forcedColors?: 'none' | 'active';
  readonly invertedColors?: 'none' | 'inverted';
  readonly prefersReducedTransparency?: 'no-preference' | 'reduce';
  /** `no-preference` when omitted. */
  readonly prefersContrast?: 'no-preference' | 'more' | 'less' | 'custom';
  /** The widest gamut the device covers; `srgb` when omitted. */
  readonly colorGamut?: 'srgb' | 'p3' | 'rec2020';
  /** Answers both `dynamic-range` and `video-dynamic-range`; `standard` when omitted. */
  readonly dynamicRange?: 'standard' | 'high';
}

/** A static, light-scheme screen render with no pointer. Width and height are the replaced-element default. */
export const DEFAULT_MEDIA_ENVIRONMENT: SvgMediaEnvironment = {
  type: 'screen',
  width: 300,
  height: 150,
  resolution: 1,
  prefersColorScheme: 'light',
  prefersReducedMotion: 'no-preference',
  hover: 'none',
  pointer: 'none',
  update: 'none',
  color: 8,
  monochrome: 0,
  forcedColors: 'none',
  invertedColors: 'none',
  prefersReducedTransparency: 'no-preference',
  prefersContrast: 'no-preference',
  colorGamut: 'srgb',
  dynamicRange: 'standard',
};

/**
 * The environment a parse of this `<svg>` evaluates media against: the
 * defaults, with the viewport its percentages read (`outerViewportOf`), which
 * is 300 × 150 on a side nothing sizes. `overrides` win over all of it.
 * `fontSize` is the root's computed font size, for an `em` side; without it, its own `style` or attribute's.
 */
export function mediaEnvironmentFor(
  root: Element,
  overrides: Partial<SvgMediaEnvironment> = {},
  fontSize = fontSizeOf({ 'font-size': rootFontSize(root) ?? undefined }),
): SvgMediaEnvironment {
  const { width, height } = outerViewportOf(root, fontSize);
  return {
    ...DEFAULT_MEDIA_ENVIRONMENT,
    width,
    height,
    ...Object.fromEntries(Object.entries(overrides).filter(([, v]) => v !== undefined)),
  };
}

/** The root's own `font-size`, from its `style` attribute over its presentation attribute. */
const rootFontSize = (root: Element): string | null => rootStyleOf(root, 'font-size') ?? presentationAttribute(root, 'font-size');

/** What a feature test in a media query reads: `em` there is of the initial font size, whatever the root sets. */
const featureContextOf = (env: SvgMediaEnvironment): FeatureContext<SvgMediaEnvironment> => ({
  feature: (name) => getOwn(FEATURES, name), env, fontPx: DEFAULT_FONT_SIZE,
});

const RESERVED_TYPES = new Set(['not', 'and', 'or', 'only', 'layer']);

const wordOf = (t: CssToken | undefined): string | null => (t?.kind === 'ident' ? t.value.toLowerCase() : null);

function evaluateQuery(query: string, env: SvgMediaEnvironment): Tri {
  const ctx = featureContextOf(env);
  const leaves = {
    paren: (inner: string): Tri => evaluateFeature(inner, ctx),
    fn: (): Tri => null,
  };
  const words = [...cssTokens(query)].filter((t) => t.kind !== 'space');
  const lead = wordOf(words[0]);
  if (lead === null || (lead === 'not' && isDelim(words[1], '('))) return evaluateCondition(query, leaves);
  const [typeToken, and] = lead === 'not' || lead === 'only' ? words.slice(1) : words;
  const type = wordOf(typeToken);
  if (type === null || RESERVED_TYPES.has(type) || (and && wordOf(and) !== 'and')) {
    throw new ConditionSyntaxError(`invalid media query "${query}"`);
  }
  const holds = and ? evaluateCondition(query.slice(and.end), leaves, false) : true;
  const typed = triAnd(type === 'all' || type === env.type.toLowerCase(), holds);
  return lead === 'not' ? triNot(typed) : typed;
}

/**
 * Whether a media query list matches `env`. An empty list matches; a
 * malformed query in the list is `not all`, leaving its neighbors intact; an
 * unknown feature or value is unknown, which never matches, even under `not`.
 */
export function evaluateMediaQuery(list: string, env: SvgMediaEnvironment): boolean {
  // A comment is whitespace wherever it sits in the list, as in any CSS.
  const src = stripComments(list).trim().toLowerCase();
  if (src === '') return true;
  return splitTopLevel(src, ',').some((raw) => {
    const query = raw.trim();
    if (query === '') return false;
    try {
      return evaluateQuery(query, env) === true;
    } catch (e) {
      if (e instanceof ConditionSyntaxError) return false;
      throw e;
    }
  });
}
