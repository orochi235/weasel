import { createPart } from '@weasel-js/registry';
import { scrollerOf } from './trialAt';

/** Where a story's scroller stands, in CSS px. */
export interface ScrollPosition {
  left: number;
  top: number;
}

const ORIGIN: ScrollPosition = { left: 0, top: 0 };

/**
 * Where each isolated trial's frame document last said it stood, held by its iframe: a kept frame moves to a new host
 * with its element, and two workshops showing the same trial id hold two frames.
 */
const positionOf = createPart((_frame: HTMLIFrameElement) => ({ at: ORIGIN }));

/** The frame `host` holds in its frame slot, if any. */
const frameIn = (host: HTMLElement): HTMLIFrameElement | null =>
  host.querySelector<HTMLIFrameElement>(':scope > .fg-frame-slot > iframe');

/**
 * Records where the frame in `host` stands, and fires `scroll` on the host: its frame scrolls in a document of its
 * own, whose events never reach this one, so the host stands in for the scroller an in-document story has.
 */
export function reportFrameScroll(host: HTMLElement, scroll: ScrollPosition): void {
  const frame = frameIn(host);
  if (frame) positionOf(frame).at = { left: scroll.left, top: scroll.top };
  host.dispatchEvent(new Event('scroll'));
}

/** Forgets where `frame`'s document stood, once that document is gone: a new one starts at the top. */
export function forgetFrameScroll(frame: HTMLIFrameElement): void {
  positionOf(frame).at = ORIGIN;
}

/** Where the story in `host` stands: its in-document scroller, or the frame document the host holds. */
export function scrollOf(host: HTMLElement): ScrollPosition {
  const scroller = scrollerOf(host);
  if (scroller) return { left: scroller.scrollLeft, top: scroller.scrollTop };
  const frame = frameIn(host);
  return frame ? positionOf(frame).at : ORIGIN;
}
