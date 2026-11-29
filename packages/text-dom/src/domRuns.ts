/**
 * DOM ↔ `StyledRun[]` serializers for the contenteditable overlay: a flat
 * sequence of `<span data-run>` elements, one per run. The browser breaks at
 * `\n` and at no other UAX #14 hard break, so each of those is written as a
 * `<span data-break>` holding a `\n` in its place — one character for one,
 * which keeps DOM offsets equal to source offsets.
 *
 * A small-caps run's lowercase letters sit in `<span data-small-caps>` pieces,
 * uppercased and sized at the scale the canvas draws them with, since a
 * browser's own synthesis uses a fixed factor of its own.
 */

import { isSolidPaint, type Fill, type Paint, type ScreenLength } from '@weasel-js/paint';
import {
  DEFAULT_TEXT_STYLE, isHardLineBreak, hasOwnSmallCaps, resolveRunFace, smallCapsScaleFor, smallCapsText, transformRunTexts,
  SMALL_CAPS_SCALE,
  type FontVariantCaps, type ResolvedTextStyle, type StyledRun, type TextTransform,
} from '@weasel-js/text';
import { cssFontFamily } from '@weasel-js/font';
import { deepEqual } from '@weasel-js/registry';
import { BLOCK_TAGS } from './domOffsets';
import {
  BOLD_ATTR, cssFontVariant, EMPTY_STYLE, FILL_ATTR, FONT_SCALE_ATTR, fontScalePercent, FONT_SIZE_ATTR, FONT_SIZE_PX_ATTR, LETTER_SPACING_ATTR, LETTER_SPACING_PX_ATTR, isSmallCapsPiece, ROTATE_ATTR, STROKE_ATTR, styleEquals,
  styleStateFromElement, toRun, TRANSFORMS, type StyleState,
} from './runStyle';

export { charOffsetToDomPosition, domPositionToCharOffset } from './domOffsets';

function solidColor(p: Paint | null | undefined): string | null {
  if (!p) return null;
  if (isSolidPaint(p)) return p.color;
  return null;
}

const BREAK_ATTR = 'data-break';

/** A break stand-in's source text: its hard break, and anything typed into it before or after. */
function restoreBreak(el: Element): string {
  const text = el.textContent ?? '';
  const code = parseInt(el.getAttribute(BREAK_ATTR) ?? '', 16);
  const at = text.indexOf('\n');
  return at >= 0 && Number.isFinite(code) ? text.slice(0, at) + String.fromCharCode(code) + text.slice(at + 1) : text;
}

/**
 * Append `text` to `parent` as the overlay sets it: a hard break the browser
 * would not break at becomes a `<span data-break>` holding a `\n`, carrying
 * the original's code as hex. A CR that opens a CRLF is left as it is — the
 * LF breaks, and the CR draws nothing. `next` is the code unit that follows
 * `text` in the whole content, for a CRLF split across two runs.
 */
export function appendOverlayText(parent: Node, text: string, next = NaN): void {
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 10 || !isHardLineBreak(c) || (c === 13 && (i + 1 < text.length ? text.charCodeAt(i + 1) : next) === 10)) continue;
    if (i > from) parent.appendChild(document.createTextNode(text.slice(from, i)));
    const span = document.createElement('span');
    span.setAttribute(BREAK_ATTR, c.toString(16));
    span.textContent = '\n';
    parent.appendChild(span);
    from = i + 1;
  }
  if (from < text.length) parent.appendChild(document.createTextNode(text.slice(from)));
}

/** Walk an overlay tree and emit a coalesced `StyledRun[]`. */
export function domToRuns(parent: HTMLElement): StyledRun[] {
  const fragments: Array<{ text: string; style: StyleState }> = [];

  function visit(node: Node, style: StyleState): void {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node as Text).data;
      if (text.length > 0) fragments.push({ text, style });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    if (el.tagName === 'BR') {
      fragments.push({ text: '\n', style });
      return;
    }
    if (el.hasAttribute(BREAK_ATTR)) {
      const restored = restoreBreak(el);
      if (restored.length > 0) fragments.push({ text: restored, style });
      return;
    }
    if (BLOCK_TAGS.has(el.tagName) && fragments.length > 0) {
      fragments.push({ text: '\n', style });
    }
    const nextStyle = styleStateFromElement(el, style);
    for (const child of Array.from(el.childNodes)) {
      visit(child, nextStyle);
    }
  }

  for (const child of Array.from(parent.childNodes)) {
    visit(child, EMPTY_STYLE);
  }

  const runs: StyledRun[] = [];
  let i = 0;
  while (i < fragments.length) {
    let j = i + 1;
    while (j < fragments.length && styleEquals(fragments[i].style, fragments[j].style)) {
      j++;
    }
    const merged = fragments.slice(i, j).map((f) => f.text).join('');
    runs.push(toRun(merged, fragments[i].style));
    i = j;
  }
  return runs;
}

