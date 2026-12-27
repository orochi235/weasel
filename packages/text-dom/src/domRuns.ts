/**
 * DOM ↔ `StyledRun[]` serializers for the contenteditable overlay: a flat
 * sequence of `<span data-run>` elements, one per run, with hard breaks in
 * stand-ins (`overlayBreaks.ts`), small-caps letters in pieces
 * (`overlaySmallCaps.ts`), and the white space a line ends in hung (`overlayHang.ts`).
 */

import { isSolidPaint, paintChipColor, resolveFill, tryParseColor, type Fill, type Paint, type ScreenLength } from '@weasel-js/paint';
import { DEFAULT_TEXT_STYLE, hasOwnSmallCaps, rejoinSplitPairs, resolveRunFace, smallCapsScaleFor, type StyledRun } from '@weasel-js/text';
import { cssFontFamily } from '@weasel-js/font';
import { deepEqual } from '@weasel-js/registry';
import {
  EMPTY_STYLE, FACE_ATTR, FILL_ATTR, FONT_SCALE_ATTR, FONT_SIZE_ATTR, FONT_SIZE_PX_ATTR, LETTER_SPACING_ATTR, LETTER_SPACING_PX_ATTR, ROTATE_ATTR, STROKE_ATTR, styleEquals,
  styleStateFromElement, toRun, type StyleState,
} from './runStyle';
import { BOLD_ATTR } from './runEmphasis';
import { nodeEms, writeRise } from './runSizeCss';

import { appendOverlayText } from './overlayBreaks';
import { walkOverlayNodes } from './overlayLines';
import { docOf } from './ownDocument';
import { endsInHolder } from './overlayHolder';
import { appendHung, hungSpans } from './overlayHang';
import { SMALL_CAPS_SCALE_PROPERTY, writeSmallCaps, type OverlayRunBase } from './overlaySmallCaps';

export { charOffsetToDomPosition, domPositionToCharOffset } from './domOffsets';
export { appendOverlayText, sourceText } from './overlayBreaks';
export { normalizeSmallCaps, SMALL_CAPS_SCALE_PROPERTY, type OverlayRunBase } from './overlaySmallCaps';

/** A solid paint's color as CSS, its opacity folded into the alpha as the canvas folds it. */
export function solidColor(p: Paint | null | undefined): string | null {
  if (!p || !isSolidPaint(p)) return null;
  const opacity = p.opacity ?? 1;
  if (opacity >= 1) return p.color;
  const rgba = tryParseColor(p.color);
  if (rgba === null) return paintChipColor(p) ?? null;
  const [r, g, b] = rgba.slice(0, 3).map((c) => Math.round(c * 255));
  return `rgba(${r}, ${g}, ${b}, ${Number((rgba[3] * Math.max(0, opacity)).toFixed(4))})`;
}

/** Walk an overlay tree and emit a coalesced `StyledRun[]`. */
export function domToRuns(parent: HTMLElement): StyledRun[] {
  const fragments: Array<{ text: string; style: StyleState }> = [];
  const styles: StyleState[] = [EMPTY_STYLE];
  /** The style each element sits in, which a line break at its edge takes. */
  const around = new Map<Element, StyleState>();
  walkOverlayNodes(parent.childNodes, {
    enter(el) {
      const outer = styles[styles.length - 1];
      around.set(el, outer);
      styles.push(styleStateFromElement(el, outer));
    },
    leave() { styles.pop(); },
    text(_node, source) { fragments.push({ text: source, style: styles[styles.length - 1] }); },
    lineBreak(at) { fragments.push({ text: '\n', style: around.get('br' in at ? at.br : at.block) ?? EMPTY_STYLE }); },
  });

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
  authored: readonly StyledRun[],
  parent: HTMLElement,
  base: OverlayRunBase = DEFAULT_TEXT_STYLE,
): void {
  // Runs read back from an open edit's overlay can end in its caret holder.
  writeRuns(authored, parent, base, endsInHolder(parent, authored.map((r) => r.text).join('')));
}

/** `runsToDom`, for a writer that knows whether the runs end in a caret holder. One that read them through the
 *  overlay's `CaretHolder` has none in them, and adds it back with `wrote`. */
