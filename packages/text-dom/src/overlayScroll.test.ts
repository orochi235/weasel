import { afterEach, expect, it } from 'vitest';
import { overlayScroll, type ScrollFrame } from './overlayScroll';

const FRAME: ScrollFrame = { width: 100, height: 50, inset: { top: 0, right: 0, bottom: 0, left: 0 }, zoom: 1, lineHeight: 10 };

/** A box whose vertical scroll clamps to `0..range.max`, as a browser's does. */
function clampedBox() {
  const box = document.createElement('div');
  const overlay = document.createElement('div');
  box.append(overlay);
  document.body.append(box);
  const range = { max: 100 };
  let top = 0;
  Object.defineProperty(box, 'scrollTop', { get: () => top, set: (v: number) => { top = Math.max(0, Math.min(range.max, v)); } });
  Object.defineProperty(box, 'scrollLeft', { get: () => 0, set: () => {} });
  const scrolled = () => box.dispatchEvent(new Event('scroll'));
  return { box, overlay, range, scrolled };
}

afterEach(() => { document.body.innerHTML = ''; });

it("keeps the user's scroll through a resize that clamps it, and returns to it when the box grows back", () => {
  const { box, overlay, range, scrolled } = clampedBox();
  const scroll = overlayScroll(box, overlay);
  scroll.rebase(0, 100, FRAME);
  overlay.dispatchEvent(new Event('keydown'));
  box.scrollTop = 40;
  scrolled();
  range.max = 20;
  scroll.rebase(0, 20, FRAME);
  scrolled();
  expect(box.scrollTop).toBe(0);
  range.max = 100;
  scroll.rebase(0, 100, FRAME);
  scrolled();
  expect(box.scrollTop).toBe(40);
  scroll.dispose();
});

/** A box at the page's corner holding `text`, the caret in it, every caret measuring `caret`. */
function measuredBox(caret: { top: number; height: number }) {
  const { box, overlay, range } = clampedBox();
  range.max = 1000;
  overlay.textContent = 'abc';
  box.getBoundingClientRect = () => ({ left: 0, top: 0, width: FRAME.width, height: FRAME.height }) as DOMRect;
  Range.prototype.getBoundingClientRect = () => ({ left: 10, top: caret.top, width: 1, height: caret.height }) as DOMRect;
  window.getSelection()!.collapse(overlay.firstChild!, 1);
  const scroll = overlayScroll(box, overlay);
  scroll.rebase(0, 0, FRAME);
  overlay.dispatchEvent(new Event('keydown'));
  return { box, scroll };
}

const rangeRect = Range.prototype.getBoundingClientRect;
afterEach(() => { Range.prototype.getBoundingClientRect = rangeRect; });

it("scrolls a caret taller than the node's line until all of it is in the box", () => {
  // A 30px caret centered 10px above the bottom: a 10px line there would fit.
  const { box, scroll } = measuredBox({ top: 25, height: 30 });
  scroll.reveal();
  expect(box.scrollTop).toBe(5);
  scroll.dispose();
});

it('settles a caret taller than the box at one scroll, however often it is revealed', () => {
  const caret = { top: 0, height: 60 };
  const { box, scroll } = measuredBox(caret);
  box.scrollTop = 500;
  const seen: number[] = [];
  for (let i = 0; i < 3; i++) {
    // The caret's line sits at 520 in the text, 60px tall, in a 50px box.
    caret.top = 520 - box.scrollTop;
    scroll.reveal();
    seen.push(box.scrollTop);
  }
  expect(seen).toEqual([520, 520, 520]);
  scroll.dispose();
});

it('reveals a caret at the end of a wrapped run by the line it ends on, not the middle of the run', () => {
  const { box, overlay, range } = clampedBox();
  range.max = 1000;
  overlay.innerHTML = '<span>abc</span><span>wrapped</span>';
  const last = overlay.lastElementChild!;
  // Two lines, the second far below the box; the run's whole box centers between them.
  last.getClientRects = () => [
    { left: 0, top: 0, width: 90, height: 10 }, { left: 0, top: 200, width: 40, height: 10 },
  ] as unknown as DOMRectList;
  last.getBoundingClientRect = () => ({ left: 0, top: 0, width: 90, height: 210 }) as DOMRect;
  box.getBoundingClientRect = () => ({ left: 0, top: 0, width: FRAME.width, height: FRAME.height }) as DOMRect;
  Range.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 }) as DOMRect;
  window.getSelection()!.collapse(overlay, 2);
  const scroll = overlayScroll(box, overlay);
  scroll.rebase(0, 0, FRAME);
  overlay.dispatchEvent(new Event('keydown'));
  scroll.reveal();
  expect(box.scrollTop).toBe(160);
  scroll.dispose();
});