/** What a run inherits from its node, for the overlay's small caps: which
 *  runs have it, and the face and transform that decide their pieces. */
export type OverlayRunBase = Pick<
  ResolvedTextStyle, 'fontFamily' | 'fontWeight' | 'fontStyle' | 'textTransform' | 'fontVariantCaps' | 'lang'
>;

/** The custom property carrying a small-caps run's scale down to its pieces. */
export const SMALL_CAPS_SCALE_PROPERTY = '--weasel-small-caps';

/** A run's source text cut where small caps changes size, per `smallCapsText`
 *  over the text as `transform` draws it. `before` is the overlay's text ahead
 *  of the run, which decides whether `capitalize` finds a word starting at it. */
function smallCapsPieces(
  text: string, transform: TextTransform, lang: string | undefined, before: string,
): Array<{ text: string; small: boolean }> {
  const [, shown] = transformRunTexts([before, text], ['none', transform], [lang, lang]);
  const caps = smallCapsText(shown.text, shown.srcMap, lang);
  const small = new Array<boolean>(text.length).fill(false);
  caps.small?.forEach((s, i) => {
    if (s) small[caps.srcMap ? caps.srcMap.starts[i] : i] = true;
  });
  const out: Array<{ text: string; small: boolean }> = [];
  let at = 0;
  for (const ch of text) {
    const last = out[out.length - 1];
    if (last && last.small === small[at]) last.text += ch;
    else out.push({ text: ch, small: small[at] });
    at += ch.length;
  }
  return out;
}

/** Replace `span`'s children with `text`, its small-caps letters in pieces. */
function writeSmallCaps(
  span: HTMLElement, text: string, transform: TextTransform, lang: string | undefined, before: string, next: number,
): void {
  span.replaceChildren();
  const pieces = smallCapsPieces(text, transform, lang, before);
  for (const [i, p] of pieces.entries()) {
    if (!p.small) { appendOverlayText(span, p.text, i + 1 < pieces.length ? pieces[i + 1].text.charCodeAt(0) : next); continue; }
    const piece = document.createElement('span');
    piece.setAttribute('data-small-caps', '');
    piece.style.fontSize = `calc(var(${SMALL_CAPS_SCALE_PROPERTY}, ${SMALL_CAPS_SCALE}) * 1em)`;
    piece.style.textTransform = 'uppercase';
    piece.textContent = p.text;
    span.appendChild(piece);
  }
}

/**
 * Replace `parent`'s children with one `<span data-run>` per run. `base` is
 * the node's style, which a run inheriting small caps is split by.
 */
