import { useLayoutEffect, useRef, type RefObject } from 'react';
import { useLatest, useListenOn } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import { runPlaceAt, type Point, type TrackRun } from '@weasel-js/geom';
import row from './runRow.module.css';
import s from './runText.module.css';
import { pathThrough } from '../../pathThrough';
import { boxPoint } from './boxPoint';
import { measureContextIn } from '../../measureContext';
import type { RunPlacement } from './useRunScroll';
import { clipOf, linesIn, truncated, type TextLine } from './runTextLines';
import { FILL_HIDES, HIDES, maskNode, maskShadow, sourceFill, unmaskNode, type NodeMask } from './runTextMask';
import { paintSelection, selectedIn, selectionFill, type PaintedLine } from './runTextSelection';

/** Marks the copy of a text node drawn along the run. */
const BEND = 'data-run-text-bend';
const SVG = 'http://www.w3.org/2000/svg';
/** A run item, by the class `runRow.module.css` names it with first: the rest are the classes it composes. */
const ITEM = `.${row.item!.split(' ')[0]}`;

/** One laid-out line of a text node's copy: the path it is drawn along, the text drawn there, and what it draws. */
interface BendLine extends PaintedLine {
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
  mask: NodeMask;
  /** Whether the selection held some of the node at the last paint. */
  selected: boolean;
}

interface TextItem {
  item: HTMLElement;
  placement?: RunPlacement;
}

type TextItems = (root: HTMLElement) => Iterable<TextItem>;

function* classItems(root: HTMLElement): Iterable<TextItem> {
  for (const item of root.querySelectorAll<HTMLElement>(ITEM)) {
    const outer = item.parentElement?.closest(ITEM);
    if (outer == null || !root.contains(outer)) yield { item };
  }
}

/**
 * Draws every line of text in a run row's items along the run itself rather than straight across each item: each line of a
 * text node's glyphs is laid on the curve through that line's own baseline, parallel to the run. The text node stays where
 * it is, glyphs transparent, so it keeps the item's size, its accessible name and its selection; the copy is an
 * aria-hidden svg placed after it, so it inherits the color, font and state styles the text would have worn. That span
 * is a child of the text's element, which structural selectors (`:first-child`, `> span`) therefore see. Client
 * points are mapped into the run's px through `frame`, the box the run's coordinates are drawn across, else `root`.
 */
export function useRunText(root: RefObject<HTMLElement | null>, run: TrackRun, frame?: RefObject<Element | null>, items: TextItems = classItems): void {
  const bends = useRef(new Map<Text, Bend>());
  const current = useLatest({ run, items });
  const watching = useRef<MutationObserver | null>(null);
  const sizes = useRef<{ observer: ResizeObserver; parents: Set<Element> } | null>(null);
  const later = useRef<() => void>(() => {});
  const draw = useRef(() => {
    const el = root.current;
    // A draw reads the layout every change so far has made, so changes still queued need no draw of their own.
    watching.current?.takeRecords();
    if (el === null) return;
    bendText(el, frame?.current ?? el, current.current.run, bends.current, current.current.items(el), () => later.current());
    paintSelections(bends.current, el.ownerDocument, true);
    if (sizes.current !== null) watchSizes(sizes.current, bends.current);
  });
  useListenOn(root, (el) => {
    if (typeof MutationObserver === 'undefined') return () => {};
    const doc = el.ownerDocument;
    const win = doc.defaultView;
    // A label can change without the row re-rendering: a child's own state, its class or style moving its text, or a
    // web font landing.
    const watch = new MutationObserver((records) => {
      if (records.some(moves)) draw.current();
    });
    watch.observe(el, { subtree: true, childList: true, characterData: true, attributes: true });
    watching.current = watch;
    // Or a change no mutation reports, which the copies hear of themselves: a stylesheet, hover or media query moving
    // a text style (the probe in each copy), or a label's box changing size. A burst of them redraws once, a frame on.
    let pending = 0;
    later.current = () => {
      if (pending !== 0 || win === null) return;
      pending = win.requestAnimationFrame(() => {
        pending = 0;
        draw.current();
      });
    };
    const Observer = (win as (Window & typeof globalThis) | null)?.ResizeObserver;
    sizes.current = Observer ? { observer: new Observer(() => later.current()), parents: new Set() } : null;
    draw.current();
    const fonts = doc.fonts as FontFaceSet | undefined;
    const redraw = (): void => draw.current();
    fonts?.addEventListener?.('loadingdone', redraw);
    const selecting = (): void => paintSelections(bends.current, doc, false);
    doc.addEventListener('selectionchange', selecting);
    const all = bends.current;
    return () => {
      watch.disconnect();
      watching.current = null;
      sizes.current?.observer.disconnect();
      sizes.current = null;
      if (pending !== 0) win?.cancelAnimationFrame(pending);
      later.current = () => {};
      fonts?.removeEventListener?.('loadingdone', redraw);
      doc.removeEventListener('selectionchange', selecting);
      for (const [node, bend] of all) drop(node, bend, all);
    };
  });
  useLayoutEffect(() => draw.current());
}

