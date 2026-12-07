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
import { CELLS, isBlock, isUndisplayed, isVisible, shownChildren, spaceMode, UNSEEN, type SpaceMode } from './pasteElements';
import { BREAK_ATTR, restoreBreak } from './overlayBreaks';
import { createPasteWriter, type PasteWriter } from './pasteWriter';
import { EMPTY_STYLE, styleStateFromElement, type StyleState } from './runStyle';

/**
 * The text of `html` as runs. A block opens and closes a line, a table cell
 * follows the one before it after a tab, and white space collapses as a
 * browser collapses it unless the markup says to keep it.
 */
export function htmlToRuns(html: string): StyledRun[] {
  const body = new DOMParser().parseFromString(html, 'text/html').body;
  const out = createPasteWriter();
  visit(out, body, EMPTY_STYLE, 'collapse', true);
  return mergedRuns(out.finish());
}

function visit(out: PasteWriter, node: Node, style: StyleState, mode: SpaceMode, visible: boolean): void {
  if (node.nodeType === Node.TEXT_NODE) {
    if (visible) out.text(toLineFeeds((node as Text).data), style, mode);
    return;
  }
  if (!(node instanceof HTMLElement) || UNSEEN.has(node.tagName) || isUndisplayed(node)) return;
  if (node.tagName === 'BR') {
    // Chrome ends a copied fragment with one that stands for no text. A hidden one is left out, as `innerText` leaves it.
    if (!node.classList.contains('Apple-interchange-newline') && isVisible(node, visible)) out.lineBreak(style);
    return;
  }
  // The overlay's own stand-in for a hard break the browser would not break at, copied from it.
  const code = node.hasAttribute(BREAK_ATTR) ? parseInt(node.getAttribute(BREAK_ATTR)!, 16) : NaN;
  if (Number.isInteger(code) && code !== 10 && isHardLineBreak(code)) {
    if (visible) out.text(restoreBreak(node), style, 'keep');
    return;
  }
  const block = isBlock(node);
  if (block) out.boundary(node);
  const closeRow = node.tagName === 'TR' ? out.openRow() : undefined;
  if (CELLS.has(node.tagName)) out.openCell(node);
  const next = styleStateFromElement(node, style);
  const childMode = spaceMode(node, mode);
  const childVisible = isVisible(node, visible);
  for (const child of shownChildren(node)) visit(out, child, next, childMode, childVisible);
  closeRow?.();
  if (block) out.boundary(node);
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
export function clipboardRuns(data: DataTransfer): StyledRun[] {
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
