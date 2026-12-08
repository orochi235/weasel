import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { useLatest } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import { runPlaceAt, type Point, type TrackRun } from '@weasel-js/geom';
import row from './runRow.module.css';
import s from './runText.module.css';
import { pathThrough } from '../../pathThrough';
import { boxPoint } from './boxPoint';
import { measureContextIn } from '../../measureContext';

/** Marks the copy of a text node drawn along the run, and the element whose own glyphs that copy stands in for. */
const BEND = 'data-run-text-bend';
const HIDES = 'data-run-text-hides';
const SVG = 'http://www.w3.org/2000/svg';
/** A run item, by the class `runRow.module.css` names it with first: the rest are the classes it composes. */
const ITEM = `.${row.item!.split(' ')[0]}`;

/** One laid-out line of a text node's copy: the path it is drawn along and the text drawn there. */
interface BendLine {
  path: SVGPathElement;
  text: SVGTextElement;
}

/** One text node's copy along the run: an empty span after it, holding the svg its glyphs are drawn in, a line each. */
interface Bend {
  span: HTMLSpanElement;
  /** The element the text node sat in when the copy was made, which a removed node no longer names. */
  parent: Element;
  svg: SVGSVGElement;
  lines: BendLine[];
}

/** A stretch of a text node that lies on one line, and its client box. */
interface TextLine {
  data: string;
  rect: DOMRect;
}

/**
 * Draws every line of text in a run row's items along the run itself rather than straight across each item: each line of a
 * text node's glyphs is laid on the curve through that line's own baseline, parallel to the run. The text node stays where
 * it is, glyphs transparent, so it keeps the item's size, its accessible name and its selection; the copy is an
 * aria-hidden svg placed after it, so it inherits the color, font and state styles the text would have worn. Client
 * points are mapped into the run's px through `frame`, the box the run's coordinates are drawn across, else `root`.
 */
export function useRunText(root: RefObject<HTMLElement | null>, run: TrackRun, frame?: RefObject<Element | null>): void {
  const bends = useRef(new Map<Text, Bend>());
  const runNow = useLatest(run);
  const watching = useRef<MutationObserver | null>(null);
  const draw = useRef(() => {
    const el = root.current;
    // A draw reads the layout every change so far has made, so changes still queued need no draw of their own.
    watching.current?.takeRecords();
    if (el !== null) bendText(el, frame?.current ?? el, runNow.current, bends.current);
  });
  useLayoutEffect(() => draw.current());
  useEffect(() => {
    const el = root.current;
    if (el === null || typeof MutationObserver === 'undefined') return;
    // A label can change without the row re-rendering: a child's own state, its class or style moving its text, or a
    // web font landing.
    const watch = new MutationObserver((records) => {
      if (records.some(moves)) draw.current();
    });
    watch.observe(el, { subtree: true, childList: true, characterData: true, attributes: true });
    watching.current = watch;
    const fonts = el.ownerDocument.fonts as FontFaceSet | undefined;
    const redraw = (): void => draw.current();
    fonts?.addEventListener?.('loadingdone', redraw);
    const all = bends.current;
    return () => {
      watch.disconnect();
      watching.current = null;
      fonts?.removeEventListener?.('loadingdone', redraw);
      for (const [node, bend] of all) drop(node, bend, all);
    };
  }, [root]);
}

/** Whether a change under the row can move its text: any but one to the copies, or to the marker their drawing sets. */
const moves = (r: MutationRecord): boolean =>
  !ours(r.target) && r.attributeName !== HIDES && !(r.type === 'childList' && [...r.addedNodes, ...r.removedNodes].every(ours));

const ours = (node: Node): boolean => (node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement)?.closest(`[${BEND}]`) != null;