export function writeRuns(
  authored: readonly StyledRun[], parent: HTMLElement, base: OverlayRunBase, held = false,
): void {
  const runs = rejoinSplitPairs(authored);
  parent.replaceChildren();
  let before = '';
  const all = runs.map((r) => r.text).join('');
  // The caret holder follows no CR as the LF of a CRLF: it is written apart, and the text before it ends there.
  const source = held ? all.slice(0, -1) : all;
  const hung = hungSpans(source);
  for (const run of runs) {
    const span = docOf(parent).createElement('span');
    span.setAttribute('data-run', '');
    // An empty run after the holder's holds nothing of it.
    const holds = run.text !== '' && before.length + run.text.length > source.length;
    const text = holds ? run.text.slice(0, -1) : run.text;
    const face = resolveRunFace(run, base);
    const synth = (run.fontVariantCaps ?? base.fontVariantCaps) === 'small-caps'
      && !hasOwnSmallCaps(face.fontFamily, face.fontWeight, face.fontStyle);
    if (synth) span.style.setProperty(SMALL_CAPS_SCALE_PROPERTY, String(smallCapsScaleFor(face.fontFamily, face.fontWeight, face.fontStyle)));
    appendHung(span, text, before.length, hung, (into, stretch, at) => {
      const next = source.charCodeAt(at + stretch.length);
      if (synth) writeSmallCaps(into, stretch, run.textTransform ?? base.textTransform, run.lang ?? base.lang, all.slice(0, at), next);
      else appendOverlayText(into, stretch, next);
    });
    if (holds) span.append('\n');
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
    // An absolute size wins over a relative one, as it does in `resolveRuns`, and a relative one scales the node's.
    if (run.fontSize != null) setLength(span, 'fontSize', [FONT_SIZE_ATTR, FONT_SIZE_PX_ATTR], run.fontSize);
    else if (run.fontScale != null) span.style.fontSize = nodeEms(run.fontScale);
    if (run.fontScale != null) span.setAttribute(FONT_SCALE_ATTR, String(run.fontScale));
    writeFace(span, run, face, base);
    const fill = resolveFill(run.fill);
    const color = solidColor(fill?.paint);
    if (color != null) span.style.color = color;
    // The CSS color carries the fill only where `domToRuns` reads it back as the very same one: it drops an
    // opacity, respells `#f00` as `rgb(255, 0, 0)`, and refuses a color it cannot parse.
    const shown: Fill = { paint: { kind: 'solid', color: span.style.color } };
    if (run.fill !== undefined && !deepEqual(run.fill, shown, { undefinedAsAbsent: true })) {
      span.setAttribute(FILL_ATTR, JSON.stringify(run.fill));
    }
    // Black, as an unfilled node edits in: no CSS color leaves it legible.
    if (run.fill !== undefined && fill === null) span.style.color = '#000';
    if (run.stroke !== undefined) span.setAttribute(STROKE_ATTR, JSON.stringify(run.stroke));
    if (run.rotate != null) span.setAttribute(ROTATE_ATTR, String(run.rotate));
    if (run.lang !== undefined) span.lang = run.lang;
    // Decoration goes on the span as an inline style rather than `<u>`/`<s>`
    // wrappers: one representation for `domToRuns` to unwrap, and one element
    // per run so the caret-offset walkers stay flat.
    const decorations: string[] = [];
    if (run.underline) decorations.push('underline');
    if (run.strikethrough) decorations.push('line-through');
    if (run.overline) decorations.push('overline');
    if (decorations.length > 0) span.style.textDecoration = decorations.join(' ');
    writeRise(span, run, face, base.script);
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

/**
 * A run's face as CSS: the family it names, or else the face the canvas draws its weight and style in where that is
 * not the node's, as a substitute for a style the node's family lacks can be. That one is presentation only, which
 * `FACE_ATTR` tells `domToRuns`.
 */
function writeFace(span: HTMLElement, run: StyledRun, face: ReturnType<typeof resolveRunFace>, base: OverlayRunBase): void {
  if (run.fontFamily != null) {
    span.style.fontFamily = cssFontFamily(run.fontFamily, face.fontWeight, face.fontStyle);
    span.setAttribute('data-font-family', run.fontFamily);
    return;
  }
  const css = cssFontFamily(face.fontFamily, face.fontWeight, face.fontStyle);
  const node = resolveRunFace({ text: '' }, base);
  if (css === cssFontFamily(node.fontFamily, node.fontWeight, node.fontStyle)) return;
  span.style.fontFamily = css;
  span.setAttribute(FACE_ATTR, '');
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
