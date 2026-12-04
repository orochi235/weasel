import { papersFor } from '@weasel-js/editor';

/** The paper sizes draw offers, in its menus' order: a subset of editor's catalog, whose keys a saved document and
 *  an exported SVG's `wd:paperSize` carry. */
export const PAPER_SIZES = papersFor(['letter', 'a4', 'legal']);

export type PaperSizeKey = (typeof PAPER_SIZES)[number]['key'];
