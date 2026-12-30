import { setOwn } from '@weasel-js/registry';
import type { CSSProperties } from 'react';

/** Splits a CSS value on top-level whitespace, keeping `calc(1px + 2px)` whole. */
function tokens(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of value.trim()) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (/\s/.test(ch) && depth === 0) {
      if (cur) out.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

/**
 * How a CSS-wide keyword pads: `zero` for `initial` and `unset`, which reset padding, a property that does not
 * inherit, to 0; `native` for `inherit`, `revert` and `revert-layer`, which the per-side custom properties cannot
 * express; `null` for any other value.
 */
function cssWide(value: Length | undefined): 'zero' | 'native' | null {
  if (typeof value !== 'string') return null;
  const word = value.trim().toLowerCase();
  if (word === 'initial' || word === 'unset') return 'zero';
  if (word === 'inherit' || word === 'revert' || word === 'revert-layer') return 'native';
  return null;
}

/**
 * A badge's `padding` prop as the per-side custom properties its stylesheet pads from. The
 * sides have to be apart: a removable badge's label reaches into each one by its own amount.
 * A value that is not a one-to-four part shorthand, is one `var()` that may hold several parts, or is a CSS-wide
 * keyword the properties cannot express (`inherit`, `revert`), is set as plain `padding`; `initial` and `unset`
 * pad 0.
 */
export function paddingStyle(padding: number | string | undefined): CSSProperties {
  if (padding === undefined) return {};
  const wide = cssWide(padding);
  if (wide === 'native') return { padding };
  const parts = parse(wide === 'zero' ? 0 : padding);
  if (parts.length < 1 || parts.length > 4 || loneVar(parts)) return { padding };
  const [top, right = top, bottom = top, left = right] = parts;
  return {
    ['--badge-pad-top' as never]: top,
    ['--badge-pad-right' as never]: right,
    ['--badge-pad-bottom' as never]: bottom,
    ['--badge-pad-left' as never]: left,
  };
}

type Length = number | string;

const isLayerReset = (value: Length) => typeof value === 'string' && value.trim().toLowerCase() === 'revert-layer';

/** A side's value as the stylesheet's `calc()` can add to: a bare `0`, valid padding but no length, as `0px`. */
const withUnit = (part: string) => (/^[+-]?0*\.?0+$/.test(part) ? '0px' : part);

const parse = (value: Length): string[] => (typeof value === 'number' ? [`${value}px`] : tokens(value).map(withUnit));

/** The custom property and fallback of a padding that is one `var()`, or `null` for any other padding. */
export function varReference(value: Length | undefined): { name: string; fallback: string } | null {
  if (typeof value !== 'string') return null;
  const m = /^\s*var\(\s*(--[^\s,)]+)\s*(?:,([\s\S]*))?\)\s*$/i.exec(value);
  return m && tokens(value).length === 1 ? { name: m[1], fallback: (m[2] ?? '').trim() } : null;
}