/** Lays a copy of every text node under `root`'s own run items along `run`, and drops the copies of nodes gone since. */
function bendText(root: HTMLElement, frame: Element, run: TrackRun, bends: Map<Text, Bend>): void {
  const seen = new Set<Text>();
  const box = root.getBoundingClientRect();
  // Without layout, as under jsdom, there is nothing to measure the text against.
  const range = root.ownerDocument.createRange?.();
  if (box.width > 0 && root.offsetWidth > 0 && run.length > 0 && typeof range?.getBoundingClientRect === 'function') {
    const toRoot = (x: number, y: number): Point => boxPoint(frame, x, y);
    for (const item of root.querySelectorAll<HTMLElement>(ITEM)) {
      // An item inside another of this row's items belongs to a row nested there, which draws its own text.
      const outer = item.parentElement?.closest(ITEM);
      if (outer != null && root.contains(outer)) continue;
      const turn = turnOf(item);
      for (const node of textUnder(item)) {
        range.selectNodeContents(node);
        const r = range.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        const parent = node.parentElement!;
        const had = bends.get(node);
        if (had !== undefined && had.parent !== parent) drop(node, had, bends);
        const bend = (had?.parent === parent ? had : undefined) ?? make(node);
        bends.set(node, bend);
        seen.add(node);
        parent.setAttribute(HIDES, '');
        const lines = linesIn(node, range, r, turn, toRoot);
        const o = bend.span.getBoundingClientRect();
        const origin = toRoot(o.left, o.top);
        const drawn = linesFor(bend, lines.length);
        for (const [i, { data, rect }] of lines.entries()) lay(drawn[i]!, run, toRoot(rect.left + rect.width / 2, rect.top + rect.height / 2), origin, turn, parent, data);
      }
    }
  }
  for (const [node, bend] of bends) if (!seen.has(node)) drop(node, bend, bends);
}

/** The text nodes under `item` that show: not blank, not one of the copies, and not under an item of its own. */
function textUnder(item: HTMLElement): Text[] {
  const found: Text[] = [];
  const walk = item.ownerDocument.createTreeWalker(item, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n !== null; n = walk.nextNode()) {
    const node = n as Text;
    const parent = node.parentElement;
    if (parent === null || node.data.trim() === '' || ours(node)) continue;
    if (parent.closest(ITEM) !== item) continue;
    found.push(node);
  }
  return found;
}

/**
 * The lines `node` is laid out on, `whole` being its client box as `range` reads it: the node itself where it lies on one,
 * else a stretch per line, its spaces at either end dropped. A new line starts where a character's center moves more
 * than half the font's size across the item, whose own frame is turned `turn` radians from the run's.
 */
function linesIn(node: Text, range: Range, whole: DOMRect, turn: number, toRoot: (x: number, y: number) => Point): TextLine[] {
  if (typeof range.getClientRects !== 'function' || range.getClientRects().length <= 1) return [{ data: node.data, rect: whole }];
  const size = Number.parseFloat(getComputedStyle(node.parentElement!).fontSize) || 16;
  const cos = Math.cos(-turn);
  const sin = Math.sin(-turn);
  const { data } = node;
  const starts = [0];
  let lineY: number | null = null;
  for (let i = 0; i < data.length; ) {
    const next = Math.min(data.length, i + (isHighSurrogate(data.charCodeAt(i)) ? 2 : 1));
    range.setStart(node, i);
    range.setEnd(node, next);
    const c = range.getBoundingClientRect();
    if (c.width > 0 || c.height > 0) {
      const p = toRoot(c.left + c.width / 2, c.top + c.height / 2);
      const y = p.x * sin + p.y * cos;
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
    const body = stretch.trim();
    if (body === '') return;
    const at = from + stretch.length - stretch.trimStart().length;
    range.setStart(node, at);
    range.setEnd(node, at + body.length);
    lines.push({ data: body, rect: range.getBoundingClientRect() });
  });
  return lines;
}

const isHighSurrogate = (code: number): boolean => code >= 0xd800 && code <= 0xdbff;

/** The radians `item` is turned by on screen, read off its transform: its spot's angle and any upright half turn. */
function turnOf(item: HTMLElement): number {
  const t = getComputedStyle(item).transform;
  if (!t || t === 'none') return 0;
  const m = new DOMMatrixReadOnly(t);
  return Math.atan2(m.b, m.a);
}

function make(node: Text): Bend {
  const doc = node.ownerDocument;
  const span = doc.createElement('span');
  span.className = s.bend!;
  span.setAttribute(BEND, '');
  span.setAttribute('aria-hidden', 'true');
  // In a shadow tree the copy's glyphs stay out of the item's textContent and out of queries for its text, while the
  // inherited styles still reach them.
  const shadow = span.attachShadow({ mode: 'open' });
  shadow.adoptedStyleSheets = [sheetFor(doc)];
  const svg = doc.createElementNS(SVG, 'svg');
  shadow.append(svg);
  node.after(span);
  return { span, parent: node.parentElement!, svg, lines: [] };
}

