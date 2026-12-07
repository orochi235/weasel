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
