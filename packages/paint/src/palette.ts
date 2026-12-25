import { getOwn } from '@weasel-js/registry';
import { parseColor } from './color';
import { linearToSrgb, oklabToSrgbU8, oklchToOklab } from './colorSpaces';
import { hslToSrgb } from './hsl';
import { clamp01 } from './scalar';
import { byteHex, parseHexBytes } from './hex';

/**
 * A color given directly. `coords` are in the order CSS Color 4 uses for
 * `space` — `srgb` as 0..1 r, g, b; `oklab` as L, a, b; `oklch` as L, C and a
 * hue in degrees; `hsl` as a hue in degrees and 0..100 saturation and lightness. `space` is open: a palette may carry colors in spaces the kit
 * cannot convert, and `colorLiteralToHex` answers `null` for those.
 */
export interface ColorLiteral {
  readonly space: string;
  readonly coords: readonly number[];
  /** 0..1. Omitted means opaque. */
  readonly alpha?: number;
}

/** A color named rather than given: a palette entry, or whatever the resolver's
 *  `external` callback answers to. `index` picks from a sequence entry; a
 *  single-color entry answers only to 0. */
export interface ColorRef {
  readonly ref: string;
  readonly index?: number;
}

/** What a {@link ColorFn} or {@link ColorSeqFn} is handed. */
export interface ColorFnContext {
  /** Resolve any source against the same palette and external lookup. */
  resolve(source: ColorSource): ColorLiteral | null;
}

/** A color computed at resolve time — typically derived from another entry. */
export type ColorFn = (ctx: ColorFnContext) => ColorSource | null | undefined;

/** Anything that resolves to a color: a literal, a named reference, or a function computing one. */
export type ColorSource = ColorLiteral | ColorRef | ColorFn;

/** A sequence of colors, read lazily, so it may be endless. A factory rather
 *  than an iterable because a generator object can be iterated only once:
 *  pass the `function*` itself. */
export type ColorSeqFn = (ctx: ColorFnContext) => Iterable<ColorSource>;

/** A named palette slot holding either one color (`color`) or a sequence (`colors`) that refs index into. */
export type PaletteEntry =
  | { readonly name: string; readonly color: ColorSource }
  | { readonly name: string; readonly colors: ColorSeqFn };

/** A set of named colors that {@link ColorRef}s resolve against. Each entry's name is its own: resolving
 *  against a palette with two entries of one name throws. */
export interface Palette {
  readonly entries: readonly PaletteEntry[];
}

/** Answers a ref the palette has no entry for. */
export type ExternalColors = (ref: ColorRef) => ColorSource | null | undefined;

/** The item at `n` of a sequence, read lazily so an endless one ends; `undefined` for a negative or fractional `n` or one past its end. */
export function sequenceItemAt<T>(items: Iterable<T>, n: number): T | undefined {
  if (!Number.isInteger(n) || n < 0) return undefined;
  let i = 0;
  for (const item of items) if (i++ === n) return item;
  return undefined;
}

const refKey = (name: string, index: number): string => `${index}:${name}`;

/** One named sequence as a resolver reads it: started once, pulled only as far as asked, and what it has yielded kept. */
interface SequenceReader {
  readonly colors: ColorSeqFn;
  readonly items: (ColorSource | null | undefined)[];
  iterator?: Iterator<ColorSource | null | undefined>;
  done: boolean;
  /** Whether the sequence is producing its next item now, so a read of that item or a later one is a cycle. */
  producing: boolean;
}

/** What {@link resolver}'s `item` finds: the item, or `undefined` past the sequence's end. */
type Found = { readonly item: ColorSource | null | undefined } | undefined;

/**
 * One resolution's state. What is in flight (refs being resolved, functions being followed, sequences producing an
 * item) is one stack for every entry point, so a ref, a function, or a sequence that comes back to itself answers null
 * wherever the walk began. What has been resolved is remembered for the resolver's life: each ref's literal, and each
 * sequence's items as it yields them, so an item reading earlier ones costs each of them once. A value is remembered
 * only when no guard answered null for something in flight before it was asked for, as that answer depends on where
 * the walk started.
 */
