/**
 * A small-caps run's lowercase letters sit in `<span data-small-caps>` pieces,
 * uppercased and sized at the scale the canvas draws them with, since a
 * browser's own synthesis uses a fixed factor of its own. A character the canvas
 * draws as other text, or at two sizes, sits in a stand-in showing that text.
 */

import {
  DEFAULT_TEXT_STYLE, graphemeEnds, hasOwnSmallCaps, resolveRunFace, smallCapsScaleFor, smallCapsText, transformRunTexts, SMALL_CAPS_SCALE,
  type FontVariantCaps, type ResolvedTextStyle, type TextTransform,
} from '@weasel-js/text';
import type { ScreenLength } from '@weasel-js/paint';
import { appendOverlayText } from '../domText/overlayBreaks';
import { BREAK_ATTR, SHOWS_ATTR, walkOverlayNodes } from '../domText/overlayLines';
import { docOf, isHtmlElement, isText } from '../ownDocument';
import { endsInHolder } from '../domText/overlayHolder';
import { appendHung, HANG_ATTR, hungSpans, isHangPiece } from './overlayHang';
import { cssFontVariant, cssTextTransform, EMPTY_STYLE, isSmallCapsPiece, styleStateFromElement, toRun, type StyleState } from '../domText/runStyle';

/** What a run inherits from its node as the overlay writes it: small caps, the face and transform that decide their
 *  pieces, its script, and the font size its rise is a share of, which may be a `{ px }` one as authored. */
export type OverlayRunBase = Pick<
  ResolvedTextStyle, 'fontFamily' | 'fontWeight' | 'fontStyle' | 'textTransform' | 'fontVariantCaps' | 'lang' | 'script'
> & { fontSize: ScreenLength };

/** The custom property carrying a small-caps run's scale down to its pieces. */
export const SMALL_CAPS_SCALE_PROPERTY = '--weasel-small-caps';

/** The end of `before` from its last white space on: all that decides a word start or a final sigma at the text
 *  after it, so each run reads a bounded prefix rather than the whole overlay's. */
function wordContext(before: string): string {
  let i = before.length;
  while (i > 0 && !/\s/u.test(before[i - 1])) i--;
  return before.slice(Math.max(0, i - 1));
}

/** Text drawn at one size: full, or small. */
type Sized = { text: string; small: boolean };

/** A stretch of a run's source text as the overlay writes it: plain or small-caps text the browser sets as the canvas
 *  draws it, or a cluster it would set otherwise, with what the canvas draws for it. */
type Piece = Sized | { source: string; shows: Sized[] };

/** A run's source text cut where small caps changes size, per `smallCapsText`
 *  over the text as `transform` draws it. `before` is the overlay's text ahead
 *  of the run, which decides whether `capitalize` finds a word starting at it. A cluster the canvas draws at two
 *  sizes, or whose small capitals are not what uppercasing it gives, is a stand-in. */
function smallCapsPieces(text: string, transform: TextTransform, lang: string | undefined, before: string): Piece[] {
  const [, shown] = transformRunTexts([wordContext(before), text], ['none', transform], [lang, lang]);
  const caps = smallCapsText(shown.text, shown.srcMap, lang);
  /** What the canvas draws for each source character, by the character it starts at. */
  const drawn = new Map<number, Sized[]>();
  for (let i = 0; i < caps.text.length; i++) {
    const src = caps.srcMap ? caps.srcMap.starts[i] : i;
    const small = caps.small?.[i] ?? false;
    const list = drawn.get(src) ?? [];
    const last = list[list.length - 1];
    if (last && last.small === small) last.text += caps.text[i];
    else list.push({ text: caps.text[i], small });
    drawn.set(src, list);
  }
  const out: Piece[] = [];
  let at = 0;
  for (const end of graphemeEnds(text)) {
    const cluster = text.slice(at, end);
    const shows: Sized[] = [];
    for (let i = at; i < end; i++) {
      for (const d of drawn.get(i) ?? []) {
        const last = shows[shows.length - 1];
        if (last && last.small === d.small) last.text += d.text;
        else shows.push({ ...d });
      }
    }
    // A cluster is sized whole by its first character, so a combining mark stays with the letter it sits on.
    const small = shows[0]?.small ?? false;
    const expands = shows.length > 1
      || (small && shows[0].text !== transformRunTexts([cluster], ['uppercase'], [lang])[0].text);
    const last = out[out.length - 1];
    if (expands) out.push({ source: cluster, shows });
    else if (last && 'small' in last && last.small === small) last.text += cluster;
    else out.push({ text: cluster, small });
    at = end;
  }
  return out;
}

