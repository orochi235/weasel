/**
 * A `<tspan>` holding other tspans, read as the stretches of text each is
 * styled and placed by. A stretch is placed by a view of the element it sits
 * directly in, whose `x`, `y`, `dx`, `dy` and `rotate` are the lists that
 * reach its glyphs: for each glyph, the value of the nearest tspan around it
 * that gives one, as SVG reads them. Everything else the view reads is the
 * element's own, so the readers that place a tspan's run place a stretch's.
 */
import { LINES_ATTR } from '../text/tspanLines';
import { tagOf } from '../read/svgTag';
import { leftOutOfText } from '../read/hiddenElement';
import { KeptChars, preservesSpace } from './textWhitespace';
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
  /** The element read as text, where the stretch is one. */
  readonly flat?: Element;
}

/** Whether `node` is text: a text node or a CDATA section, which XML reads as the same characters. */
export const isCharacterData = (node: Node): boolean => node.nodeType === 3 || node.nodeType === 4;

/** Whether `el` holds no element a text lays out, only text. */
export const holdsOnlyText = (el: Element): boolean =>
  !Array.from(el.childNodes).some((child) => child.nodeType === 1 && !leftOutOfText(child as Element));

/** The text of `node` SVG lays out: its character data, less what an element {@link leftOutOfText} holds and
 *  what nests past the limit, which `onWarn` hears of. */
export function shownText(node: Node, onWarn?: (m: string) => void): string {
  if (isCharacterData(node)) return node.textContent ?? '';
  if (node.nodeType !== 1 || leftOutOfText(node as Element)) return '';
  return textIn(node as Element, onWarn);
}

/** The text of `el`'s children SVG lays out, as {@link shownText} reads each, whether or not `el` is displayed itself. */
export const textIn = (el: Element, onWarn?: (m: string) => void): string =>
  nested(onWarn, () => Array.from(el.childNodes, (child) => shownText(child, onWarn)).join('')) ?? '';

/** The size an `em` in an element's own lists is of, where its document ancestors' is not. */
export type SizeOf = (el: Element) => number;

const FONT_RELATIVE = /^([-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?)(em|ex)$/i;

/** `token` in user units where it is in ems or exes of `el`'s size, which a merged list can no longer tell. */
function sized(token: string, el: Element, sizeOf: SizeOf | undefined): string {
  const m = sizeOf ? FONT_RELATIVE.exec(token) : null;
  return m ? String(Number(m[1]) * emsPer(m[2]!.toLowerCase())! * sizeOf!(el)) : token;
}

const tokensOf = (el: Element, name: ListName, sizeOf?: SizeOf): string[] => {
  const raw = el.getAttribute(name)?.trim();
  if (!raw) return [];
  const tokens = raw.split(/[\s,]+/);
  return name === 'rotate' ? tokens : tokens.map((t) => sized(t, el, sizeOf));
};

/** `rotate` spread over `n` glyphs: its last value turns every glyph past its end. */
const spread = (list: readonly string[], n: number): string[] =>
  list.length === 0 ? [] : Array.from({ length: Math.max(n, list.length) }, (_, i) => list[Math.min(i, list.length - 1)]!);

/** The lists reaching `el`'s glyphs: its own values, then `outer`'s, glyph by glyph. A `rotate` of its own
 *  replaces the outer one for all its glyphs. */
function listsOf(el: Element, outer: Lists | null, glyphs: number, sizeOf?: SizeOf): Lists {
  const out = {} as Record<ListName, readonly string[]>;
  for (const name of LISTS) {
    const own = tokensOf(el, name, sizeOf);
    const around = outer?.[name] ?? [];
    if (name === 'rotate') {
      out.rotate = own.length > 0 ? spread(own, glyphs) : around;
      continue;
    }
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

/** `el` as a stretch of `text` reads it: `lists` for its positions, and its line count only on its first stretch. */
function viewOf(el: Element, lists: Lists, text: string, first: boolean): Element {
  const own = (name: string): string | null => {
    if ((LISTS as readonly string[]).includes(name)) {
      const list = lists[name as ListName];
      return list.length > 0 ? list.join(' ') : null;
    }
    return name === LINES_ATTR && !first ? null : el.getAttribute(name);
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

/**
 * `sp`'s text as stretches, in order: `sp` itself whole when it holds only
 * text, otherwise each text child, and each tspan inside it read the same
 * way. Another element inside it is read as its text, and reported; one
 * {@link leftOutOfText} is not read.
 */
export function tspanStretches(sp: Element, onWarn: (m: string) => void, sizeOf?: SizeOf): TspanStretch[] {
  if (holdsOnlyText(sp)) {
    const text = textIn(sp, onWarn);
    const relative = sizeOf && LISTS.some((name) => name !== 'rotate' && tokensOf(sp, name).some((t) => FONT_RELATIVE.test(t)));
    return [{ at: relative ? viewOf(sp, listsOf(sp, null, 0, sizeOf), text, true) : sp, chain: [sp], text }];
  }
  const out: TspanStretch[] = [];
  // A list names the characters SVG keeps, so white space it collapses takes no place in one.
  const kept = keptBefore(sp);
  const walk = (el: Element, chain: readonly Element[], lists: Lists): void => void nested(onWarn, () => {
    let at = 0;
    // Its line count goes on its first stretch, where nothing of its text came before.
    let first = true;
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === 1 && leftOutOfText(child as Element)) continue;
      const text = shownText(child, onWarn);
      const isTspan = child.nodeType === 1 && tagOf((child as Element)) === 'tspan';
      if (isTspan) {
        const inner = child as Element;
        const n = keptIn(kept.copy(), inner);
        walk(inner, [...chain, inner], listsOf(inner, sliced(lists, at, n), n, sizeOf));
        at += n;
        if (text) first = false;
      } else if (child.nodeType === 1 || isCharacterData(child)) {
        if (child.nodeType === 1) {
          onWarn(`<${(child as Element).tagName}> inside a <tspan> is read as that tspan's text: its own styling and position are dropped`);
        }
        const flat = child.nodeType === 1 ? { flat: child as Element } : {};
        const n = child.nodeType === 1 ? keptIn(kept, child as Element) : kept.take(text, preservesSpace(el));
        if (text) out.push({ at: viewOf(el, sliced(lists, at, n), text, first), chain, text, ...flat });
        if (text) first = false;
        at += n;
      }
    }
  });
  walk(sp, [sp], listsOf(sp, null, keptIn(kept.copy(), sp), sizeOf));
  return out;
}

/** How many of `el`'s shown characters `kept` keeps, each text read in the `xml:space` of the element it sits in. */
function keptIn(kept: KeptChars, el: Element): number {
  if (leftOutOfText(el)) return 0;
  return nested(undefined, () => {
    let n = 0;
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === 1) n += keptIn(kept, child as Element);
      else if (isCharacterData(child)) n += kept.take(child.textContent ?? '', preservesSpace(el));
    }
    return n;
  }) ?? 0;
}

/** The count of kept characters in `sp`'s text element up to `sp`. */
function keptBefore(sp: Element): KeptChars {
  const kept = new KeptChars(preservesSpace(sp));
  const chain: Element[] = [];
  for (let e: Element | null = sp; e?.parentElement && tagOf(e) !== 'text'; e = e.parentElement) chain.unshift(e);
  for (const e of chain) {
    for (let n = e.parentNode?.firstChild ?? null; n && n !== e; n = n.nextSibling) {
      if (n.nodeType === 1) keptIn(kept, n as Element);
      else if (isCharacterData(n)) kept.take(n.textContent ?? '', preservesSpace(e.parentElement!));
    }
  }
  return kept;
}