/** Watches the size of every element a copy stands in the text of, and of none other. */
function watchSizes(sizes: { observer: ResizeObserver; parents: Set<Element> }, bends: Map<Text, Bend>): void {
  const now = new Set([...bends.values()].map((bend) => bend.parent));
  for (const parent of sizes.parents) if (!now.has(parent)) sizes.observer.unobserve(parent);
  for (const parent of now) if (!sizes.parents.has(parent)) sizes.observer.observe(parent);
  sizes.parents = now;
}

/**
 * Draws the selected part of each copy in its source's `::selection` fill. `all` repaints every copy, as after a
 * draw; otherwise only those the selection holds now or held at the last paint.
 */
function paintSelections(bends: Map<Text, Bend>, doc: Document, all: boolean): void {
  const selection = doc.getSelection?.() ?? null;
  for (const [node, bend] of bends) {
    const selected = selectedIn(node, selection);
    if (!all && selected === null && !bend.selected) continue;
    bend.selected = selected !== null;
    paintSelection(bend.lines, selected, selected === null ? null : selectionFill(bend.parent));
  }
}

/** Whether a change under the row can move its text: any but one to the copies, or to the marker their drawing sets. */
const moves = (r: MutationRecord): boolean =>
  !ours(r.target) && r.attributeName !== HIDES && r.attributeName !== FILL_HIDES && !(r.type === 'childList' && [...r.addedNodes, ...r.removedNodes].every(ours));

const ours = (node: Node): boolean => (node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement)?.closest(`[${BEND}]`) != null;

/** Lays a copy of every text node under `root`'s own run items along `run`, and drops the copies of nodes gone since. */
function bendText(root: HTMLElement, frame: Element, run: TrackRun, bends: Map<Text, Bend>, items: Iterable<TextItem>, restyled: () => void): void {
  const seen = new Set<Text>();
  const box = root.getBoundingClientRect();
  // Without layout, as under jsdom, there is nothing to measure the text against.
  const range = root.ownerDocument.createRange?.();
  // Nor while a transform flattens the frame.
  if (boxPoint(frame, box.left, box.top) !== null && box.width > 0 && root.offsetWidth > 0 && run.length > 0 && typeof range?.getBoundingClientRect === 'function') {
    const toRoot = (x: number, y: number): Point => boxPoint(frame, x, y)!;
    for (const { item, placement } of items) {
      if (placement?.past === 'extend' && (placement.center < 0 || placement.center > run.length)) continue;
      if (item.getAttribute('data-clipped') === 'past') continue;
      for (const node of textUnder(item)) {
        range.selectNodeContents(node);
        const r = range.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        const parent = node.parentElement!;
        const had = bends.get(node);
        const attached = had?.span.parentElement === parent && had.parent === parent;
        if (had !== undefined && !attached) drop(node, had, bends);
        const bend = attached ? had : make(node, restyled);
        bends.set(node, bend);
        seen.add(node);
        bend.mask = maskNode(node, bend.mask);
        maskShadow(parent);
        const fill = sourceFill(parent);
        bend.svg.style.fill = fill === 'currentColor' ? '' : fill;
        const { toCopy, toRun, linePoint } = copyFrame(bend, item, toRoot);
        const lines = shownLines(node, item, bend.span, range, r, linePoint);
        const drawn = linesFor(bend, lines.length);
        for (const [i, line] of lines.entries()) {
          const center = line.center ?? toCopy(toRoot(line.rect.left + line.rect.width / 2, line.rect.top + line.rect.height / 2));
          const into = drawn[i]!;
          Object.assign(into, { data: line.data, from: line.from, kept: line.kept });
          lay(into, run, center, toCopy, toRun, parent, line.data, placement);
        }
      }
    }
  }
  for (const [node, bend] of bends) if (!seen.has(node)) drop(node, bend, bends);
}

