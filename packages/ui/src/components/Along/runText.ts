import { useLayoutEffect, useRef, type RefObject } from 'react';
import { useLatest, useListenOn, useVisibleRaf } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import { runPlaceAt, type Point, type TrackRun } from '@weasel-js/geom';
import row from './runRow.module.css';
import s from './runText.module.css';
import { baselineStation, textPathOf } from './runTextPath';
import { boxPoint } from './boxPoint';
import { copyFrame, type PointMap } from './runTextFrame';
import { measureContextIn } from '../../measureContext';
import type { RunPlacement } from './useRunScroll';
import { clipOf, linesIn, type TextLine } from './runTextLines';
import { clipTextRows } from './runTextClip';
import { FILL_HIDES, maskInk, maskNode, unmaskNode, type NodeMask } from './runTextMask';
import { HIDES, paintSelection, selectedIn, selectionFill, type PaintedLine } from './runTextSelection';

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
 * Draws text along the run and masks the source glyphs, preserving their layout, accessible name, and selection.
 * The copy's span is a child of the source element, so structural selectors see it. Client points map through
 * the supplied coordinate frame or, by default, the root.
 */
export function useRunText(root: RefObject<HTMLElement | null>, run: TrackRun, frame?: RefObject<Element | null>, items: TextItems = classItems): void {
  const bends = useRef(new Map<Text, Bend>());
  const current = useLatest({ root, frame, run, items });
  const watching = useRef<MutationObserver | null>(null);
  const sizes = useRef<{ observer: ResizeObserver; parents: Set<Element> } | null>(null);
  const later = useRef<() => void>(() => {});
  const draw = useRef(() => {
    const { root, frame, run, items } = current.current;
    const el = root.current;
    // A draw reads the layout every change so far has made, so changes still queued need no draw of their own.
    watching.current?.takeRecords();
    if (el === null) return;
    const coordinateFrame = frame?.current ?? el;
    const box = el.getBoundingClientRect();
    const range = el.ownerDocument.createRange();
    const measurable = el.offsetWidth > 0 && run.length > 0 && typeof range.getBoundingClientRect === 'function';
    const flattened = measurable && boxPoint(coordinateFrame, box.left, box.top) === null;
    if (flattened) {
      retry.request();
      if (bends.current.size === 0) return;
    } else retry.cancel();
    bendText(coordinateFrame, run, bends.current, measurable && !flattened && box.width > 0 ? items(el) : [], range, () => later.current());
    paintSelections(bends.current, el.ownerDocument, true);
    if (sizes.current !== null) watchSizes(sizes.current, bends.current);
    watching.current?.takeRecords();
  });
  // A flattened row may have no viewport intersection until its ancestor opens.
  const retry = useVisibleRaf(() => draw.current());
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
    const scrolled = () => later.current();
    el.addEventListener('scroll', scrolled, true);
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
      el.removeEventListener('scroll', scrolled, true);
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
    if (!all && selected.length === 0 && !bend.selected) continue;
    bend.selected = selected.length > 0;
    paintSelection(bend.lines, selected, selected.length === 0 ? null : selectionFill(bend.parent));
  }
}

/** Whether a change under the row can move its text: any but one to the copies, or to the marker their drawing sets. */
const moves = (r: MutationRecord): boolean =>
  !ours(r.target) && r.attributeName !== HIDES && r.attributeName !== FILL_HIDES && !(r.type === 'childList' && [...r.addedNodes, ...r.removedNodes].every(ours));

const ours = (node: Node): boolean => (node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement)?.closest(`[${BEND}]`) != null;