/** Whether `parts` is one `var()`, whose value may be any number of parts. */
const loneVar = (parts: string[]) => parts.length === 1 && /^var\(/i.test(parts[0]);

const SIDES = { paddingTop: 'top', paddingRight: 'right', paddingBottom: 'bottom', paddingLeft: 'left' } as const;

/** A physical side of a box. */
export type PhysicalSide = 'top' | 'right' | 'bottom' | 'left';

/**
 * The physical sides each logical axis starts and ends on, in `writingMode` and `direction`. A vertical mode's inline
 * axis runs top to bottom, but `sideways-lr`'s runs bottom to top; `rtl` reverses the inline axis either way.
 */
export function axesIn(writingMode: string, direction = 'ltr'): { block: [PhysicalSide, PhysicalSide]; inline: [PhysicalSide, PhysicalSide] } {
  let block: [PhysicalSide, PhysicalSide] = ['top', 'bottom'];
  let inline: [PhysicalSide, PhysicalSide] = ['left', 'right'];
  if (writingMode.endsWith('-rl')) block = ['right', 'left'];
  else if (writingMode.endsWith('-lr')) block = ['left', 'right'];
  if (block[0] !== 'top') inline = writingMode === 'sideways-lr' ? ['bottom', 'top'] : ['top', 'bottom'];
  return { block, inline: direction === 'rtl' ? [inline[1], inline[0]] : inline };
}

/** The logical padding properties, as CSS names them, that pad `side` in `writingMode` and `direction`. */
export function logicalPaddingOf(side: PhysicalSide, writingMode: string, direction = 'ltr'): string[] {
  const { block, inline } = axesIn(writingMode, direction);
  const out: string[] = [];
  if (block[0] === side) out.push('padding-block', 'padding-block-start');
  if (block[1] === side) out.push('padding-block', 'padding-block-end');
  if (inline[0] === side) out.push('padding-inline', 'padding-inline-start');
  if (inline[1] === side) out.push('padding-inline', 'padding-inline-end');
  return out;
}

/**
 * `style` with its padding, and the badge's `padding` prop under it, moved onto the properties
 * {@link paddingStyle} sets, so padding reaches the label of a removable badge by whichever of the two
 * it was given. A side that a shorthand left as plain padding covers is set as plain padding
 * too, since that shorthand outranks the stylesheet's. `writingMode` and `direction` are the badge's
 * computed ones, which decide the physical sides the logical paddings (`paddingBlock`, `paddingInline` and their
 * `Start` and `End` longhands) pad. The only logical padding left native is a value that cannot be split onto sides,
 * such as an unresolved lone `var()`, or a CSS-wide keyword the sides cannot express.
 */
export function liftPadding(
  style: CSSProperties | undefined, padding?: Length, writingMode = 'horizontal-tb', direction = 'ltr',
  override?: CSSProperties, resolveLayer = false,
): CSSProperties {
  const out: Record<string, Length> = {};
  const plain = new Set<PhysicalSide>();
  const paddingKeys = new Set<string>();
  const sides = Object.values(SIDES);
  const applyFull = (value: Length | undefined) => {
    if (value === undefined) return;
    for (const key of paddingKeys) Reflect.deleteProperty(out, key);
    paddingKeys.clear();
    plain.clear();
    const full = resolveLayer && isLayerReset(value) ? {} : paddingStyle(value);
    for (const [key, part] of Object.entries(full)) {
      setOwn(out, key, part as Length);
      paddingKeys.add(key);
    }
    if (full.padding !== undefined) for (const side of sides) plain.add(side);
  };
  const write = (key: string, value: Length) => {
    Reflect.deleteProperty(out, key);
    setOwn(out, key, value);
    paddingKeys.add(key);
  };
  const reset = (side: PhysicalSide) => {
    const prop = `--badge-pad-${side}`;
    Reflect.deleteProperty(out, prop);
    if (plain.has(side)) write(`padding${side[0].toUpperCase()}${side.slice(1)}`, 'revert-layer');
  };
  const set = (side: PhysicalSide, value: string) => {
    if (plain.has(side)) write(`padding${side[0].toUpperCase()}${side.slice(1)}`, value);
    else write(`--badge-pad-${side}`, value);
  };
  const { block, inline } = axesIn(writingMode, direction);
  const axis = (prop: 'paddingBlock' | 'paddingInline', value: Length | undefined, [from, to]: [PhysicalSide, PhysicalSide]) => {
    if (value === undefined) return;
    if (resolveLayer && isLayerReset(value)) {
      reset(from);
      reset(to);
      return;
    }
    const wide = cssWide(value);
    const parts = parse(wide === 'zero' ? 0 : value);
    const [start, end = start] = parts;
    if (wide === 'native' || start === undefined || parts.length > 2 || loneVar(parts)) {
      write(prop, value);
      plain.add(from).add(to);
    } else { set(from, start); set(to, end); }
  };
  // One side each, a longhand over its shorthand, the physical ones last. A longhand is one value, so a `var()` in it
  // goes through the side's custom property as it is.
  type Longhand = keyof typeof SIDES | 'paddingBlockStart' | 'paddingBlockEnd' | 'paddingInlineStart' | 'paddingInlineEnd';
  const longhand = (prop: Longhand, value: Length | undefined, side: PhysicalSide) => {
    if (value === undefined) return;
    if (resolveLayer && isLayerReset(value)) {
      reset(side);
      return;
    }
    const wide = cssWide(value);
    if (wide === 'native') {
      write(prop, value);
      plain.add(side);
    } else set(side, wide === 'zero' ? '0px' : parse(value).join(' '));
  };
  const apply = (source: CSSProperties | undefined) => {
    if (!source) return;
    const {
      padding: own, paddingBlock, paddingInline, paddingTop, paddingRight, paddingBottom, paddingLeft,
      paddingBlockStart, paddingBlockEnd, paddingInlineStart, paddingInlineEnd, ...rest
    } = source;
    Object.assign(out, rest);
    applyFull(own);
    axis('paddingBlock', paddingBlock as Length | undefined, block);
    axis('paddingInline', paddingInline as Length | undefined, inline);
    longhand('paddingBlockStart', paddingBlockStart as Length | undefined, block[0]);
    longhand('paddingBlockEnd', paddingBlockEnd as Length | undefined, block[1]);
    longhand('paddingInlineStart', paddingInlineStart as Length | undefined, inline[0]);
    longhand('paddingInlineEnd', paddingInlineEnd as Length | undefined, inline[1]);
    const physical = { paddingTop, paddingRight, paddingBottom, paddingLeft };
    for (const [prop, side] of Object.entries(SIDES) as [keyof typeof SIDES, PhysicalSide][]) {
      longhand(prop, physical[prop] as Length | undefined, side);
    }
  };
  applyFull(padding);
  apply(style);
  apply(override);
  return out as CSSProperties;
}