/** The lines of `node` as the straight text shows them, each cut where a box that clips the text cuts it. */
function shownLines(node: Text, item: HTMLElement, span: HTMLElement, range: Range, whole: DOMRect, linePoint: (x: number, y: number) => Point): TextLine[] {
  const lines = linesIn(node, range, whole, linePoint);
  const clip = clipOf(node.parentElement!, item, span);
  if (clip === null) return lines;
  const ellipsis = clip.ellipsis ? metricsOf(node.parentElement!, '…').width : 0;
  return lines.flatMap((line) => truncated(node, line, clip, range, linePoint, ellipsis) ?? []);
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

type PointMap = (point: Point) => Point;

function copyFrame(bend: Bend, item: HTMLElement, toRoot: (x: number, y: number) => Point) {
  const ctm = bend.svg.getScreenCTM?.();
  if (ctm && ctm.a * ctm.d !== ctm.b * ctm.c) {
    // Chromium answers an SVGMatrix, which has none of DOMMatrix's `is2D` or `transformPoint`.
    const screen = new DOMMatrix([ctm.a, ctm.b, ctm.c, ctm.d, ctm.e, ctm.f]);
    const origin = toRoot(screen.e, screen.f);
    const x = toRoot(screen.e + screen.a, screen.f + screen.b);
    const y = toRoot(screen.e + screen.c, screen.f + screen.d);
    const matrix = new DOMMatrix([x.x - origin.x, x.y - origin.y, y.x - origin.x, y.y - origin.y, origin.x, origin.y]);
    const inverse = matrix.inverse();
    const fromScreen = screen.inverse();
    return {
      toRun: (p: Point) => matrix.transformPoint(p),
      toCopy: (p: Point) => inverse.transformPoint(p),
      linePoint: (x: number, y: number) => fromScreen.transformPoint({ x, y }),
    };
  }
  const turn = turnOf(item);
  const box = bend.span.getBoundingClientRect();
  const origin = toRoot(box.left, box.top);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const toCopy = (p: Point): Point => {
    const x = p.x - origin.x;
    const y = p.y - origin.y;
    return { x: x * cos + y * sin, y: y * cos - x * sin };
  };
  return {
    toRun: (p: Point): Point => ({ x: origin.x + p.x * cos - p.y * sin, y: origin.y + p.x * sin + p.y * cos }),
    toCopy,
    linePoint: (x: number, y: number) => toCopy(toRoot(x, y)),
  };
}

/** The radians `item` is turned by on screen, read off its transform: its spot's angle and any upright half turn. */
function turnOf(item: HTMLElement): number {
  const t = getComputedStyle(item).transform;
  if (!t || t === 'none') return 0;
  const m = new DOMMatrixReadOnly(t);
  return Math.atan2(m.b, m.a);
}

function make(node: Text, restyled: () => void): Bend {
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
  // Takes every inherited text style the source's layout reads, and starts a transition on any change to one, which
  // no mutation reports when a stylesheet, a hover or a media query makes it. Its events stay in this shadow tree.
  const probe = doc.createElement('span');
  probe.className = 'probe';
  probe.addEventListener('transitionrun', restyled);
  shadow.append(svg, probe);
  node.after(span);
  return { span, parent: node.parentElement!, svg, lines: [], mask: { range: null }, selected: false };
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
    lines.push({ path, text, along, data: '', from: 0, kept: 0 });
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
  sheet.replaceSync([
    'svg { position: absolute; inline-size: 1px; block-size: 1px; overflow: visible; fill: currentColor; }',
    'path { fill: none; }',
    'text { white-space: inherit; }',
    '.probe { position: absolute; visibility: hidden; transition-property: font, line-height, letter-spacing, word-spacing,'
      + ' text-indent, text-transform, white-space, color, -webkit-text-fill-color; transition-duration: 1ms;'
      + ' transition-behavior: allow-discrete; }',
  ].join(' '));
  return sheet;
});

