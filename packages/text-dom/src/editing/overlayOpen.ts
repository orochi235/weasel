/** What an edit opening sets up besides the overlay itself: the face loads it waits on, the selection it opens
 *  with, and its `::selection` colors. */
import type { ResolvedTextStyle, StyledRun } from '@weasel-js/text';
import { hasOwnSmallCaps, resolveRunFace, smallCapsText, snapToCodePoints, transformRunTexts } from '@weasel-js/text';
import { cssFontFamily, cssOutlineFaceOutcome } from '@weasel-js/font';
import { parsesAsColor } from '@weasel-js/paint';
import { domToRuns } from '../domText/domRuns';
import { charRangeToDomPositions } from '../domText/domOffsets';
import { docOf, selectionIn, shadowOf } from '../ownDocument';
import { sourceText } from '../domText/overlayLines';
import { editTextLength, selectOffsets } from '../domText/overlaySelection';
import type { TextEditSelection } from '../textEditTypes';

/**
 * The loads the overlay's faces are still waiting on — the node's and each
 * run's, a bold or italic run in the node's family included — or `null` when
 * every one is in hand. A face the browser draws by its own name, from CSS
 * `@font-face`, is waited on through `doc`'s font set, for the characters the
 * overlay draws: after each run's text transform, and in capitals where it
 * synthesizes small caps.
 */
export function holdForFaces(
  style: ResolvedTextStyle, runs: readonly StyledRun[], doc: Document = document, text = '',
): Promise<'loaded' | 'fallback'> | 'fallback' | null {
  const faces = new Map<string, { face: ReturnType<typeof resolveRunFace>; samples: string[] }>();
  const source: readonly StyledRun[] = [{ text: runs.length === 0 ? text : '' }, ...runs];
  // Together, so word starts and a final sigma see across runs.
  const drawn = transformRunTexts(
    source.map((r) => r.text), source.map((r) => r.textTransform ?? style.textTransform), source.map((r) => r.lang ?? style.lang),
  );
  source.forEach((r, i) => {
    const face = resolveRunFace(r, style);
    const synthCaps = (r.fontVariantCaps ?? style.fontVariantCaps) === 'small-caps'
      && !hasOwnSmallCaps(face.fontFamily, face.fontWeight, face.fontStyle);
    const sample = synthCaps ? smallCapsText(drawn[i]!.text, undefined, r.lang ?? style.lang).text : drawn[i]!.text;
    const key = JSON.stringify([face.fontFamily, face.fontWeight, face.fontStyle]);
    const entry = faces.get(key);
    if (entry) entry.samples.push(sample);
    else faces.set(key, { face, samples: [sample] });
  });
  const pending: Promise<'loaded' | 'fallback'>[] = [];
  let failed = false;
  for (const { face, samples } of faces.values()) {
    const outcome = cssOutlineFaceOutcome(face.fontFamily, face.fontWeight, face.fontStyle, doc)
      ?? cssFaceLoading(doc, face, samples.join(''));
    if (outcome === 'fallback') failed = true;
    else if (outcome !== null && outcome !== 'loaded') pending.push(outcome);
  }
  if (failed) return 'fallback';
  return pending.length === 0 ? null : Promise.all(pending)
    .then((outcomes) => outcomes.includes('fallback') ? 'fallback' : 'loaded');
}

/** The load of a face `doc`'s CSS defines and has not loaded yet, or `null`. */
function cssFaceLoading(doc: Document, face: ReturnType<typeof resolveRunFace>, sample: string): Promise<'loaded' | 'fallback'> | 'fallback' | null {
  const fonts = doc.fonts as FontFaceSet | undefined;
  if (!fonts) return null;
  const font = `${face.fontStyle} ${face.fontWeight} 16px ${cssFontFamily(face.fontFamily, face.fontWeight, face.fontStyle, doc)}`;
  try {
    if (fonts.check(font, sample)) return null;
    return fonts.load(font, sample).then(() => 'loaded', () => 'fallback');
  } catch {
    return 'fallback';
  }
}

/** The selection an edit opens with: the whole text, a caret at its end, a
 *  caret `caret` characters in, clamped to the text and ahead of a surrogate
 *  pair it falls inside, or the range given. */
export function openingRange(overlay: HTMLElement, caret: number | 'all' | 'end' | TextEditSelection): Range {
  const range = docOf(overlay).createRange();
  const limit = editTextLength(overlay);
  if (caret === 'all') {
    range.selectNodeContents(overlay);
    if (limit < sourceText(overlay).length) {
      const [, last] = charRangeToDomPositions(overlay, 0, limit);
      range.setEnd(last.node, last.offset);
    }
    return range;
  }
  const [start, end] = caret === 'end' ? [limit, limit]
    : typeof caret === 'object' ? [Math.min(caret.start, limit), Math.min(caret.end, limit)]
    : snapToCodePoints(domToRuns(overlay), Math.min(caret, limit), Math.min(caret, limit));
  const [a, b] = charRangeToDomPositions(overlay, start, end);
  range.setStart(a.node, a.offset);
  range.setEnd(b.node, b.offset);
  return range;
}

/** Focus `overlay` and put its selection where `caret` says. */
export function moveCaret(overlay: HTMLElement, caret: number | 'all' | 'end' | TextEditSelection, focus: () => void): void {
  const range = openingRange(overlay, caret);
  // Focus first, then place the caret: focusing an editable host itself
  // moves the selection (jsdom collapses to the start; browsers vary).
  focus();
  if (typeof caret === 'object' && caret.backward) return selectOffsets(overlay, caret);
  const sel = selectionIn(overlay);
  sel?.removeAllRanges();
  sel?.addRange(range);
}

/**
 * Inject a `<style>` element where it reaches `container`, scoped to `overlayClass` so the edit overlay's
 * `::selection` matches the configured colors, or `null` when none are set.
 * A value that is not a CSS color is left out with a warning: it comes from
 * stored document data and is written into a page-wide stylesheet.
 */
export function installSelectionStyle(
  container: HTMLElement,
  overlayClass: string,
  style: ResolvedTextStyle,
): HTMLStyleElement | null {
  const decls: string[] = [];
  const background = selectionColorOf('selectionBackground', style.selectionBackground);
  if (background !== null) decls.push(`background: ${background};`);
  const color = selectionColorOf('selectionColor', style.selectionColor);
  if (color !== null) decls.push(`color: ${color};`);
  if (decls.length === 0) return null;
  const doc = docOf(container);
  const el = doc.createElement('style');
  // A run span's text takes its own `::selection`, not the overlay's, where highlights don't inherit.
  el.textContent = `.${overlayClass}::selection, .${overlayClass} *::selection { ${decls.join(' ')} }`;
  (shadowOf(container) ?? doc.head).appendChild(el);
  return el;
}

function selectionColorOf(key: string, value: string | null | undefined): string | null {
  if (value == null) return null;
  if (parsesAsColor(value)) return value;
  console.warn(`weasel text edit: ${key} ${JSON.stringify(value)} is not a CSS color, so the selection does not use it`);
  return null;
}