export function runsToDom(
  runs: readonly StyledRun[],
  parent: HTMLElement,
  base: OverlayRunBase = DEFAULT_TEXT_STYLE,
): void {
  parent.replaceChildren();
  let before = '';
  const all = runs.map((r) => r.text).join('');
  for (const run of runs) {
    const span = document.createElement('span');
    span.setAttribute('data-run', '');
    const next = all.charCodeAt(before.length + run.text.length);
    const face = resolveRunFace(run, base);
    if ((run.fontVariantCaps ?? base.fontVariantCaps) === 'small-caps'
      && !hasOwnSmallCaps(face.fontFamily, face.fontWeight, face.fontStyle)) {
      const scale = smallCapsScaleFor(face.fontFamily, face.fontWeight, face.fontStyle);
      span.style.setProperty(SMALL_CAPS_SCALE_PROPERTY, String(scale));
      writeSmallCaps(span, run.text, run.textTransform ?? base.textTransform, run.lang ?? base.lang, before, next);
    } else {
      appendOverlayText(span, run.text, next);
    }
    before += run.text;
    // CSS as well as the pieces: it is what pasted markup says, and it gives a
    // letter typed outside a piece a small cap until the next normalize.
    if (run.fontVariantCaps != null) span.style.fontVariant = run.fontVariantCaps;
    if (run.fontWeight != null) {
      span.style.fontWeight = String(run.fontWeight);
      span.setAttribute('data-font-weight', String(run.fontWeight));
      if (run.bold) span.setAttribute(BOLD_ATTR, '');
    } else if (run.bold) span.style.fontWeight = '700';
    if (run.italic != null) span.style.fontStyle = run.italic ? 'italic' : 'normal';
    // An absolute size wins over a relative one, as it does in `resolveRuns`.
    if (run.fontSize != null) setLength(span, 'fontSize', [FONT_SIZE_ATTR, FONT_SIZE_PX_ATTR], run.fontSize);
    else if (run.fontScale != null) span.style.fontSize = fontScalePercent(run.fontScale);
    if (run.fontScale != null) span.setAttribute(FONT_SCALE_ATTR, String(run.fontScale));
    if (run.fontFamily != null) {
      span.style.fontFamily = cssFontFamily(run.fontFamily, face.fontWeight, face.fontStyle);
      span.setAttribute('data-font-family', run.fontFamily);
    }
    const color = solidColor(run.fill?.paint);
    if (color != null) span.style.color = color;
    // The CSS color carries the fill only where `domToRuns` reads it back as the very same one: it drops an
    // opacity, respells `#f00` as `rgb(255, 0, 0)`, and refuses a color it cannot parse.
    const shown: Fill = { paint: { kind: 'solid', color: span.style.color } };
    if (run.fill !== undefined && !deepEqual(run.fill, shown, { undefinedAsAbsent: true })) {
      span.setAttribute(FILL_ATTR, JSON.stringify(run.fill));
    }
    // Black, as an unfilled node edits in: no CSS color leaves it legible.
    if (run.fill === null) span.style.color = '#000';
    if (run.stroke !== undefined) span.setAttribute(STROKE_ATTR, JSON.stringify(run.stroke));
    if (run.rotate != null) span.setAttribute(ROTATE_ATTR, String(run.rotate));
    if (run.lang) span.lang = run.lang;
    // Decoration goes on the span as an inline style rather than `<u>`/`<s>`
    // wrappers: one representation for `domToRuns` to unwrap, and one element
    // per run so the caret-offset walkers stay flat.
    const decorations: string[] = [];
    if (run.underline) decorations.push('underline');
    if (run.strikethrough) decorations.push('line-through');
    if (run.overline) decorations.push('overline');
    if (decorations.length > 0) span.style.textDecoration = decorations.join(' ');
    if (run.script != null) span.style.verticalAlign = run.script;
    // No CSS spelling: `vertical-align` takes a length or a percentage of the
    // *line height*, and this is a fraction of the parent's font size.
    if (run.baselineShift != null) {
      span.setAttribute('data-baseline-shift', String(run.baselineShift));
    }
    // World units — the overlay's own node-level tracking is screen-scaled,
    // but a run override is stored as-is so the round-trip is lossless.
    if (run.letterSpacing != null) setLength(span, 'letterSpacing', [LETTER_SPACING_ATTR, LETTER_SPACING_PX_ATTR], run.letterSpacing);
    // CSS draws the transform, so the span's text stays the source and the
    // caret-offset walkers below need no map.
    if (run.textTransform != null) span.style.textTransform = run.textTransform;
    parent.appendChild(span);
  }
}

/** The overlay's screen pixels per world unit, which `placeOverlay` sets. */
export const ZOOM_PROPERTY = '--weasel-zoom';

/** A world length as CSS pixels, or a `{ px }` one divided by the zoom the
 *  overlay is drawn at, and kept whole in the attribute for its kind for `domToRuns`. */
function setLength(
  span: HTMLElement, prop: 'fontSize' | 'letterSpacing', [worldAttr, pxAttr]: [string, string], v: ScreenLength,
): void {
  if (typeof v === 'number') {
    span.style[prop] = `${v}px`;
    span.setAttribute(worldAttr, String(v));
    return;
  }
  span.style[prop] = `calc(${v.px}px / var(${ZOOM_PROPERTY}, 1))`;
  span.setAttribute(pxAttr, String(v.px));
}

/** `el`'s text as `domToRuns` reads it: each break stand-in restored, a `<br>` as a line feed, and a
 *  block after any text, `before` included, opening with one. */
export function sourceText(el: Element, before = ''): string {
  let out = '';
  for (const n of el.childNodes) {
    if (n.nodeType === Node.TEXT_NODE) out += (n as Text).data;
    else if (n instanceof Element && n.tagName === 'BR') out += '\n';
    else if (n instanceof Element && n.hasAttribute(BREAK_ATTR)) out += restoreBreak(n);
    else if (n instanceof Element) {
      if (BLOCK_TAGS.has(n.tagName) && before.length + out.length > 0) out += '\n';
      out += sourceText(n, before + out);
    }
  }
  return out;
}

/** A run's child that holds only text: a text node, a `<br>`, a break stand-in, or a small-caps piece. */
function flatNode(n: ChildNode): string | null {
  if (n.nodeType === Node.TEXT_NODE) return (n as Text).data;
  if (!(n instanceof HTMLElement)) return null;
  if (n.tagName === 'BR') return '\n';
  if (n.hasAttribute(BREAK_ATTR)) return restoreBreak(n);
  return isSmallCapsPiece(n) ? n.textContent ?? '' : null;
}

