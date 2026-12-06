/** What a pasted element's tag and own styles say about how its contents read as text. */

import { getOwn } from '@weasel-js/registry';

/** Elements whose contents are not text a reader sees, whatever their style. */
export const UNSEEN: ReadonlySet<string> = new Set([
  'HEAD', 'IFRAME', 'NOSCRIPT', 'OBJECT', 'SCRIPT', 'STYLE', 'TEMPLATE', 'TITLE',
]);

/** Elements that start and end on a line of their own. */
const BLOCKS: ReadonlySet<string> = new Set([
  'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'CAPTION', 'DD', 'DETAILS', 'DIV', 'DL', 'DT', 'FIELDSET',
  'FIGCAPTION', 'FIGURE', 'FOOTER', 'FORM', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'HR', 'LI', 'MAIN',
  'NAV', 'OL', 'P', 'PRE', 'SECTION', 'SUMMARY', 'TABLE', 'TR', 'UL',
]);

export const CELLS: ReadonlySet<string> = new Set(['TD', 'TH']);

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
export function spaceMode(el: HTMLElement, inherited: SpaceMode): SpaceMode {
  const collapse = el.style.getPropertyValue('white-space-collapse');
  const ws = (collapse || el.style.getPropertyValue('white-space')).trim().toLowerCase();
  // `initial` is `normal`; `revert` goes back to the tag's own default.
  if (ws === 'initial') return 'collapse';
  if (ws === '' || ws === 'revert' || ws === 'revert-layer') return el.tagName === 'PRE' ? 'keep' : inherited;
  for (const token of ws.split(/\s+/)) {
    const mode = getOwn(SPACE_MODES, token);
    if (mode !== undefined) return mode;
  }
  return inherited;
}

/** Whether `el`'s own markup takes it out of the layout. */
export function isUndisplayed(el: HTMLElement): boolean {
  return el.hasAttribute('hidden') || el.style.getPropertyValue('display').trim().toLowerCase() === 'none';
}

/** Whether `el`'s text is drawn, given whether its parent's is. */
export function isVisible(el: HTMLElement, inherited: boolean): boolean {
  const visibility = el.style.getPropertyValue('visibility').trim().toLowerCase();
  if (visibility === 'hidden' || visibility === 'collapse') return false;
  return visibility === 'visible' || inherited;
}

/** Whether `el` starts and ends on a line of its own. */
export function isBlock(el: HTMLElement): boolean {
  return BLOCKS.has(el.tagName);
}
