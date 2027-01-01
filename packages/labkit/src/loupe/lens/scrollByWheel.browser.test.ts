import { expect, it } from 'vitest';
import { scrollByWheel } from './scrollByWheel';

it.each([
  ['direction: rtl', 'x'],
  ['display: flex; flex-direction: row-reverse', 'x'],
  ['display: flex; flex-direction: column-reverse', 'y'],
  ['writing-mode: vertical-rl', 'x'],
  ['writing-mode: vertical-lr; direction: rtl', 'y'],
] as const)('uses the browser scroll range for %s', (style, axis) => {
  const box = document.createElement('div');
  box.style.cssText = `width: 100px; height: 100px; overflow: auto; scroll-behavior: smooth; ${style}`;
  const child = document.createElement('div');
  child.style.cssText = 'width: 300px; height: 300px; flex: none';
  box.append(child);
  document.body.append(box);
  const offset = () => (axis === 'x' ? box.scrollLeft : box.scrollTop);
  const wheel = (delta: number) =>
    new WheelEvent('wheel', axis === 'x' ? { deltaX: delta } : { deltaY: delta });
  try {
    expect(offset()).toBe(0);
    expect(scrollByWheel(box, wheel(-40))).toBe(true);
    expect(offset()).toBe(-40);
    expect(scrollByWheel(box, wheel(40))).toBe(true);
    expect(offset()).toBe(0);
    scrollByWheel(box, wheel(40));
    expect(offset()).toBe(0);
  } finally {
    box.remove();
  }
});

it('keeps a small wheel in a snap scroller when it snaps back to its current offset', () => {
  const outer = document.createElement('div');
  outer.style.cssText = 'height: 100px; overflow: auto';
  const inner = document.createElement('div');
  inner.style.cssText = 'height: 100px; overflow: auto; scroll-snap-type: y mandatory';
  const snap = document.createElement('div');
  snap.style.cssText = 'height: 100px; scroll-snap-align: start';
  const filler = document.createElement('div');
  filler.style.height = '400px';
  inner.append(snap, filler);
  outer.append(inner, filler.cloneNode());
  document.body.append(outer);
  try {
    expect(scrollByWheel(snap, new WheelEvent('wheel', { deltaY: 1 }))).toBe(true);
    expect(inner.scrollTop).toBe(0);
    expect(outer.scrollTop).toBe(0);
  } finally {
    outer.remove();
  }
});

it('passes a wheel outward from the last snap point', () => {
  const outer = document.createElement('div');
  outer.style.cssText = 'height: 100px; overflow: auto';
  const inner = document.createElement('div');
  inner.style.cssText = 'height: 100px; overflow: auto; scroll-snap-type: y mandatory';
  const snap = document.createElement('div');
  snap.style.cssText = 'height: 100px; scroll-snap-align: start';
  inner.append(snap, snap.cloneNode());
  const filler = document.createElement('div');
  filler.style.height = '200px';
  outer.append(inner, filler);
  document.body.append(outer);
  try {
    inner.scrollTop = 100;
    expect(inner.scrollTop).toBe(100);
    expect(scrollByWheel(snap, new WheelEvent('wheel', { deltaY: 10 }))).toBe(true);
    expect(outer.scrollTop).toBe(10);
  } finally {
    outer.remove();
  }
});
