import { registerCanvasFont } from '@weasel-js/renderer';

/** The family Stoat sets its labels and its lanes' titles in. */
export const STOAT_FONT = 'Arial';

// Enrolled with the font registry's canvas tier as this module loads, so the family is known before a canvas lays
// any text out. The tier draws glyphs from whatever the browser has under the name: no font file is fetched, bold and
// italic are the browser's own faces, and the edit overlay, which is DOM text in the same family, matches the canvas.
registerCanvasFont(STOAT_FONT);