function resolver(palette: Palette, external?: ExternalColors) {
  const byName = new Map<string, PaletteEntry>();
  for (const e of palette.entries) {
    if (byName.has(e.name)) {
      throw new Error(`weasel palette: two entries are named "${e.name}"; give each entry a name of its own.`);
    }
    byName.set(e.name, e);
  }

  /** Each thing in flight, by how many were in flight when it went in. */
  const inFlight = new Map<unknown, number>();
  /** The shallowest depth a guard has answered null at during the work under way. */
  let shallowestCycle = Infinity;
  const literals = new Map<string, ColorLiteral | null>();
  const readers = new Map<string, SequenceReader>();
  const ctx: ColorFnContext = { resolve: (s) => visit(s) };

  const cycle = (token: unknown): null => {
    shallowestCycle = Math.min(shallowestCycle, inFlight.get(token)!);
    return null;
  };

  /** `work` with `token` in flight, and whether its answer depends only on what went in flight with it or after. */
  function within<T>(token: unknown, work: () => T): { value: T; own: boolean } {
    const depth = inFlight.size;
    const outer = shallowestCycle;
    inFlight.set(token, depth);
    shallowestCycle = Infinity;
    try {
      const value = work();
      return { value, own: shallowestCycle >= depth };
    } finally {
      inFlight.delete(token);
      shallowestCycle = Math.min(outer, shallowestCycle);
    }
  }

  /** Item `index` of sequence `name`, pulling it as far as that; a read of the item it is producing, or a later one,
   *  is a cycle. */
  function item(name: string, colors: ColorSeqFn, index: number): Found {
    if (!Number.isInteger(index) || index < 0) return undefined;
    let reader = readers.get(name);
    if (!reader) readers.set(name, (reader = { colors, items: [], done: false, producing: false }));
    const r = reader;
    while (r.items.length <= index) {
      if (r.done) return undefined;
      if (r.producing) return { item: cycle(r) };
      const { value: step, own } = within(r, () => {
        r.producing = true;
        try {
          r.iterator ??= r.colors(ctx)[Symbol.iterator]();
          return r.iterator.next();
        } finally {
          r.producing = false;
        }
      });
      if (step.done) r.done = true;
      else r.items.push(step.value);
      // Produced around something in flight outside it, the items depend on this walk: the next walk starts afresh.
      if (!own && readers.get(name) === r) readers.delete(name);
    }
    return { item: r.items[index] };
  }

  function visit(s: ColorSource | null | undefined): ColorLiteral | null {
    if (s == null) return null;
    if (typeof s === 'function') {
      if (inFlight.has(s)) return cycle(s);
      return within(s, () => visit(s(ctx))).value;
    }
    if ('space' in s) return s;
    const index = s.index ?? 0;
    const key = refKey(s.ref, index);
    const known = literals.get(key);
    if (known !== undefined) return known;
    if (inFlight.has(key)) return cycle(key);
    const { value, own } = within(key, () => {
      const entry = byName.get(s.ref);
      if (!entry) return visit(external?.(s));
      if ('color' in entry) return index === 0 ? visit(entry.color) : null;
      return visit(item(s.ref, entry.colors, index)?.item);
    });
    if (own) literals.set(key, value);
    return value;
  }

  return { byName, item, visit };
}

/**
 * Resolve `source` to a literal. A ref names a palette entry first, then goes
 * to `external`; whatever either answers is resolved in turn. A name nothing
 * answers, an index past a sequence's end, or a chain that comes back to a ref,
 * a function, or a sequence item it is already resolving gives `null`. A
 * sequence reading its own item at or past the one it is producing reads
 * `null` for it.
 */
export function resolvePaletteColor(
  palette: Palette,
  source: ColorSource,
  external?: ExternalColors,
): ColorLiteral | null {
  return resolver(palette, external).visit(source);
}

/**
 * Every color under `name`, resolved lazily in order — one for a single-color
 * entry, as many as the sequence yields for a `colors` entry, nothing for a
 * name the palette lacks. Each is what resolving `{ ref: name, index }` gives.
 * Stop early to read an endless sequence.
 */
export function* resolvePaletteColors(
  palette: Palette,
  name: string,
  external?: ExternalColors,
): Generator<ColorLiteral | null> {
  const { byName, item, visit } = resolver(palette, external);
  const entry = byName.get(name);
  if (!entry) return;
  if ('color' in entry) {
    yield visit({ ref: name });
    return;
  }
  for (let index = 0; item(name, entry.colors, index) !== undefined; index++) yield visit({ ref: name, index });
}

