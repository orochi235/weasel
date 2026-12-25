import { arrivalBounds, type ContentHandlerEntry } from '@weasel-js/core';
import { STENCIL_SIZE, STENCIL_TYPE, insertStencil, stencilNamed } from '../27-clipboard/stencils';

/** Stoat's own content handler: a string in the stencil type names a stencil, and becomes its box. A click on the
 *  palette hands the canvas such a string, which is the palette's way in for a keyboard, where a carry needs a
 *  pointer. */
export const STENCIL_HANDLER: ContentHandlerEntry = {
  id: 'stoat:stencil',
  // One exact MIME type. Naming it also has drops and pastes keep a string of this type, where one of a type no
  // handler names is discarded before any handler is asked.
  match: STENCIL_TYPE,
  // Handed only the items it matched, with the context every handler gets.
  handle(items, ctx) {
    items.forEach((item, index) => {
      const stencil = item.kind === 'string' ? stencilNamed(item.text) : undefined;
      // Where the kit's own handlers put what arrives: centered on the arrival's point, or on the middle of the view
      // when it has none, each item after the first a step down and right.
      if (stencil) insertStencil(ctx.insert, ctx.operands, stencil, arrivalBounds(ctx, STENCIL_SIZE, index));
    });
  },
};
