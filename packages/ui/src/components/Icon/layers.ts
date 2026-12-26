import { ICON_FRAME } from '@weasel-js/icons';
import { markLayers } from '@weasel-js/icons/mark';

/**
 * The body of a glyph with a mark set in its corner, the glyph cut away under the mark and a band around it
 * by an SVG mask. `maskId` must be unique in the document.
 */
export function inset(base: string, markBody: string, maskId: string): string {
  const { box, mark, cut } = markLayers(markBody);
  const place = `transform="translate(${box.x} ${box.y}) scale(${box.size / ICON_FRAME})"`;
  // Sized in user space: a mask sized by its target's bounding box erases a glyph that is one straight line.
  return (
    `<mask id="${maskId}" maskUnits="userSpaceOnUse" x="0" y="0" width="${ICON_FRAME}" height="${ICON_FRAME}" stroke="none">` +
    `<rect width="${ICON_FRAME}" height="${ICON_FRAME}" fill="#fff"/>` +
    `<g ${place} color="#000" ${cut.attrs}>${cut.body}</g></mask>` +
    `<g mask="url(#${maskId})">${base}</g>` +
    `<g ${place} ${mark.attrs}>${mark.body}</g>`
  );
}