/** `#rrggbb`, or `#rrggbbaa` below full opacity. `null` for a space the kit
 *  cannot convert, or fewer than three coordinates. */
export function colorLiteralToHex(color: ColorLiteral): string | null {
  const [x, y, z] = color.coords;
  if (z === undefined) return null;
  let rgb: readonly number[];
  switch (color.space) {
    case 'srgb':
      rgb = [x * 255, y * 255, z * 255];
      break;
    case 'oklab':
      rgb = oklabToSrgbU8(x, y, z);
      break;
    case 'oklch':
      rgb = oklabToSrgbU8(...oklchToOklab(x, y, (z * Math.PI) / 180));
      break;
    case 'srgb-linear':
      rgb = [x, y, z].map((c) => linearToSrgb(c) * 255);
      break;
    case 'hsl':
      rgb = hslToSrgb(x, clamp01(y / 100), clamp01(z / 100)).map((c) => c * 255);
      break;
    default:
      return null;
  }
  const a = color.alpha ?? 1;
  return `#${rgb.map(byteHex).join('')}${a < 1 ? byteHex(a * 255) : ''}`;
}

/** Spaces CSS spells as a function of their own, with the coordinates it writes as percentages. */
const FUNCTIONAL_SPACES: Readonly<Record<string, readonly number[]>> = { hsl: [1, 2], hwb: [1, 2], lab: [], lch: [], oklab: [], oklch: [] };
/** Spaces CSS reaches only through `color()`. */
const PREDEFINED_SPACES = new Set(['srgb', 'srgb-linear', 'display-p3', 'a98-rgb', 'prophoto-rgb', 'rec2020', 'xyz', 'xyz-d50', 'xyz-d65']);

/**
 * Three coordinates in `space` written the way CSS writes that space, with
 * nothing converted: `hsl()`, `hwb()`, `lab()`, `lch()`, `oklab()` and `oklch()`
 * as their own functions, the predefined spaces through `color()`. `hsl` and
 * `hwb` take their second and third coordinates as 0..100. `'none'` is CSS's
 * missing component. `null` for a space CSS has no notation for, or a count
 * other than three.
 */
export function cssColorNotation(space: string, coords: readonly (number | 'none')[], alpha = 1): string | null {
  if (coords.length !== 3) return null;
  const slash = alpha < 1 ? ` / ${alpha}` : '';
  const percent = getOwn(FUNCTIONAL_SPACES, space);
  if (percent) return `${space}(${coords.map((c, i) => (c !== 'none' && percent.includes(i) ? `${c}%` : c)).join(' ')}${slash})`;
  if (PREDEFINED_SPACES.has(space)) return `color(${space} ${coords.join(' ')}${slash})`;
  return null;
}

/**
 * A literal as a CSS color: hex where `colorLiteralToHex` has one, else
 * {@link cssColorNotation}. `null` for fewer than three coordinates, or a
 * space CSS has no notation for.
 */
export function colorLiteralToCss(color: ColorLiteral): string | null {
  if (color.coords.length < 3) return null;
  return colorLiteralToHex(color) ?? cssColorNotation(color.space, color.coords.slice(0, 3), color.alpha);
}

/** Any color string `parseColor` reads, as an `srgb` literal. Throws, as it does, on one it cannot. */
export function cssColorLiteral(css: string): ColorLiteral {
  const [r, g, b, a] = parseColor(css);
  const coords = [r, g, b];
  return a < 1 ? { space: 'srgb', coords, alpha: a } : { space: 'srgb', coords };
}

/** `#rrggbb` or `#rrggbbaa` as an `srgb` literal; `null` for anything else. */
export function hexToColorLiteral(hex: string): ColorLiteral | null {
  const bytes = hex.length === 7 || hex.length === 9 ? parseHexBytes(hex) : null;
  if (!bytes) return null;
  const [r, g, b, a] = bytes.map((v) => v / 255);
  const coords = [r, g, b];
  return a < 1 ? { space: 'srgb', coords, alpha: a } : { space: 'srgb', coords };
}
