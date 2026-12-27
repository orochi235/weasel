/**
 * Which table cell each child of an element is drawn in. As CSS lays a table out, the children of a row that are not
 * cells share one made around each stretch of them, and cells outside a row share a row made around them.
 */

import type { Box } from './pasteElements';
import type { PasteWriter } from './pasteWriter';

export interface PasteCells {
  /** A child with the box `box` comes next; text has an inline one. */
  enter(box: Box): void;
  leave(box: Box): void;
  /** Whether white space here falls between cells, where it is not drawn. */
  between(): boolean;
  /** The last child has been written. */
  finish(): void;
}

/** The cells among the children of an element, `inRow` saying whether it is a table row, and `visible` whether it is
 *  drawn, as a row made in it then is. */
export function createPasteCells(out: PasteWriter, inRow: boolean, visible: boolean): PasteCells {
  let count = 0;
  let closeCell: (() => void) | undefined;
  /** Whether the open cell is one made around children that are none. */
  let shared = false;
  let closeRow: (() => void) | undefined;
  const openCell = (): void => {
    // A row's first cell starts its line.
    if (count > 0) closeCell = out.openCell();
    count += 1;
  };
  const endCell = (): void => {
    closeCell?.();
    closeCell = undefined;
    shared = false;
  };
  const endRow = (): void => {
    if (!closeRow) return;
    closeRow();
    closeRow = undefined;
    if (visible) out.boundary();
  };
  return {
    enter(box) {
      if (box === 'cell') {
        endCell();
        if (!inRow && !closeRow) {
          if (visible) out.boundary();
          closeRow = out.openRow();
          count = 0;
        }
        openCell();
      } else if (!inRow) endRow();
      else if (!shared) {
        openCell();
        shared = true;
      }
    },
    leave(box) { if (box === 'cell') endCell(); },
    between: () => (inRow ? !shared : closeRow !== undefined),
    finish() {
      endCell();
      endRow();
    },
  };
}