/** A small-caps piece holding `text`. */
function smallPiece(doc: Document, text: string): HTMLElement {
  const piece = doc.createElement('span');
  piece.setAttribute('data-small-caps', '');
  piece.style.fontSize = `calc(var(${SMALL_CAPS_SCALE_PROPERTY}, ${SMALL_CAPS_SCALE}) * 1em)`;
  piece.style.textTransform = 'uppercase';
  piece.textContent = text;
  return piece;
}

/** A stand-in showing `shows` for `source`: the source hidden first, which is all the overlay reads of it. */
function shownStandIn(doc: Document, source: string, shows: readonly Sized[]): HTMLElement {
  const stand = doc.createElement('span');
  stand.setAttribute(SHOWS_ATTR, '');
  stand.contentEditable = 'false';
  const held = doc.createElement('span');
  held.hidden = true;
  held.textContent = source;
  stand.append(held, ...shows.map((s) => (s.small ? smallPiece(doc, s.text) : s.text)));
  return stand;
}

/** Append `text` to `span`, its small-caps letters in pieces. */
export function writeSmallCaps(
  span: Node, text: string, transform: TextTransform, lang: string | undefined, before: string, next: number,
): void {
  const doc = docOf(span);
  const pieces = smallCapsPieces(text, transform, lang, before);
  for (const [i, p] of pieces.entries()) {
    if ('source' in p) span.appendChild(shownStandIn(doc, p.source, p.shows));
    else if (p.small) span.appendChild(smallPiece(doc, p.text));
    else {
      const after = pieces[i + 1];
      appendOverlayText(span, p.text, after ? ('source' in after ? after.source : after.text).charCodeAt(0) : next);
    }
  }
}

/** Whether a run's child holds only text: a text node, a `<br>`, a small-caps piece, a hang piece, a shown stand-in,
 *  or a break stand-in holding no element but a `<br>`. One an edit put styled text in is walked as any other element is, keeping
 *  that style. */
function isFlat(n: ChildNode): boolean {
  if (isText(n)) return true;
  if (!isHtmlElement(n)) return false;
  if (n.tagName === 'BR' || n.hasAttribute(SHOWS_ATTR)) return true;
  if (n.hasAttribute(BREAK_ATTR)) return Array.from(n.children).every((c) => c.tagName === 'BR');
  return isSmallCapsPiece(n) || isHangPiece(n);
}

/** An overlay's source text, and where each text node and each `<br>` that reads as a line feed sits in it. */
interface SourceMap { text: string; at: ReadonlyMap<Node, { start: number; end: number }> }

function mapSource(parent: Element): SourceMap {
  const at = new Map<Node, { start: number; end: number }>();
  let text = '';
  const add = (source: string, node: Node | null): void => {
    if (node) at.set(node, { start: text.length, end: text.length + source.length });
    text += source;
  };
  walkOverlayNodes(parent.childNodes, {
    text: (node, source) => add(source, node),
    lineBreak: (br) => add('\n', 'br' in br ? br.br : null),
  });
  return { text, at };
}

/** The stretch of the source text `nodes`, siblings in a row, read as; `null` where they read as nothing. */
function sourceRange(nodes: Iterable<Node>, map: SourceMap): { start: number; end: number } | null {
  let range: { start: number; end: number } | null = null;
  const visit = (n: Node): void => {
    const own = map.at.get(n);
    if (own) range = { start: (range ?? own).start, end: own.end };
    n.childNodes.forEach(visit);
  };
  for (const n of nodes) visit(n);
  return range;
}

/** What `nodes` show, piece by piece: plain text run together, and each small-caps piece and break stand-in as
 *  written, so a stand-in that should be another, or holds what an edit typed, reads apart from the one wanted. A
 *  `<br>` shows the line feed it reads as in `map`, if any. */
function shapeOf(nodes: Iterable<ChildNode>, map: SourceMap): string[] {
  const out: string[] = [];
  let plain = '';
  for (const n of nodes) {
    const el = isHtmlElement(n) && n.tagName !== 'BR' ? n : null;
    if (!el) { plain += isText(n) ? n.data : map.at.has(n) ? '\n' : ''; continue; }
    if (plain) out.push(`t${plain}`);
    plain = '';
    out.push(
      el.hasAttribute(BREAK_ATTR) ? `b${el.getAttribute(BREAK_ATTR)}:${el.innerHTML}`
        : isHangPiece(el) ? `h${el.getAttribute(HANG_ATTR)}:${el.innerHTML}`
          : `s${el.innerHTML}`,
    );
  }
  if (plain) out.push(`t${plain}`);
  return out;
}

/**
 * Put every run span's small-caps pieces, hang pieces and break stand-ins back where its text now needs them.
 * Returns whether anything was rewritten, which moves the DOM selection: the
 * caller restores it by character offset. `base` is the node's style, whose
 * face a run naming none of its own is set in.
 */
