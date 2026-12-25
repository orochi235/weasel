import { atAlpha, mixAlpha, withAlpha } from '../model/dtcg/color.ts';

const NUMBER = String.raw`(\d+(?:\.\d+)?|\.\d+)(%?)`;
const RELATIVE = new RegExp(String.raw`^rgb\(\s*from\s+currentcolor\s+r\s+g\s+b\s*/\s*${NUMBER}\s*\)$`, 'i');
const MIX_OPEN = /^color-mix\(\s*in\s+[\w-]+\s*,/i;
const SHARE = new RegExp(`^${NUMBER}$`);

const fraction = (n: string, pct: string) => Math.min(1, Number(n) / (pct ? 100 : 1));

/** `currentColor` at an alpha: one that `replaces` the current color's own, or one multiplied into it. */
interface CurrentAlpha {
  readonly alpha: number;
  readonly replaces: boolean;
}

/** The color and share of `color-mix(in <space>, <color> p%, transparent)`, or null for any other text. */
function mixWithTransparent(css: string): { readonly color: string; readonly share: number } | null {
  const open = MIX_OPEN.exec(css);
  const comma = css.lastIndexOf(',');
  if (!open || comma < open[0].length || !/^transparent\s*\)$/i.test(css.slice(comma + 1).trim())) return null;
  const mixed = css.slice(open[0].length, comma).trim();
  let word = mixed.length;
  while (word > 0 && !/\s/.test(mixed[word - 1]!)) word--;
  const share = SHARE.exec(mixed.slice(word));
  return share && share[2] === '%' ? { color: mixed.slice(0, word).trim(), share: fraction(share[1]!, share[2]) } : null;
}

/** Reads bare `currentColor`, `rgb(from currentColor r g b / a)`, and a mix of either with transparent, nested to any depth; null for any other value. */
export function readCurrentColor(value: string): CurrentAlpha | null {
  let css = value.trim();
  let alpha = 1;
  for (let mix = mixWithTransparent(css); mix; mix = mixWithTransparent(css)) {
    alpha *= mix.share;
    css = mix.color;
  }
  if (/^currentcolor$/i.test(css)) return { alpha, replaces: false };
  const rel = RELATIVE.exec(css);
  return rel ? { alpha: alpha * fraction(rel[1]!, rel[2]!), replaces: true } : null;
}

/** The value {@link readCurrentColor} reads as `c`. */
export function writeCurrentColor({ alpha, replaces }: CurrentAlpha): string {
  if (replaces) return atAlpha('currentColor', alpha);
  return alpha === 1 ? 'currentColor' : mixAlpha('currentColor', alpha);
}

/**
 * A resolved token value with `currentColor` taken to be `current`, for a surface drawn without the
 * cascade — a canvas reading a resolved theme — where `currentColor` has nothing to resolve against.
 * Pass the color of the text the value is drawn beside, usually `--wzl-fg`. A value that never
 * mentions `currentColor` comes back unchanged.
 *
 * Flattens the forms the kit's themes write: bare `currentColor`, `rgb(from currentColor r g b / a)`,
 * and `color-mix(in <space>, <either> p%, transparent)`, nested or not. Throws on any other use of it.
 */
export function resolveCurrentColor(value: string, current: string): string {
  const v = value.trim();
  if (!/currentcolor/i.test(v)) return value;
  if (/^currentcolor$/i.test(v)) return current;
  const read = readCurrentColor(v);
  if (!read) throw new Error(`resolveCurrentColor: cannot flatten "${value}"`);
  return read.replaces ? atAlpha(current, read.alpha) : withAlpha(current, read.alpha);
}
