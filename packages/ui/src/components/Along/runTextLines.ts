import type { Point } from '@weasel-js/geom';

/**
 * A stretch of a text node that lies on one line, as its copy draws it: `data` drawn, the node's characters from
 * `from` for `kept` of them, then `…` where the line is truncated; its client box, and where a truncated line's
 * drawn stretch is centered in the copy's own px.
 */
export interface TextLine {
  data: string;
  from: number;
  kept: number;
  ellipsis: boolean;
  rect: DOMRect;
  center?: Point;
}

type LinePoint = (x: number, y: number) => Point;

/** Splits a range where its character centers move across the copy's local inline axis. */
export function linesIn(node: Text, range: Range, whole: DOMRect, linePoint: LinePoint): TextLine[] {
  const { data } = node;
  if (typeof range.getClientRects !== 'function' || range.getClientRects().length <= 1) {
    return [{ data, from: 0, kept: data.length, ellipsis: false, rect: whole }];
  }
  const style = getComputedStyle(node.parentElement!);
  const size = Number.parseFloat(style.fontSize) || 16;
  const preservesSpaces = /^(preserve|preserve-spaces|break-spaces)$/.test(style.whiteSpaceCollapse)
    || /^(pre|pre-wrap|break-spaces)$/.test(style.whiteSpace);
  const starts = [0];
  let lineY: number | null = null;
  for (let i = 0; i < data.length; ) {
    const next = Math.min(data.length, i + (isHighSurrogate(data.charCodeAt(i)) ? 2 : 1));
    range.setStart(node, i);
    range.setEnd(node, next);
    const c = range.getBoundingClientRect();
    if (c.width > 0 || c.height > 0) {
      const { y } = linePoint(c.left + c.width / 2, c.top + c.height / 2);
      if (lineY === null) lineY = y;
      else if (Math.abs(y - lineY) > size / 2) {
        starts.push(i);
        lineY = y;
      }
    }
    i = next;
  }
  const lines: TextLine[] = [];
  starts.forEach((from, k) => {
    const stretch = data.slice(from, starts[k + 1] ?? data.length);
    const leading = preservesSpaces ? 0 : (stretch.match(/^[\t\n\r ]+/)?.[0].length ?? 0);
    const trailing = preservesSpaces ? 0 : (stretch.match(/[\t\n\r ]+$/)?.[0].length ?? 0);
    const end = from + stretch.length - trailing;
    const at = from + leading;
    if (end <= at) return;
    range.setStart(node, at);
    range.setEnd(node, end);
    const body = data.slice(at, end).replace(/[\r\n]+$/, '');
    if (body !== '') lines.push({ data: body, from: at, kept: body.length, ellipsis: false, rect: range.getBoundingClientRect() });
  });
  return lines;
}

const isHighSurrogate = (code: number): boolean => code >= 0xd800 && code <= 0xdbff;

/** The stretch of the copy's inline axis, in its own px, that a clipping box shows, and how that box cuts a line. */
export interface Clip { left: number; right: number; ellipsis: boolean; rtl: boolean }

/**
 * The visible stretch of the nearest block container from `start` up to `item` that clips its inline overflow, in the
 * px of the copy `span` holds, or null where none clips. The copy is placed at the padding box of the span's offset
 * parent, so the box is found by layout offsets, which no transform moves.
 */
export function clipOf(start: Element, item: Element, span: HTMLElement): Clip | null {
  const origin = span.offsetParent;
  if (origin === null) return null;
  for (let el: Element | null = start; el !== null; el = el.parentElement) {
    const cs = getComputedStyle(el);
    const block = cs.display !== 'inline' && cs.display !== 'contents';
    if (block && cs.overflowX !== 'visible' && el instanceof HTMLElement && /^horizontal/.test(cs.writingMode || 'horizontal-tb')) {
      const at = offsetWithin(el, origin);
      if (at === null) return null;
      const padLeft = Number.parseFloat(cs.paddingLeft) || 0;
      const padRight = Number.parseFloat(cs.paddingRight) || 0;
      const left = at.x + (el === origin ? 0 : el.clientLeft) + padLeft;
      return { left, right: left + el.clientWidth - padLeft - padRight, ellipsis: cs.textOverflow === 'ellipsis', rtl: cs.direction === 'rtl' };
    }
    if (el === item) return null;
  }
  return null;
}