/** `bend`'s first `count` lines, each a path and the text along it, made or removed to leave exactly that many. */
function linesFor(bend: Bend, count: number): readonly BendLine[] {
  const { svg, lines } = bend;
  const doc = svg.ownerDocument;
  while (lines.length < count) {
    const id = `run${lines.length}`;
    const path = doc.createElementNS(SVG, 'path');
    path.id = id;
    const text = doc.createElementNS(SVG, 'text');
    const along = doc.createElementNS(SVG, 'textPath');
    along.setAttribute('href', `#${id}`);
    along.setAttribute('startOffset', '50%');
    text.setAttribute('text-anchor', 'middle');
    text.append(along);
    svg.append(path, text);
    lines.push({ path, text });
  }
  for (const gone of lines.splice(count)) {
    gone.path.remove();
    gone.text.remove();
  }
  return lines;
}

// A constructed sheet may only be adopted in the document whose window constructed it.
const sheetFor = createPart((doc: Document): CSSStyleSheet => {
  const Sheet = (doc.defaultView as (Window & typeof globalThis) | null)?.CSSStyleSheet ?? CSSStyleSheet;
  const sheet = new Sheet();
  sheet.replaceSync('svg { position: absolute; inline-size: 1px; block-size: 1px; overflow: visible; } path { fill: none; } text { fill: currentColor; }');
  return sheet;
});

function drop(node: Text, bend: Bend, bends: Map<Text, Bend>): void {
  bend.span.remove();
  bends.delete(node);
  const { parent } = bend;
  if (![...bends.values()].some((other) => other.parent === parent)) parent.removeAttribute(HIDES);
}

/** Px between the points of a copy's path. */
const STEP = 3;

/**
 * Lays one line of a copy along `run` through the baseline of text centered at `center`, on an item turned by `turn`
 * radians; the span holding it sits at `origin`. Everything is in the run's px.
 */
function lay(bend: BendLine, run: TrackRun, center: Point, origin: Point, turn: number, parent: Element, data: string): void {
  const font = metricsOf(parent, data);
  // The text box's center sits half its ascent less its descent above the baseline, down the item's own axis.
  const sink = (font.ascent - font.descent) / 2;
  const base = { x: center.x - Math.sin(turn) * sink, y: center.y + Math.cos(turn) * sink };
  const d = run.nearest(base, { open: true, about: run.nearest(base).f }).f * run.length;
  const at = runPlaceAt(run, d, 0, 'follow');
  const shift = (base.x - at.point.x) * at.normal.x + (base.y - at.point.y) * at.normal.y;
  const reach = font.width / 2 + font.ascent * 2;
  const steps = Math.max(2, Math.ceil((2 * reach) / STEP));
  const cos = Math.cos(-turn);
  const sin = Math.sin(-turn);
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const p = runPlaceAt(run, d - reach + (2 * reach * i) / steps, shift, 'follow').point;
    const x = p.x - origin.x;
    const y = p.y - origin.y;
    pts.push({ x: x * cos - y * sin, y: x * sin + y * cos });
  }
  // Read left to right in the item's own frame, whichever way the run runs there: judged at the label's center, since
  // on a tight curve the path's ends can lie the other way round.
  const mid = steps >> 1;
  if (pts[mid + 1]!.x < pts[mid - 1]!.x) pts.reverse();
  bend.path.setAttribute('d', pathThrough(pts));
  const along = bend.text.firstChild!;
  if (along.textContent !== data) along.textContent = data;
}


/** The ascent and descent of `parent`'s font, and the width of `data` set in it. */
function metricsOf(parent: Element, data: string): { ascent: number; descent: number; width: number } {
  const style = getComputedStyle(parent);
  const size = Number.parseFloat(style.fontSize) || 16;
  const measure = measureContextIn(parent.ownerDocument);
  if (measure == null) return { ascent: size * 0.8, descent: size * 0.2, width: data.length * size * 0.6 };
  measure.font = style.font || `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const m = measure.measureText(data);
  return { ascent: m.fontBoundingBoxAscent, descent: m.fontBoundingBoxDescent, width: m.width };
}
