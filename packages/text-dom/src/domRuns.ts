/**
 * DOM ↔ `StyledRun[]` serializers for the contenteditable overlay: a flat
 * sequence of `<span data-run>` elements, one per run, with hard breaks in
 * stand-ins (`overlayBreaks.ts`) and small-caps letters in pieces
 * (`overlaySmallCaps.ts`).
 */

import { isSolidPaint, type Fill, type Paint, type ScreenLength } from '@weasel-js/paint';
import { DEFAULT_TEXT_STYLE, hasOwnSmallCaps, resolveRunFace, smallCapsScaleFor, type StyledRun } from '@weasel-js/text';
import { cssFontFamily } from '@weasel-js/font';
import { deepEqual } from '@weasel-js/registry';
import { BLOCK_TAGS } from './domOffsets';
import {
  BOLD_ATTR, EMPTY_STYLE, FILL_ATTR, FONT_SCALE_ATTR, fontScalePercent, FONT_SIZE_ATTR, FONT_SIZE_PX_ATTR, LETTER_SPACING_ATTR, LETTER_SPACING_PX_ATTR, ROTATE_ATTR, STROKE_ATTR, styleEquals,
  styleStateFromElement, toRun, writeRise, type StyleState,
} from './runStyle';

import { appendOverlayText, BREAK_ATTR, restoreBreak } from './overlayBreaks';
import { SMALL_CAPS_SCALE_PROPERTY, writeSmallCaps, type OverlayRunBase } from './overlaySmallCaps';

export { charOffsetToDomPosition, domPositionToCharOffset } from './domOffsets';
export { appendOverlayText, sourceText } from './overlayBreaks';
export { normalizeSmallCaps, SMALL_CAPS_SCALE_PROPERTY, type OverlayRunBase } from './overlaySmallCaps';

function solidColor(p: Paint | null | undefined): string | null {
  if (!p) return null;
  if (isSolidPaint(p)) return p.color;
  return null;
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
    writeRise(span, run, face);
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