/** `el`'s border box from `origin`'s padding box, by layout offsets; null where `origin` does not hold it. */
function offsetWithin(el: HTMLElement, origin: Element): Point | null {
  if (el === origin) return { x: 0, y: 0 };
  let x = 0;
  let y = 0;
  let e: HTMLElement | null = el;
  while (e !== null && e !== origin) {
    x += e.offsetLeft;
    y += e.offsetTop;
    const next = e.offsetParent as HTMLElement | null;
    if (next !== null && next !== origin) {
      x += next.clientLeft;
      y += next.clientTop;
    }
    e = next;
  }
  return e === origin ? { x, y } : null;
}

const ELLIPSIS = '…';
/** Px a glyph may stand past a clipping edge and still count as shown, for rounding. */
const EDGE = 0.5;

interface Grapheme { start: number; end: number; x: number; half: number }

/** The advance of a stretch of text in the label's font, in px. */
type Advance = (text: string) => number;

/**
 * Each grapheme of `line` that has a box, with its center and half its advance on the copy's inline axis. A turned box
 * tells its center but not its width, so the gap between two centers is split by how much wider the one is than the
 * other. What the gap has over or under their advances, kerning or letter spacing, falls evenly on both.
 */
function graphemesOf(node: Text, line: TextLine, range: Range, linePoint: LinePoint, advance: Advance): Grapheme[] {
  const text = node.data.slice(line.from, line.from + line.kept);
  const Segmenter = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  const pieces = Segmenter
    ? [...new Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => [s.index, s.index + s.segment.length] as const)
    : [...text].reduce<[number, number][]>((acc, ch) => [...acc, [acc.at(-1)?.[1] ?? 0, (acc.at(-1)?.[1] ?? 0) + ch.length]], []);
  const out: Grapheme[] = [];
  for (const [a, b] of pieces) {
    range.setStart(node, line.from + a);
    range.setEnd(node, line.from + b);
    const r = range.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    out.push({ start: a, end: b, x: linePoint(r.left + r.width / 2, r.top + r.height / 2).x, half: 0 });
  }
  out.forEach((g, i) => {
    const near = out[i + 1] ?? out[i - 1];
    if (near === undefined) return;
    const [own, other] = [g, near].map((p) => advance(text.slice(p.start, p.end))) as [number, number];
    g.half = Math.max(0, Math.abs(near.x - g.x) / 2 + (own - other) / 4);
  });
  return out;
}

/**
 * `line` as its clipping box shows it: unchanged where it fits; else cut at its inline end (the left in right-to-left
 * text) to the longest run of whole graphemes that fits, with `…` after it under `text-overflow: ellipsis`, and
 * centered on what it draws rather than on the whole text.
 */
export function truncated(
  node: Text, line: TextLine, clip: Clip, range: Range, linePoint: LinePoint, advance: Advance,
): TextLine | null {
  const glyphs = graphemesOf(node, line, range, linePoint, advance);
  if (glyphs.length === 0) return line;
  if (glyphs.every((g) => g.x - g.half >= clip.left - EDGE && g.x + g.half <= clip.right + EDGE)) return line;
  const room = clip.ellipsis ? advance(ELLIPSIS) : 0;
  const fits = (g: Grapheme) => (clip.rtl ? g.x - g.half >= clip.left + room - EDGE : g.x + g.half <= clip.right - room + EDGE);
  let k = -1;
  while (k + 1 < glyphs.length && fits(glyphs[k + 1]!)) k++;
  const kept = k < 0 ? 0 : glyphs[k]!.end;
  const data = node.data.slice(line.from, line.from + kept) + (clip.ellipsis ? ELLIPSIS : '');
  if (data === '') return null;
  const first = glyphs[0]!;
  const sign = clip.rtl ? -1 : 1;
  const begin = first.x - sign * first.half;
  const last = k < 0 ? begin : glyphs[k]!.x + sign * glyphs[k]!.half;
  const end = last + sign * room;
  const y = linePoint(line.rect.left + line.rect.width / 2, line.rect.top + line.rect.height / 2).y;
  return { ...line, data, kept, ellipsis: clip.ellipsis, center: { x: (begin + end) / 2, y } };
}
