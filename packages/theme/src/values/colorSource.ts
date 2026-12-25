import {
  colorLiteralToCss,
  cssColorLiteral,
  resolvePaletteColor,
  sequenceItemAt,
  type ColorFnContext,
  type ColorLiteral,
  type ColorRef,
  type ColorSource,
  type Palette,
} from '@weasel-js/paint';
import {
  colorItemAt,
  defaultContext,
  findRampSteps,
  isRamp,
  rampProperty,
  themeTints,
  TINT_REF,
  type ColorList,
  type ColorSourceContext,
} from './colorListItems.ts';
import { getOwn } from '@weasel-js/registry';
import { expandVars } from './boxShadow.ts';
import { resolveCurrentColor } from './currentColor.ts';

export { TINT_REF };
export type { ColorSourceContext };

const NO_PALETTE: Palette = { entries: [] };

const tintsOf = (ctx: ColorSourceContext): ColorList => ctx.tints ?? themeTints(ctx.theme);

/** A CSS color as the theme's root would compute it: its `var()`s from the resolved tokens and `currentColor` as the theme's text. */
function parsed(css: string, ctx: ColorSourceContext): ColorLiteral | null {
  const tokens = ctx.resolved as Readonly<Record<string, string>>;
  try {
    const value = expandVars(css, tokens);
    return cssColorLiteral(/currentcolor/i.test(value) ? resolveCurrentColor(value, expandVars('var(--wzl-fg)', tokens)) : value);
  } catch {
    return null;
  }
}

/** The custom property a theme ref names: itself when spelled as one, a token by name, or a ramp step by index. */
function propertyOf(ref: ColorRef, ctx: ColorSourceContext): string | null {
  if (ref.ref.startsWith('--')) return ref.index === undefined ? ref.ref : null;
  if (ref.index === undefined) return `--wzl-${ref.ref}`;
  const step = findRampSteps(ctx.theme, ref.ref)?.[ref.index];
  return step === undefined ? null : `--wzl-${ref.ref}-${step}`;
}

function tokenLiteral(property: string, ctx: ColorSourceContext): ColorLiteral | null {
  const value = getOwn(ctx.resolved as Readonly<Record<string, string>>, property);
  return value === undefined ? null : parsed(value, ctx);
}

const isRef = (source: ColorSource): source is ColorRef => typeof source !== 'function' && 'ref' in source;

function tintSource(index: number, ctx: ColorSourceContext): ColorSource | null {
  const tints = tintsOf(ctx);
  if (isRamp(tints)) return tokenLiteral(rampProperty(tints, index, ctx.theme), ctx);
  const item = colorItemAt(tints, index);
  return typeof item === 'string' ? parsed(item, ctx) : item;
}

function themeSource(ref: ColorRef, ctx: ColorSourceContext): ColorSource | null {
  if (ref.ref === TINT_REF) return tintSource(ref.index ?? 0, ctx);
  const property = propertyOf(ref, ctx);
  return property === null ? null : tokenLiteral(property, ctx);
}

/**
 * Resolve `source` to a literal, for a surface drawn without the cascade. A ref
 * names an entry of the context's palette first, then the theme: `tint` with an
 * index into the tint list, a token by its name without the `--wzl-` prefix, a
 * ramp by its name with the index of a step, or a custom property spelled out.
 * `null` for a name nothing answers, a token that is not a color, and a custom
 * property the theme does not define.
 */
export function colorSourceLiteral(source: ColorSource, ctx: ColorSourceContext = defaultContext()): ColorLiteral | null {
  return resolvePaletteColor(ctx.palette ?? NO_PALETTE, source, (ref) => themeSource(ref, ctx));
}

function literalCss(source: ColorSource, ctx: ColorSourceContext): string | null {
  const literal = colorSourceLiteral(source, ctx);
  return literal && colorLiteralToCss(literal);
}

/**
 * The color at `index` of the tint list in `ctx`, wrapping, as a CSS color: what `{ ref: 'tint', index }` names, read
 * from the list itself, so a palette entry named `tint` does not stand in for it. `null` where it resolves to nothing.
 */
export function tintListCss(index: number, ctx: ColorSourceContext = defaultContext()): string | null {
  const tints = tintsOf(ctx);
  if (isRamp(tints)) return `var(${rampProperty(tints, index, ctx.theme)})`;
  const item = colorItemAt(tints, index);
  if (typeof item === 'string') return item;
  return isRef(item) && item.ref !== TINT_REF ? colorSourceCss(item, ctx) : literalCss(item, ctx);
}

function themeRefCss(ref: ColorRef, ctx: ColorSourceContext): string | null {
  if (ref.ref === TINT_REF) return tintListCss(ref.index ?? 0, ctx);
  const property = propertyOf(ref, ctx);
  if (property === null) return null;
  return ref.ref.startsWith('--') || tokenLiteral(property, ctx) ? `var(${property})` : null;
}

/**
 * The theme ref `source` comes down to when followed by name alone, through
 * palette entries and functions that only name another color. `null` when it
 * ends anywhere else, or when a function read a color to compute its own.
 */
function namedThemeRef(source: ColorSource, ctx: ColorSourceContext): ColorRef | null {
  const entries = ctx.palette?.entries ?? [];
  // What has been followed: each ref by its key, each function by itself, so a chain that comes back to either ends.
  const seen = new Set<unknown>();
  let read = false;
  const fnCtx: ColorFnContext = {
    resolve: (s) => {
      read = true;
      return colorSourceLiteral(s, ctx);
    },
  };
  let at: ColorSource | null | undefined = source;
  while (at != null && !read) {
    if (typeof at === 'function') {
      if (seen.has(at)) return null;
      seen.add(at);
      at = at(fnCtx);
      continue;
    }
    if (!isRef(at)) return null;
    const { ref, index = 0 } = at;
    const entry = entries.find((e) => e.name === ref);
    if (!entry) return at;
    const key = `${index}:${ref}`;
    if (seen.has(key)) return null;
    seen.add(key);
    if ('color' in entry) at = index === 0 ? entry.color : null;
    else at = sequenceItemAt(entry.colors(fnCtx), index);
  }
  return null;
}

/**
 * `source` as a CSS color, naming what `colorSourceLiteral` resolves. A source
 * that comes down to a ref the theme answers, directly or through palette
 * entries and functions that only name another color, is written as that
 * ref's custom property: it follows the cascade with no re-render, and a
 * property spelled out need not be the theme's. Everything else is written as
 * the literal it resolves to in `ctx`, which includes a function that reads a
 * color through `resolve` to compute its own.
 */
export function colorSourceCss(source: ColorSource, ctx: ColorSourceContext = defaultContext()): string | null {
  const named = namedThemeRef(source, ctx);
  return named ? themeRefCss(named, ctx) : literalCss(source, ctx);
}
