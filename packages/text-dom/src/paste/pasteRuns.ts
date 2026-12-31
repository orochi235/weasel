/**
 * Clipboard contents as runs. Pasted markup never reaches the overlay's DOM:
 * it is parsed apart from the page and read here, so whatever an application
 * put on the clipboard arrives as text with line breaks, tabs, and emphasis.
 *
 * Emphasis is all that is kept of its styling: bold, italic, the three rules,
 * and super- and subscript. A browser writes every copied element's computed
 * face, size, and color into the markup, the source page's defaults among
 * them, so those cannot be told from styling someone chose, and the pasted
 * text takes them from where it lands.
 */

import { isHardLineBreak, type StyledRun } from '@weasel-js/text';
import { createPasteCells, type PasteCells } from './pasteCells';
import { boxOf, isVisible, shownChildren, spaceMode, stopsDecoration, type Box, type SpaceMode } from './pasteElements';
import { BREAK_ATTR, restoreBreak } from '../domText/overlayBreaks';
import { SHOWS_ATTR } from '../domText/overlayLines';
import { isElement } from '../ownDocument';
import { drawsText } from './pasteForeign';
import { createPasteWriter, type PasteWriter } from './pasteWriter';
import { inheritedScriptOf } from '../domText/runEmphasis';
import { EMPTY_STYLE, styleStateFromElement, type StyleState } from '../domText/runStyle';

/**
 * The text of `html` as runs. A block opens and closes a line, a table cell
 * follows the one before it after a tab, and white space collapses as a
 * browser collapses it unless the markup says to keep it.
 */
export function htmlToRuns(html: string): StyledRun[] {
  const { body, documentElement: root } = new DOMParser().parseFromString(html, 'text/html');
  const out = createPasteWriter();
  const outer = inheritedFrom(root, { style: EMPTY_STYLE, mode: 'collapse', visible: true, drawn: true });
  // The body's edges are the fragment's, so they end no line.
  if (boxOf(root) !== 'none' && boxOf(body) !== 'none') {
    const inherited = inheritedFrom(body, outer);
    const cells = createPasteCells(out, undefined, inherited.visible);
    visitChildren(out, body, inherited, cells);
    cells.finish();
  }
  return mergedRuns(out.finish());
}

/** What a node takes from the element it is in. */
interface Inherited {
  style: StyleState;
  mode: SpaceMode;
  visible: boolean;
  /** Whether text directly in the element is drawn at all, as it is not between a drawing's shapes. */
  drawn: boolean;
}

/** What the children of `el` take from it, given what it takes from `outer`. */
function inheritedFrom(el: Element, outer: Inherited): Inherited {
  const around = stopsDecoration(el) ? { ...outer.style, underline: false, strikethrough: false, overline: false } : outer.style;
  const style = styleStateFromElement(el, around);
  const script = inheritedScriptOf(el);
  return {
    style: script ? { ...style, script } : style,
    mode: spaceMode(el, outer.mode),
    visible: isVisible(el, outer.visible),
    drawn: drawsText(el, outer.drawn),
  };
}

/** Write the children of `el`, which take `inherited` from it and fall in `cells`. */
function visitChildren(out: PasteWriter, el: Element, inherited: Inherited, cells: PasteCells): void {
  for (const child of shownChildren(el)) {
    if (child.nodeType === Node.TEXT_NODE) {
      if (!inherited.drawn) continue;
      const { data } = child as Text;
      if (cells.between() && /^[ \t\r\n\f]*$/.test(data)) continue;
      cells.enter('inline');
      if (inherited.visible) out.text(toLineFeeds(data), inherited.style, inherited.mode);
    } else if (isElement(child)) {
      const box = boxOf(child);
      if (box === 'none') continue;
      if (box === 'contents') { visitChildren(out, child, inheritedFrom(child, inherited), cells); continue; }
      cells.enter(box);
      visitElement(out, child, box, inherited);
      cells.leave(box);
    }
  }
}

function visitElement(out: PasteWriter, el: Element, box: Box, outer: Inherited): void {
  const inherited = inheritedFrom(el, outer);
  const { visible } = inherited;
  const { style } = outer;
  if (el.tagName === 'BR') {
    // Chrome ends a copied fragment with one that stands for no text. A hidden one is left out, as `innerText` leaves it.
    if (!el.classList.contains('Apple-interchange-newline') && visible) out.lineBreak(style);
    return;
  }
  // The overlay's own stand-in for a hard break the browser would not break at, copied from it.
  const code = el.hasAttribute(BREAK_ATTR) ? parseInt(el.getAttribute(BREAK_ATTR)!, 16) : NaN;
  if (Number.isInteger(code) && code !== 10 && isHardLineBreak(code)) {
    if (visible) out.text(restoreBreak(el), style, 'keep');
    return;
  }
  // The overlay's stand-in for a character the canvas draws as other text: the character, not what it shows.
  if (el.hasAttribute(SHOWS_ATTR)) {
    if (visible) out.text(el.firstChild?.textContent ?? '', style, 'keep');
    return;
  }
  // A box that is not visible ends no line, as `innerText` has it, though what is visible in it still does.
  const ownLines = visible && (box === 'block' || box === 'row');
  if (ownLines) out.boundary();
  const row = box === 'row' ? out.openRow() : undefined;
  const cells = createPasteCells(out, row, visible);
  visitChildren(out, el, inherited, cells);
  cells.finish();
  row?.close();
  if (ownLines) out.boundary();
}

/** `runs` with neighbors alike in what was kept joined, since they differed only in what was not. */
function mergedRuns(runs: readonly StyledRun[]): StyledRun[] {
  const kept = (run: StyledRun): string => JSON.stringify({ ...run, text: '' });
  const merged: StyledRun[] = [];
  for (const run of runs) {
    const last = merged[merged.length - 1];
    if (run.text.length === 0) continue;
    if (last && kept(last) === kept(run)) last.text += run.text;
    else merged.push({ ...run });
  }
  return merged;
}

/**
 * What a paste or a drop carries, as runs: its markup where it has any that
 * holds text, otherwise its plain text.
 */
export function clipboardRuns(data: Pick<DataTransfer, 'getData'>): StyledRun[] {
  const html = data.getData('text/html');
  const fromHtml = html ? htmlToRuns(html) : [];
  if (fromHtml.length > 0) return fromHtml;
  const plain = toLineFeeds(data.getData('text/plain'));
  return plain.length > 0 ? [{ text: plain }] : [];
}

/** Pasted text with each CRLF or lone CR read as the LF a typed break is. */
function toLineFeeds(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}
