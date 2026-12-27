/**
 * Which table cell each child of an element is drawn in. As CSS lays a table out, the children of a row that are not
 * cells share one made around each stretch of them, and cells outside a row share a row made around them.
 */

import type { Box } from './pasteElements';
import type { PasteRow, PasteWriter } from './pasteWriter';

export interface PasteCells {
  /** A child with the box `box` comes next; text has an inline one. */
  enter(box: Box): void;
  leave(box: Box): void;
  /** Whether white space here falls between cells, where it is not drawn. */
  between(): boolean;
  /** The last child has been written. */
  finish(): void;
}

/** The cells among the children of an element, `ownRow` being the row it is where it is a table row, and `visible`
 *  whether it is drawn, as a row made in it then is. */
export function createPasteCells(out: PasteWriter, ownRow: PasteRow | undefined, visible: boolean): PasteCells {
  let closeCell: (() => void) | undefined;
  /** Whether the open cell is one made around children that are none. */
  let shared = false;
  let madeRow: PasteRow | undefined;
  const endCell = (): void => {
    closeCell?.();
    closeCell = undefined;
    shared = false;
  };
  const endRow = (): void => {
    if (!madeRow) return;
    madeRow.close();
    madeRow = undefined;
    if (visible) out.boundary();
  };
  return {
    enter(box) {
      if (box === 'cell') {
        endCell();
        if (!ownRow && !madeRow) {
          if (visible) out.boundary();
          madeRow = out.openRow();
        }
        closeCell = (ownRow ?? madeRow)?.openCell();
      } else if (!ownRow) endRow();
      else if (!shared) {
        closeCell = ownRow.openCell();
        shared = true;
      }
    },
    leave(box) { if (box === 'cell') endCell(); },
    between: () => (ownRow ? !shared : madeRow !== undefined),
    finish() {
      endCell();
      endRow();
    },
  };
}