/** Lays a copy of every text node under `root`'s own run items along `run`, and drops the copies of nodes gone since. */
function bendText(frame: Element, run: TrackRun, bends: Map<Text, Bend>, items: Iterable<TextItem>, range: Range, restyled: () => void): void {
  const seen = new Set<Text>();
  const fills = new Map<Element, string>();
  const toRoot = (x: number, y: number): Point => boxPoint(frame, x, y)!;
  for (const { item, placement } of items) {
    if (placement?.past === 'extend' && (placement.center < 0 || placement.center > run.length)) continue;
    if (item.getAttribute('data-clipped') === 'past') continue;
    const clipped: Parameters<typeof clipTextRows>[0][number][] = [];
    const pending: { bend: Bend; frame: ReturnType<typeof copyFrame>; shown: TextLine[] }[] = [];
    for (const node of textUnder(item)) {
      const parent = node.parentElement!;
      const style = getComputedStyle(parent);
      if (style.writingMode && style.writingMode !== 'horizontal-tb') continue;
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      const had = bends.get(node);
      const attached = had?.span.parentElement === parent && had.parent === parent;
      if (had !== undefined && !attached) drop(node, had, bends);
      const bend = attached ? had : make(node, restyled);
      bends.set(node, bend);
      seen.add(node);
      bend.mask = maskNode(node, bend.mask);
      const fill = fills.get(parent) ?? maskInk(parent);
      fills.set(parent, fill);
      bend.svg.style.fill = fill === 'currentColor' ? '' : fill;
      const frame = copyFrame(bend, item, toRoot);
      const lines = linesIn(node, range, r, frame.linePoint);
      const clip = clipOf(parent, item, frame.linePoint, style);
      if (clip === null) paintLines(bend, lines, frame, run, placement);
      else {
        const shown: TextLine[] = [];
        const measureEllipsis = () => {
          const into = linesFor(bend, Math.max(1, bend.lines.length))[0]!;
          const { text, along } = into;
          text.textContent = '…';
          const width = text.getComputedTextLength?.() ?? metricsOf(parent, '…').width;
          text.replaceChildren(along);
          return width;
        };
        for (const line of lines) clipped.push({ node, line, clip, point: frame.linePoint, measureEllipsis, shown });
        pending.push({ bend, frame, shown });
      }
    }
    if (clipped.length > 0) clipTextRows(clipped, range);
    for (const entry of pending) paintLines(entry.bend, entry.shown, entry.frame, run, placement);
  }
  for (const [node, bend] of bends) if (!seen.has(node)) drop(node, bend, bends);
}

function paintLines(bend: Bend, lines: TextLine[], { linePoint, toCopy, toRun }: ReturnType<typeof copyFrame>, run: TrackRun, placement: RunPlacement | undefined): void {
  const drawn = linesFor(bend, lines.length);
  for (const [i, line] of lines.entries()) {
    const center = line.center ?? linePoint(line.rect.left + line.rect.width / 2, line.rect.top + line.rect.height / 2);
    const into = drawn[i]!;
    Object.assign(into, { data: line.data, from: line.from, kept: line.kept });
    into.text.style.direction = line.direction ?? '';
    lay(into, run, center, toCopy, toRun, bend.parent, line.data, placement);
  }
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
    '.probe { position: absolute; visibility: hidden; transition: all 1ms allow-discrete;'
      + ' border-inline-start-color: red; border-block-start-color: blue; }',
  ].join(' '));
  return sheet;
});

function drop(node: Text, bend: Bend, bends: Map<Text, Bend>): void {
  bend.span.remove();
  bends.delete(node);
  const { parent } = bend;
  unmaskNode(bend.mask, parent, ![...bends.values()].some((other) => other.parent === parent), node.ownerDocument);
}

function lay(bend: BendLine, run: TrackRun, center: Point, toCopy: PointMap, toRun: PointMap, parent: Element, data: string, placement: RunPlacement | undefined): void {
  const font = metricsOf(parent, data);
  const base = toRun({ x: center.x, y: center.y + (font.ascent - font.descent) / 2 });
  const past = placement?.past === 'extend' ? 'extend' : 'follow';
  const anchor = placement === undefined
    ? run.nearest(base, { open: true, about: run.nearest(base).f })
    : baselineStation(run, base, placement, past);
  const d = anchor.f * run.length;
  const at = anchor.side === undefined ? runPlaceAt(run, d, 0, past) : run.at(anchor.f, { open: past === 'follow', side: anchor.side });
  const shift = (base.x - at.point.x) * at.normal.x + (base.y - at.point.y) * at.normal.y;
  const inlineEnd = toRun({ x: center.x + 1, y: center.y });
  const inlineStart = toRun(center);
  const scale = Math.hypot(inlineEnd.x - inlineStart.x, inlineEnd.y - inlineStart.y);
  // The copy's own advance, in its px: it takes the text-transform and letter-spacing the canvas measure misses.
  const along = bend.text.firstChild!;
  if (along.textContent !== data) along.textContent = data;
  const length = typeof bend.text.getComputedTextLength === 'function' ? bend.text.getComputedTextLength() : font.width;
  const reach = (length / 2 + font.ascent * 2) * scale;
  const { path, offset } = textPathOf(run, d, shift, past, toCopy, reach, length / 2);
  bend.along.setAttribute('startOffset', String(offset));
  bend.path.setAttribute('d', path);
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