function drop(node: Text, bend: Bend, bends: Map<Text, Bend>): void {
  bend.span.remove();
  bends.delete(node);
  const { parent } = bend;
  unmaskNode(bend.mask, parent, ![...bends.values()].some((other) => other.parent === parent), node.ownerDocument);
}

/** Px between the points of a copy's path. */
const STEP = 3;

function lay(bend: BendLine, run: TrackRun, center: Point, toCopy: PointMap, toRun: PointMap, parent: Element, data: string, placement: RunPlacement | undefined): void {
  const font = metricsOf(parent, data);
  const base = toRun({ x: center.x, y: center.y + (font.ascent - font.descent) / 2 });
  const past = placement?.past === 'extend' ? 'extend' : 'follow';
  const d = placement === undefined
    ? run.nearest(base, { open: true, about: run.nearest(base).f }).f * run.length
    : baselineDistance(run, base, placement, past);
  const at = runPlaceAt(run, d, 0, past);
  const shift = (base.x - at.point.x) * at.normal.x + (base.y - at.point.y) * at.normal.y;
  const inlineEnd = toRun({ x: center.x + 1, y: center.y });
  const inlineStart = toRun(center);
  const scale = Math.hypot(inlineEnd.x - inlineStart.x, inlineEnd.y - inlineStart.y);
  // The copy's own advance, in its px: it takes the text-transform and letter-spacing the canvas measure misses.
  const along = bend.text.firstChild!;
  if (along.textContent !== data) along.textContent = data;
  const length = typeof bend.text.getComputedTextLength === 'function' ? bend.text.getComputedTextLength() : font.width;
  const reach = (length / 2 + font.ascent * 2) * scale;
  const steps = Math.max(2, Math.ceil((2 * reach) / STEP));
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const p = runPlaceAt(run, d - reach + (2 * reach * i) / steps, shift, past).point;
    pts.push(toCopy(p));
  }
  // Read left to right in the item's own frame, whichever way the run runs there: judged at the label's center, since
  // on a tight curve the path's ends can lie the other way round.
  const mid = steps >> 1;
  if (pts[mid + 1]!.x < pts[mid - 1]!.x) pts.reverse();
  bend.path.setAttribute('d', pathThrough(pts));
}


/** Project onto the item's own stretch so a nearby crossing cannot change the branch. */
function baselineDistance(run: TrackRun, base: Point, place: RunPlacement, past: 'extend' | 'follow'): number {
  const start = place.center - place.length / 2;
  const steps = Math.max(1, Math.ceil(place.length / STEP));
  const step = place.length / steps;
  let last = runPlaceAt(run, start, 0, past).point;
  let best = place.center;
  let distance = Infinity;
  for (let i = 1; i <= steps; i++) {
    const at = start + step * i;
    const point = runPlaceAt(run, at, 0, past).point;
    const dx = point.x - last.x;
    const dy = point.y - last.y;
    const square = dx * dx + dy * dy;
    const fraction = square === 0 ? 0 : Math.max(0, Math.min(1, ((base.x - last.x) * dx + (base.y - last.y) * dy) / square));
    const error = Math.hypot(base.x - last.x - fraction * dx, base.y - last.y - fraction * dy);
    const candidate = at - step * (1 - fraction);
    if (error < distance || (error === distance && Math.abs(candidate - place.center) < Math.abs(best - place.center))) {
      distance = error;
      best = candidate;
    }
    last = point;
  }
  return best;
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