export function normalizeSmallCaps(parent: HTMLElement, base: OverlayRunBase = DEFAULT_TEXT_STYLE): boolean {
  const doc = docOf(parent);
  let changed = false;
  const map = mapSource(parent);
  // The caret holder follows no CR as the LF of a CRLF: it is written apart, and the text before it ends there.
  const source = endsInHolder(parent, map.text) ? map.text.slice(0, -1) : map.text;
  const hung = hungSpans(source);
  /** Rewrite `nodes`, a stretch of text-only children, as the pieces its face and caps need: in a run span of its
   *  own when they sit outside one. */
  const normalizeText = (
    nodes: readonly ChildNode[], v: FontVariantCaps, t: TextTransform, lang: string | undefined,
    own: StyleState, inRun = true,
  ): void => {
    const { start, end } = sourceRange(nodes, map) ?? { start: 0, end: 0 };
    const text = map.text.slice(start, end);
    const face = resolveRunFace(toRun(text, own), base);
    const synth = v === 'small-caps' && !hasOwnSmallCaps(face.fontFamily, face.fontWeight, face.fontStyle);
    const holds = end > source.length;
    const shown = holds ? text.slice(0, -1) : text;
    let scratch = doc.createElement('span');
    appendHung(scratch, shown, start, hung, (into, stretch, at) => {
      const after = source.charCodeAt(at + stretch.length);
      if (synth) writeSmallCaps(into, stretch, t, lang, map.text.slice(0, at), after);
      else appendOverlayText(into, stretch, after);
    });
    if (holds) scratch.append('\n');
    if (synth) {
      let run = nodes[0].parentElement!;
      if (!inRun) {
        run = doc.createElement('span');
        run.setAttribute('data-run', '');
        run.append(...scratch.childNodes);
        scratch = doc.createElement('span');
        scratch.append(run);
      }
      // On the element the pieces sit in, since one nested in a run can be set in another face than the run's.
      const scale = String(smallCapsScaleFor(face.fontFamily, face.fontWeight, face.fontStyle));
      if (run.style.getPropertyValue(SMALL_CAPS_SCALE_PROPERTY) !== scale) run.style.setProperty(SMALL_CAPS_SCALE_PROPERTY, scale);
    }
    if (shapeOf(nodes, map).join('\0') !== shapeOf(scratch.childNodes, map).join('\0')) {
      nodes[0].before(...scratch.childNodes);
      for (const n of nodes) n.remove();
      changed = true;
    }
  };
  /** A run span, or an element the browser nested in one: its text in pieces, each nested element by its own style. */
  const normalizeRun = (
    el: HTMLElement, v: FontVariantCaps, t: TextTransform, lang: string | undefined, own: StyleState,
  ): void => {
    for (const piece of Array.from(el.children)) {
      if (isHtmlElement(piece) && (isSmallCapsPiece(piece) || isHangPiece(piece)) && piece.children.length > 0) {
        piece.replaceWith(...piece.childNodes);
        changed = true;
      }
    }
    let flat: ChildNode[] = [];
    for (const n of Array.from(el.childNodes)) {
      if (isFlat(n)) { flat.push(n); continue; }
      if (flat.length > 0) normalizeText(flat, v, t, lang, own);
      flat = [];
      if (isHtmlElement(n)) visit(n, v, t, lang, own, true);
    }
    if (flat.length > 0) normalizeText(flat, v, t, lang, own);
  };
  const visit = (
    el: HTMLElement, variant: FontVariantCaps, transform: TextTransform, inherited: string | undefined,
    state: StyleState, inRun = false,
  ): void => {
    const v = cssFontVariant(el) ?? variant;
    const t = cssTextTransform(el) ?? transform;
    const lang = el.hasAttribute('lang') ? el.lang || undefined : inherited;
    const own = el === parent ? state : styleStateFromElement(el, state);
    if (inRun || el.hasAttribute('data-run')) {
      normalizeRun(el, v, t, lang, own);
      return;
    }
    // Text a browser left outside any run span, set as the node's own style sets it.
    let flat: ChildNode[] = [];
    for (const n of Array.from(el.childNodes)) {
      if (isFlat(n)) { flat.push(n); continue; }
      if (flat.length > 0) normalizeText(flat, v, t, lang, own, false);
      flat = [];
      if (isHtmlElement(n)) visit(n, v, t, lang, own);
    }
    if (flat.length > 0) normalizeText(flat, v, t, lang, own, false);
  };
  visit(parent, 'normal', 'none', undefined, EMPTY_STYLE);
  return changed;
}