/** Whether `nodes` are the pieces `want` names. */
function piecesMatch(nodes: readonly ChildNode[], want: ReadonlyArray<{ text: string; small: boolean }>): boolean {
  const have: Array<{ text: string; small: boolean }> = [];
  for (const n of nodes) {
    const text = flatNode(n) ?? '';
    const small = n instanceof HTMLElement && isSmallCapsPiece(n);
    if (text.length === 0) continue;
    const last = have[have.length - 1];
    if (last && last.small === small) last.text += text;
    else have.push({ text, small });
  }
  return want.length === have.length
    && want.every((p, i) => p.text === have[i].text && p.small === have[i].small);
}

/**
 * Put every run span's small-caps pieces back where its text now needs them.
 * Returns whether anything was rewritten, which moves the DOM selection: the
 * caller restores it by character offset. `base` is the node's style, whose
 * face a run naming none of its own is set in.
 */
export function normalizeSmallCaps(parent: HTMLElement, base: OverlayRunBase = DEFAULT_TEXT_STYLE): boolean {
  let changed = false;
  let before = '';
  const all = sourceText(parent);
  /** Rewrite `nodes`, a stretch of `run`'s text-only children, as the pieces its face and caps need. */
  const normalizeText = (
    nodes: readonly ChildNode[], v: FontVariantCaps, t: TextTransform, lang: string | undefined,
    own: StyleState,
  ): void => {
    const text = nodes.map((n) => flatNode(n) ?? '').join('');
    const face = resolveRunFace(toRun(text, own), base);
    const synth = v === 'small-caps' && !hasOwnSmallCaps(face.fontFamily, face.fontWeight, face.fontStyle);
    const want = synth ? smallCapsPieces(text, t, lang, before) : text.length > 0 ? [{ text, small: false }] : [];
    if (!piecesMatch(nodes, want)) {
      const next = all.charCodeAt(before.length + text.length);
      const scratch = document.createElement('span');
      if (synth) writeSmallCaps(scratch, text, t, lang, before, next);
      else appendOverlayText(scratch, text, next);
      nodes[0].before(...scratch.childNodes);
      for (const n of nodes) n.remove();
      changed = true;
    }
    before += text;
  };
  /** A run span, or an element the browser nested in one: its text in pieces, each nested element by its own style. */
  const normalizeRun = (
    el: HTMLElement, v: FontVariantCaps, t: TextTransform, lang: string | undefined, own: StyleState,
  ): void => {
    for (const piece of Array.from(el.children)) {
      if (piece instanceof HTMLElement && isSmallCapsPiece(piece) && piece.children.length > 0) {
        piece.replaceWith(...piece.childNodes);
        changed = true;
      }
    }
    let flat: ChildNode[] = [];
    for (const n of Array.from(el.childNodes)) {
      if (flatNode(n) !== null) { flat.push(n); continue; }
      if (flat.length > 0) normalizeText(flat, v, t, lang, own);
      flat = [];
      if (n instanceof HTMLElement) {
        if (BLOCK_TAGS.has(n.tagName) && before.length > 0) before += '\n';
        visit(n, v, t, lang, own, true);
      }
    }
    if (flat.length > 0) normalizeText(flat, v, t, lang, own);
  };
  const visit = (
    el: HTMLElement, variant: FontVariantCaps, transform: TextTransform, inherited: string | undefined,
    state: StyleState, inRun = false,
  ): void => {
    const v = cssFontVariant(el) ?? variant;
    const tt = el.style.textTransform;
    const t = TRANSFORMS.has(tt) ? (tt as TextTransform) : transform;
    const lang = el.hasAttribute('lang') ? el.lang || undefined : inherited;
    const own = el === parent ? state : styleStateFromElement(el, state);
    if (inRun || el.hasAttribute('data-run')) {
      normalizeRun(el, v, t, lang, own);
      return;
    }
    // Text outside any run span is still text the next run's word may continue.
    for (const n of el.childNodes) {
      if (n.nodeType === Node.TEXT_NODE) before += (n as Text).data;
      else if (n instanceof HTMLElement && n.tagName === 'BR') before += '\n';
      else if (n instanceof HTMLElement && n.hasAttribute(BREAK_ATTR)) before += restoreBreak(n);
      else if (n instanceof HTMLElement) {
        if (BLOCK_TAGS.has(n.tagName) && before.length > 0) before += '\n';
        visit(n, v, t, lang, own);
      }
    }
  };
  visit(parent, 'normal', 'none', undefined, EMPTY_STYLE);
  return changed;
}
