import { createLatest, createPart } from '@weasel-js/registry';
import type { DrawScene } from './drawDocument';

/** Tracks each document's accepted SVG Open requests: the newest wins, and New drops them all. */
export const svgOpenOrder = createPart((_scene: DrawScene) => createLatest());

/** A count of the times a document's content has been replaced, by New, an Open that lands, or a recording's
 *  baseline. A pending Import captures it, so it adds nothing once the document it was chosen for is gone. */
export const documentReplacements = createPart((_scene: object) => {
  let count = 0;
  return {
    /** A check that holds until the document is next replaced. */
    capture(): () => boolean {
      const mine = count;
      return () => mine === count;
    },
    advance(): void {
      count += 1;
    },
  };
});
