/**
 * A small-caps run's lowercase letters sit in `<span data-small-caps>` pieces,
 * uppercased and sized at the scale the canvas draws them with, since a
 * browser's own synthesis uses a fixed factor of its own.
 */

import {
  DEFAULT_TEXT_STYLE, hasOwnSmallCaps, resolveRunFace, smallCapsText, transformRunTexts, SMALL_CAPS_SCALE,
  type FontVariantCaps, type ResolvedTextStyle, type TextTransform,
} from '@weasel-js/text';
import { BLOCK_TAGS } from './domOffsets';
import { appendOverlayText, BREAK_ATTR, restoreBreak, sourceText } from './overlayBreaks';
import { cssFontVariant, EMPTY_STYLE, isSmallCapsPiece, styleStateFromElement, toRun, TRANSFORMS, type StyleState } from './runStyle';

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
export function writeSmallCaps(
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
