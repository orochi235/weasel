import { isNamedColor, isPercent, parseAlpha, parseChannel, parseHue, tryParseColor } from './color';
import { normalizeCssColorText } from './cssColorText';
import { parseHexBytes } from './hex';

const COLOR_FUNCTION = /^(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark|device-cmyk|contrast-color)\(/i;
const KEYWORDS = new Set([
  'transparent', 'currentcolor',
  'accentcolor', 'accentcolortext', 'activetext', 'buttonborder', 'buttonface', 'buttontext', 'canvas', 'canvastext',
  'field', 'fieldtext', 'graytext', 'highlight', 'highlighttext', 'linktext', 'mark', 'marktext', 'selecteditem',
  'selecteditemtext', 'visitedtext',
  'activeborder', 'activecaption', 'appworkspace', 'background', 'buttonhighlight', 'buttonshadow', 'captiontext',
  'inactiveborder', 'inactivecaption', 'inactivecaptiontext', 'infobackground', 'infotext', 'menu', 'menutext', 'scrollbar',
  'threeddarkshadow', 'threedface', 'threedhighlight', 'threedlightshadow', 'threedshadow', 'window', 'windowframe', 'windowtext',
]);

const CSS_WIDE = new Set(['inherit', 'initial', 'unset', 'revert', 'revert-layer']);

function browserSupports(): ((value: string) => boolean) | null {
  // Read off globalThis: naming `CSS` would make paint need lib.dom.
  const css = (globalThis as { CSS?: { supports?: (property: string, value: string) => boolean } }).CSS;
  const supports = css?.supports;
  return typeof supports === 'function' ? (value) => supports.call(css, 'color', value) : null;
}

/** A function CSS substitutes before it reads the value, in any case: `var()`, `env()`, `attr()` and their kin, and a
 *  dashed custom function. `CSS.supports` accepts a value holding one for any property. */
const SUBSTITUTION = /(?<![\w-])(?:var|env|attr|if|inherit|--[\w-]+)\(/i;

/** Whether `value` is a CSS color — the browser's answer where it has `CSS.supports`, a small parser's otherwise. */
export function parsesAsColor(value: string, supports: ((value: string) => boolean) | null = browserSupports()): boolean {
  const v = normalizeCssColorText(value).trim();
  // `CSS.supports` accepts any CSS-wide keyword for any property.
  if (!v || SUBSTITUTION.test(v) || CSS_WIDE.has(v.toLowerCase())) return false;
  // jsdom's CSS.supports recurses per nesting level and overflows the stack on long runs of brackets.
  if (!couldBeColor(v)) return false;
  if (supports) return supports(value.trim());
  return isColor(v);
}

/** The parser's own answer, for a browser's absence. */
function isColor(v: string): boolean {
  return parseHexBytes(v) !== null || isColorFunction(v) || KEYWORDS.has(v.toLowerCase()) || isNamedColor(v);
}

/** The functions `parseColor` reads in full, unless they nest one (`calc()`) or take relative syntax (`from`). */
const PARSED_FUNCTION = /^(?:(?:rgba?|hsla?|oklab|oklch)\((?!\s*from\s)|color\(\s*srgb(?:-linear)?\s)[^(]*\)$/i;

/** The most parentheses any color value nests: relative color syntax around `color-mix` reaches four. */
const MAX_COLOR_DEPTH = 16;

/** Whether `v` is shaped like any color can be: no brackets, braces or semicolons, and parentheses nested no
 *  deeper than {@link MAX_COLOR_DEPTH}. */
function couldBeColor(v: string): boolean {
  if (/[[\]{};]/.test(v)) return false;
  let depth = 0;
  for (const c of v) {
    if (c === '(' && ++depth > MAX_COLOR_DEPTH) return false;
    if (c === ')') depth--;
  }
  return true;
}

/** The end of the parenthesis opening at `open`, or -1 where it never closes. */
function closeOf(v: string, open: number): number {
  let depth = 0;
  for (let i = open; i < v.length; i++) {
    if (v[i] === '(') depth++;
    else if (v[i] === ')' && --depth === 0) return i;
  }
  return -1;
}

/** A color function whose own parenthesis closes at the end of `v`, so nothing follows it. One `parseColor` reads
 *  in full is a color only where it parses. Other functions must have valid channel structure. */
function isColorFunction(v: string): boolean {
  if (PARSED_FUNCTION.test(v)) return tryParseColor(v) !== null;
  const open = COLOR_FUNCTION.exec(v);
  if (!open || closeOf(v, open[0].length - 1) !== v.length - 1) return false;
  const name = open[1]!.toLowerCase();
  const body = v.slice(open[0].length, -1).trim().toLowerCase();
  if (name === 'color-mix') return isColorMix(body);
  if (name === 'contrast-color') return isColor(body);
  if (name === 'light-dark') {
    const colors = splitTopLevel(body, /,/);
    return colors.length === 2 && colors.every(isColor);
  }
  if (name === 'device-cmyk') return isCmyk(body);
  return hasChannels(name, body);
}

const RGB_SPACE = /^(?:srgb(?:-linear)?|display-p3(?:-linear)?|a98-rgb|prophoto-rgb|rec2020)$/;
const XYZ_SPACE = /^xyz(?:-d50|-d65)?$/;

const isNumeric = (tok: string): boolean => parseChannel(tok, 1) !== null;
const isHue = (tok: string): boolean => parseHue(tok) !== null;
const words = (text: string): string[] => splitTopLevel(text, /\s/).filter(Boolean);

function isMath(token: string): boolean {
  const open = /^(?:calc|min|max|clamp|round|mod|rem|sin|cos|tan|asin|acos|atan|atan2|pow|sqrt|hypot|log|exp|abs|sign)\(/.exec(token);
  return open !== null && token.length > open[0].length + 1 && closeOf(token, open[0].length - 1) === token.length - 1;
}

function isCmyk(body: string): boolean {
  const components = splitTopLevel(body, /,/);
  if (components.length > 1) {
    return components.length === 4 && components.every((v) => isMath(v) || (v !== 'none' && !isPercent(v) && isNumeric(v)));
  }
  const [channels, alpha, extra] = splitTopLevel(body, /\//);
  const values = words(channels!);
  return extra === undefined && values.length === 4 && values.every((v) => isNumeric(v) || isMath(v))
    && (alpha === undefined || (alpha !== '' && (parseAlpha(alpha) !== null || isMath(alpha))));
}

function channelNames(name: string): string {
  switch (name) {
    case 'rgb': case 'rgba': return 'rgb';
    case 'hsl': case 'hsla': return 'hsl';
    case 'hwb': return 'hwb';
    case 'lab': case 'oklab': return 'lab';
    case 'lch': case 'oklch': return 'lch';
    default: return '';
  }
}

function hasChannels(name: string, body: string): boolean {
  const slash = splitTopLevel(body, /\//);
  if (slash.length > 2) return false;
  const commas = splitTopLevel(slash[0]!, /,/);
  const legacy = commas.length > 1;
  const tokens = legacy ? commas : words(slash[0]!);
  const relative = tokens[0] === 'from';
  if (relative) {
    tokens.shift();
    const origin = tokens.shift();
    if (origin === undefined || !isColor(origin)) return false;
  }
  let names = channelNames(name);
  if (name === 'color') {
    const space = tokens.shift() ?? '';
    names = RGB_SPACE.test(space) ? 'rgb' : XYZ_SPACE.test(space) ? 'xyz' : '';
    if (!names) return false;
  }
  if (legacy && (relative || slash.length > 1 || (names !== 'rgb' && names !== 'hsl'))) return false;
  const alpha = legacy && tokens.length === 4 ? tokens.pop() : slash[1];
  const valid = (token: string, parse: (token: string) => boolean): boolean =>
    isMath(token) || (relative && (token === 'alpha' || (token.length === 1 && names.includes(token))))
    || ((!legacy || token !== 'none') && parse(token));
  return tokens.length === 3
    && tokens.every((token, i) => valid(token, names[i] === 'h' ? isHue : isNumeric))
    && (alpha === undefined || valid(alpha, (token) => token !== '' && parseAlpha(token) !== null));
}

const MIX_METHOD = /^in\s+(?:srgb(?:-linear)?|display-p3(?:-linear)?|a98-rgb|prophoto-rgb|rec2020|lab|oklab|xyz(?:-d50|-d65)?|(?:hsl|hwb|lch|oklch)(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?)$/;

/** Whether `body` is an interpolation method and two colors, each with at most a percentage beside it. */
function isColorMix(body: string): boolean {
  const parts = splitTopLevel(body, /,/);
  if (parts.length !== 3 || !MIX_METHOD.test(parts[0]!)) return false;
  const p = mixShare(parts[1]!), q = mixShare(parts[2]!);
  // Two shares of nothing have no mix, and CSS refuses them.
  return p !== null && q !== null && p + q !== 0;
}

/** A `color-mix()` component's percentage, NaN where it names none or computes it, or null where the component is not
 *  one color with at most a percentage of 0 to 100 on either side of it. */
function mixShare(component: string): number | null {
  const tokens = words(component);
  if (tokens.length === 1) return isColor(tokens[0]!) ? Number.NaN : null;
  if (tokens.length !== 2) return null;
  const [share, color] = isPercent(tokens[0]!) || tokens[0]!.startsWith('calc(') ? tokens : [tokens[1]!, tokens[0]!];
  if (!isColor(color!)) return null;
  if (share!.startsWith('calc(')) return Number.NaN;
  const percent = isPercent(share!) ? Number(share!.slice(0, -1)) : Number.NaN;
  return isNumeric(share!) && percent >= 0 && percent <= 100 ? percent : null;
}

/** `text` cut at each character `at` matches outside every parenthesis, each piece trimmed. */
function splitTopLevel(text: string, at: RegExp): string[] {
  const out: string[] = [];
  let depth = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (depth === 0 && at.test(c)) {
      out.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(text.slice(start).trim());
  return out;
}
