/** What a pasted element's tag and own styles say about how its contents read as text. */

import { getOwn } from '@weasel-js/registry';
import { isForeignRoot, isSvgElement, ownCss } from '../domText/ownCss';
import { isHtmlElement } from '../ownDocument';
import { foreignBox, showsFirstChild } from './pasteForeign';

/** Elements whose contents are not text a reader sees, whatever their style. */
const UNSEEN: ReadonlySet<string> = new Set([
  'HEAD', 'IFRAME', 'NOSCRIPT', 'OBJECT', 'SCRIPT', 'STYLE', 'TEMPLATE', 'TITLE',
]);

/**
 * What box an element's display gives it, as far as text goes: none, its children's alone, one in a line, one on lines
 * of its own, or a table's row or cell.
 */
export type Box = 'none' | 'contents' | 'inline' | 'block' | 'row' | 'cell';

/** The boxes browsers give elements by tag, where it is not `inline`. */
const TAG_BOXES: Readonly<Record<string, Box>> = {
  ...boxes('none', 'AREA BASE COL COLGROUP DATALIST LINK META NOEMBED NOFRAMES PARAM RP'),
  ...boxes('contents', 'SLOT'),
  ...boxes('block', 'ADDRESS ARTICLE ASIDE BLOCKQUOTE BODY CAPTION CENTER DD DETAILS DIALOG DIR DIV DL DT FIELDSET '
    + 'FIGCAPTION FIGURE FOOTER FORM H1 H2 H3 H4 H5 H6 HEADER HGROUP HR LEGEND LI LISTING MAIN MENU NAV OL OPTGROUP '
    + 'OPTION P PLAINTEXT PRE SEARCH SECTION SUMMARY TABLE TBODY TFOOT THEAD UL XMP'),
  ...boxes('row', 'TR'),
  ...boxes('cell', 'TD TH'),
};

/** The boxes `display` keywords give. Of a value in several words, the one naming its outer display decides. */
const DISPLAY_BOXES: Readonly<Record<string, Box>> = {
  ...boxes('none', 'none table-column table-column-group'),
  ...boxes('contents', 'contents'),
  // `display` is not inherited, so `unset` is `initial`, which is `inline`.
  ...boxes('inline', 'initial unset inline inline-block inline-flex inline-grid inline-table math ruby ruby-base '
    + 'ruby-base-container ruby-text ruby-text-container run-in -webkit-inline-box -webkit-inline-flex'),
  ...boxes('block', 'block flex flow flow-root grid list-item table table-caption table-footer-group '
    + 'table-header-group table-row-group -webkit-box -webkit-flex'),
  ...boxes('row', 'table-row'),
  ...boxes('cell', 'table-cell'),
};

function boxes(box: Box, names: string): Record<string, Box> {
  return Object.fromEntries(names.split(' ').map((name) => [name, box]));
}

const displayWords = (el: Element): string[] => ownCss(el, 'display').split(/\s+/);

/** The box `el` gets: by its own `display`, or else none where it is hidden, or else as its tag does. The markup is
 *  parsed apart from any page, so there is no computed style to ask. */
export function boxOf(el: Element): Box {
  if (UNSEEN.has(el.tagName)) return 'none';
  const words = displayWords(el);
  // Inside a drawing or a formula, `display` can only take a box away.
  if (!isHtmlElement(el) && !isForeignRoot(el)) return words[0] === 'none' ? 'none' : foreignBox(el);
  if (words[0] === 'inherit') return el.parentElement ? boxOf(el.parentElement) : 'inline';
  const own = getOwn(DISPLAY_BOXES, words.find((w) => w === 'inline' || w === 'block') ?? words[0]!);
  // `until-found` hides a box's contents rather than the box, so giving it a display does not show them.
  const hides = own === 'block' && el.getAttribute('hidden')?.toLowerCase() === 'until-found';
  if (own !== undefined && !hides) return own;
  if (!isHtmlElement(el)) return foreignBox(el);
  if (el.hasAttribute('hidden') || (el.tagName === 'DIALOG' && !el.hasAttribute('open'))) return 'none';
  return getOwn(TAG_BOXES, el.tagName) ?? 'inline';
}

