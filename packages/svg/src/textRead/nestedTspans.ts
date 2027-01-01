/**
 * A `<tspan>` holding other tspans, read as the stretches of text each is
 * styled and placed by. A stretch is placed by a view of the element it sits
 * directly in, whose `x`, `y`, `dx`, `dy` and `rotate` are the lists that
 * reach its glyphs: for each glyph, the value of the nearest tspan around it
 * that gives one, as SVG reads them. Everything else the view reads is the
 * element's own, so the readers that place a tspan's run place a stretch's.
 */
import { LINES_ATTR, statesLines } from '../text/tspanLines';
import { tagOf } from '../read/svgTag';
import { leftOutOfText } from '../read/hiddenElement';
import { glyphCount, isCharacterData, type KeptText } from './textWhitespace';
import { turnsOf } from './glyphTurns';
import type { FlatPart } from './flatText';
import { BREAKS_ATTR } from '../text/hardBreaks';
import { emsPer } from '../properties/fontSize';
import { nested } from '../read/nestingLimit';

const LISTS = ['x', 'y', 'dx', 'dy', 'rotate'] as const;
type ListName = (typeof LISTS)[number];
type Lists = Readonly<Record<ListName, readonly string[]>>;

/** One stretch of a tspan's text: the view that places it, and the tspans it sits in, outermost first. */
export interface TspanStretch {
  readonly at: Element;
  readonly chain: readonly Element[];
  readonly text: string;
  /** The element read as text, where the stretch is part of one, and whether that part is hidden. */
  readonly flat?: Element;
  readonly hidden?: boolean;
  readonly preserve?: boolean;
}

/** Whether `el` holds no element a text lays out, only text. */
export const holdsOnlyText = (el: Element): boolean =>
  !Array.from(el.childNodes).some((child) => child.nodeType === 1 && !leftOutOfText(child as Element));

/** The text of `node` SVG lays out: its character data, less what an element {@link leftOutOfText} holds and
 *  what nests past the limit, which `onWarn` hears of. `kept` gives it with its white space handled, and as written
 *  without. */
export function shownText(node: Node, onWarn?: (m: string) => void, kept?: KeptText): string {
  if (isCharacterData(node)) return (kept ? kept.get(node) : node.textContent) ?? '';
  if (node.nodeType !== 1 || leftOutOfText(node as Element)) return '';
  return textIn(node as Element, onWarn, kept);
}

/** The text of `el`'s children SVG lays out, as {@link shownText} reads each, whether or not `el` is displayed itself. */
export const textIn = (el: Element, onWarn?: (m: string) => void, kept?: KeptText): string =>
  nested(onWarn, () => Array.from(el.childNodes, (child) => shownText(child, onWarn, kept)).join('')) ?? '';

/** The size an `em` in an element's own lists is of, where its document ancestors' is not. */
export type SizeOf = (el: Element) => number;

