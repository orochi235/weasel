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
 * A badge's `padding` prop as the per-side custom properties its stylesheet pads from. The
 * sides have to be apart: a removable badge's label reaches into each one by its own amount.
 * A value that is not a one-to-four part shorthand, or is one `var()` that may hold several parts,
 * is set as plain `padding`.
 */
export function paddingStyle(padding: number | string | undefined): CSSProperties {
  if (padding === undefined) return {};
  const parts = parse(padding);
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

/**
 * `style` with its padding, and the badge's `padding` prop under it, moved onto the properties
 * {@link paddingStyle} sets, so padding reaches the label of a removable badge by whichever of the two
 * it was given. A side that a shorthand left as plain padding covers is set as plain padding
 * too, since that shorthand outranks the stylesheet's. `writingMode` and `direction` are the badge's
 * computed ones, which decide the physical sides `paddingBlock` and `paddingInline` pad.
 */
export function liftPadding(
  style: CSSProperties | undefined, padding?: Length, writingMode = 'horizontal-tb', direction = 'ltr',
): CSSProperties {
  const { padding: own, paddingBlock, paddingInline, paddingTop, paddingRight, paddingBottom, paddingLeft, ...rest } = style ?? {};
  const out: Record<string, Length> = { ...(rest as Record<string, Length>), ...(paddingStyle((own ?? padding) as Length | undefined) as Record<string, Length>) };
  const plain = new Set<string>(out.padding !== undefined ? ['top', 'right', 'bottom', 'left'] : []);
  const set = (side: string, value: string) => {
    if (plain.has(side)) out[`padding${side[0].toUpperCase()}${side.slice(1)}`] = value;
    else out[`--badge-pad-${side}`] = value;
  };
  const { block, inline } = axesIn(writingMode, direction);
  if (paddingBlock !== undefined) {
    const parts = parse(paddingBlock as Length);
    const [start, end = start] = parts;
    if (start === undefined || loneVar(parts)) {
      out.paddingBlock = paddingBlock as Length;
      plain.add(block[0]).add(block[1]);
    } else { set(block[0], start); set(block[1], end); }
  }
  if (paddingInline !== undefined) {
    const parts = parse(paddingInline as Length);
    const [start, end = start] = parts;
    if (start === undefined || parts.length > 2 || loneVar(parts)) {
      out.paddingInline = paddingInline as Length;
      plain.add(inline[0]).add(inline[1]);
    } else { set(inline[0], start); set(inline[1], end); }
  }
  const sides = { paddingTop, paddingRight, paddingBottom, paddingLeft };
  for (const [prop, side] of Object.entries(SIDES) as [keyof typeof SIDES, string][]) {
    const value = sides[prop];
    if (value !== undefined) set(side, parse(value as Length).join(' '));
  }
  return out as CSSProperties;
}
