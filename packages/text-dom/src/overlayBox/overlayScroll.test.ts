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
  Object.defineProperty(box, 'scrollHeight', { get: () => range.max });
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

/** Resize the box to scroll at most to `max`, clamping its scroll as a browser's layout does. */
function resize({ box, range }: { box: HTMLElement; range: { max: number } }, max: number): void {
  range.max = max;
  box.scrollTop = Math.min(box.scrollTop, max);
}

it("returns to the user's scroll after a grown box clamps it with the alignment where it was", () => {
  const b = clampedBox();
  const scroll = overlayScroll(b.box, b.overlay);
  scroll.rebase(0, 0, FRAME);
  b.overlay.dispatchEvent(new Event('keydown'));
  b.box.scrollTop = 40;
  b.scrolled();
  resize(b, 0);
  scroll.takeUp();
  scroll.rebase(0, 0, FRAME);
  b.scrolled();
  expect(b.box.scrollTop).toBe(0);
  resize(b, 100);
  scroll.takeUp();
  scroll.rebase(0, 0, FRAME);
  expect(b.box.scrollTop).toBe(40);
  scroll.dispose();
});

it('takes up a scroll placed over before its event arrives', () => {
  const b = clampedBox();
  const scroll = overlayScroll(b.box, b.overlay);
  scroll.rebase(0, 0, FRAME);
  b.box.dispatchEvent(new Event('wheel'));
  b.box.scrollTop = 40;
  scroll.takeUp();
  scroll.rebase(0, 10, FRAME);
  b.scrolled();
  expect(b.box.scrollTop).toBe(50);
  scroll.dispose();
});

/** A box at the page's corner holding `text`, the caret in it, every caret measuring `caret`. */
function measuredBox(caret: { top: number; height: number; width?: number }, frame = FRAME) {
  const { box, overlay, range } = clampedBox();
  range.max = 1000;
  overlay.textContent = 'abc';
  box.getBoundingClientRect = () => ({ left: 0, top: 0, width: FRAME.width, height: FRAME.height }) as DOMRect;
  Range.prototype.getBoundingClientRect = () => ({ left: 10, top: caret.top, width: caret.width ?? 0, height: caret.height }) as DOMRect;
  window.getSelection()!.collapse(overlay.firstChild!, 1);
  const scroll = overlayScroll(box, overlay);
  scroll.rebase(0, 0, frame);
  overlay.dispatchEvent(new Event('keydown'));
  return { box, range, scroll };
}

const rangeRect = Range.prototype.getBoundingClientRect;
afterEach(() => { Range.prototype.getBoundingClientRect = rangeRect; });

it("keeps the user's scroll through a reveal that moves nothing while the box clamps it", () => {
  const { box, range, scroll } = measuredBox({ top: 20, height: 10 });
  box.scrollTop = 60;
  box.dispatchEvent(new Event('scroll'));
  resize({ box, range }, 30);
  scroll.takeUp();
  scroll.rebase(0, 0, FRAME);
  scroll.reveal();
  expect(box.scrollTop).toBe(30);
  range.max = 100;
  scroll.rebase(0, 0, FRAME);
  expect(box.scrollTop).toBe(60);
  scroll.dispose();
});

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
  const last = overlay.lastElementChild!.firstChild!;
  // Two lines, the second far below the box.
  box.getBoundingClientRect = () => ({ left: 0, top: 0, width: FRAME.width, height: FRAME.height }) as DOMRect;
  Range.prototype.getBoundingClientRect = function () {
    if (this.startContainer !== last) return { left: 0, top: 0, width: 0, height: 0 } as DOMRect;
    return { left: 40, top: this.startOffset === 7 ? 200 : 0, width: 0, height: 10 } as DOMRect;
  };
  window.getSelection()!.collapse(overlay, 2);
  const scroll = overlayScroll(box, overlay);
  scroll.rebase(0, 0, FRAME);
  overlay.dispatchEvent(new Event('keydown'));
  scroll.reveal();
  expect(box.scrollTop).toBe(160);
  scroll.dispose();
});

it('measures a sheared caret by its own length, not by the box around it', () => {
  // 18px tall about y 38 in the box, which shear puts 9px across the screen: 18px fits there, 30px would not.
  const { box, scroll } = measuredBox({ top: 8, height: 18, width: 9 }, { ...FRAME, frame: [1, 0.5, 0.5, 1] });
  scroll.reveal();
  expect(box.scrollTop).toBe(0);
  scroll.dispose();
});