/** Inner displays that make an inline-level box atomic. */
const ATOMIC_INNER: ReadonlySet<string> = new Set(['flow-root', 'flex', 'grid', 'table']);

/** Whether the lines an ancestor of `el` draws stop at it: CSS Text Decoration carries them into no floating or
 *  absolutely positioned box, nor into an atomic inline one. */
export function stopsDecoration(el: Element): boolean {
  if (!isHtmlElement(el) && !isForeignRoot(el)) return false;
  if (isSvgElement(el) || ['absolute', 'fixed'].includes(ownCss(el, 'position'))) return true;
  if (['left', 'right', 'inline-start', 'inline-end'].includes(ownCss(el, 'float'))) return true;
  return stopsAsDisplayed(el);
}

function stopsAsDisplayed(el: Element): boolean {
  const words = displayWords(el);
  if (words[0] === 'inherit') return el.parentElement !== null && stopsAsDisplayed(el.parentElement);
  // A browser makes a button's inline box an inline block, and a formula's is atomic too.
  if (el.tagName === 'BUTTON' || !isHtmlElement(el)) return boxOf(el) === 'inline';
  return words.some((w) => /^(-webkit-)?inline-/.test(w)) || (words.includes('inline') && words.some((w) => ATOMIC_INNER.has(w)));
}

/** How a text node's white space reaches the runs: collapsed, collapsed but for its line breaks, kept but for its
 *  line breaks, or kept whole. */
export type SpaceMode = 'collapse' | 'breaks' | 'spaces' | 'keep';

const SPACE_MODES: Readonly<Record<string, SpaceMode>> = {
  normal: 'collapse', nowrap: 'collapse', collapse: 'collapse',
  'pre-line': 'breaks', 'preserve-breaks': 'breaks',
  'preserve-spaces': 'spaces',
  pre: 'keep', 'pre-wrap': 'keep', 'break-spaces': 'keep', preserve: 'keep',
};

/** How `el` treats its white space, given how its parent does. */
export function spaceMode(el: Element, inherited: SpaceMode): SpaceMode {
  const ws = ownCss(el, 'white-space-collapse') || ownCss(el, 'white-space');
  // `initial` is `normal`; `revert` goes back to the tag's own default.
  if (ws === 'initial') return 'collapse';
  if (ws === '' || ws === 'revert' || ws === 'revert-layer') {
    if (isSvgElement(el) && el.getAttribute('xml:space') === 'preserve') return 'spaces';
    return el.tagName === 'PRE' ? 'keep' : inherited;
  }
  for (const token of ws.split(/\s+/)) {
    const mode = getOwn(SPACE_MODES, token);
    if (mode !== undefined) return mode;
  }
  return inherited;
}

/** Whether `el`'s text is drawn, given whether its parent's is. */
export function isVisible(el: Element, inherited: boolean): boolean {
  const visibility = ownCss(el, 'visibility') || (!isHtmlElement(el) && el.localName === 'mphantom' ? 'hidden' : '');
  if (visibility === 'hidden' || visibility === 'collapse') return false;
  return visibility === 'visible' || visibility === 'initial' || inherited;
}

/** The children of `el` a reader sees: a closed `<details>` shows its first `<summary>` alone, and a formula's
 *  alternatives the first of them. */
export function shownChildren(el: Element): Iterable<ChildNode> {
  if (showsFirstChild(el)) return el.firstElementChild ? [el.firstElementChild] : [];
  if (el.tagName !== 'DETAILS' || el.hasAttribute('open')) return el.childNodes;
  const summary = Array.from(el.children).find((child) => child.tagName === 'SUMMARY');
  return summary ? [summary] : [];
}