const FONT_RELATIVE = /^([-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?)(em|ex)$/i;

/** `token` in user units where it is in ems or exes of `el`'s size, which a merged list can no longer tell. */
function sized(token: string, el: Element, sizeOf: SizeOf | undefined): string {
  const m = sizeOf ? FONT_RELATIVE.exec(token) : null;
  return m ? String(Number(m[1]) * emsPer(m[2]!.toLowerCase())! * sizeOf!(el)) : token;
}

const tokensOf = (el: Element, name: Exclude<ListName, 'rotate'>, sizeOf?: SizeOf): string[] => {
  const raw = el.getAttribute(name)?.trim();
  return raw ? raw.split(/[\s,]+/).map((t) => sized(t, el, sizeOf)) : [];
};

/** `rotate` spread over `n` glyphs: its last value turns every glyph past its end. */
const spread = (list: readonly string[], n: number): string[] =>
  list.length === 0 ? [] : Array.from({ length: Math.max(n, list.length) }, (_, i) => list[Math.min(i, list.length - 1)]!);

/** The lists reaching `el`'s glyphs: its own values, then `outer`'s, glyph by glyph. A `rotate` of its own
 *  replaces the outer one for all its glyphs. */
function listsOf(el: Element, outer: Lists | null, glyphs: number, onWarn: (m: string) => void, sizeOf?: SizeOf): Lists {
  const out = {} as Record<ListName, readonly string[]>;
  for (const name of LISTS) {
    const around = outer?.[name] ?? [];
    if (name === 'rotate') {
      const turns = turnsOf(el, onWarn).map(String);
      out.rotate = turns.length > 0 ? spread(turns, glyphs) : around;
      continue;
    }
    const own = tokensOf(el, name, sizeOf);
    const n = Math.max(own.length, around.length);
    out[name] = Array.from({ length: n }, (_, i) => own[i] ?? around[i]!);
  }
  return out;
}

const sliced = (lists: Lists, from: number, n: number): Lists => ({
  x: lists.x.slice(from, from + n), y: lists.y.slice(from, from + n),
  dx: lists.dx.slice(from, from + n), dy: lists.dy.slice(from, from + n),
  rotate: lists.rotate.slice(from, from + n),
});

/** `el` as a stretch of `text` reads it: `lists` for its positions, and for its line count that of `stated`, the
 *  tspan whose text the stretch opens. */
function viewOf(el: Element, lists: Lists, text: string, stated: Element | null): Element {
  const own = (name: string): string | null => {
    if ((LISTS as readonly string[]).includes(name)) {
      const list = lists[name as ListName];
      return list.length > 0 ? list.join(' ') : null;
    }
    return name === LINES_ATTR || name === BREAKS_ATTR ? stated?.getAttribute(name) ?? null : el.getAttribute(name);
  };
  return new Proxy(el, {
    get(target, key) {
      if (key === 'getAttribute') return own;
      if (key === 'hasAttribute') return (name: string) => own(name) !== null;
      if (key === 'textContent') return text;
      if (key === 'childNodes') return [target.ownerDocument.createTextNode(text)];
      if (key === 'children') return [];
      const value = Reflect.get(target, key, target) as unknown;
      return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(target) : value;
    },
  });
}

/** `at`, the view placing a stretch, as it places the glyphs of that stretch from glyph `from` on, `text`. */
export const tailOf = (at: Element, from: number, text: string): Element =>
  viewOf(at, sliced(listsOf(at, null, from + glyphCount(text), () => {}), from, glyphCount(text)), text, null);

/**
 * `sp`'s text as stretches, in order: `sp` itself whole when it holds only
 * text, otherwise each text child, and each tspan inside it read the same
 * way. Another element inside it is read as its text, in the parts `partsOf`
 * cuts it into under the tspans around it, and reported; one
 * {@link leftOutOfText} is not read. The lists count the characters `kept` holds.
 */
export function tspanStretches(
  sp: Element, kept: KeptText, onWarn: (m: string) => void, sizeOf: SizeOf,
  partsOf: (flat: Element, chain: readonly Element[]) => readonly FlatPart[],
): TspanStretch[] {
  if (holdsOnlyText(sp)) {
    const text = textIn(sp, onWarn, kept);
    const relative = LISTS.some((name) => name !== 'rotate' && tokensOf(sp, name).some((t) => FONT_RELATIVE.test(t)));
    return [{ at: relative ? viewOf(sp, listsOf(sp, null, 0, onWarn, sizeOf), text, sp) : sp, chain: [sp], text }];
  }
  const out: TspanStretch[] = [];
  // `outer` is the tspan around `el` whose line count its first text takes where `el` states none.
  const walk = (el: Element, chain: readonly Element[], lists: Lists, outer: Element | null): void => void nested(onWarn, () => {
    let at = 0;
    // A line count goes on the first text under the tspan stating it, however deep that sits.
    let stated = statesLines(el) ? el : outer;
    let first = true;
    const push = (part: Pick<TspanStretch, 'text' | 'flat' | 'hidden' | 'preserve'>): void => {
      const n = glyphCount(part.text);
      out.push({ at: viewOf(el, sliced(lists, at, n), part.text, stated), chain, ...part });
      at += n;
      stated = null;
      first = false;
    };
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === 1 && leftOutOfText(child as Element)) continue;
      const text = shownText(child, onWarn, kept);
      if (child.nodeType === 1 && tagOf((child as Element)) === 'tspan') {
        const inner = child as Element;
        const n = glyphCount(text);
        walk(inner, [...chain, inner], listsOf(inner, sliced(lists, at, n), n, onWarn, sizeOf), stated);
        at += n;
        if (text) [stated, first] = [null, false];
      } else if (child.nodeType === 1) {
        onWarn(`<${(child as Element).tagName}> inside a <tspan> is read as that tspan's text: its own styling and position are dropped`);
        for (const part of partsOf(child as Element, chain)) push({ ...part, flat: child as Element });
      } else if (isCharacterData(child) && text) push({ text });
    }
    if (first && statesLines(el)) out.push({ at: viewOf(el, lists, '', el), chain, text: '' });
  });
  walk(sp, [sp], listsOf(sp, null, glyphCount(textIn(sp, undefined, kept)), onWarn, sizeOf), null);
  return out;
}
