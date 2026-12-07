import { afterEach, describe, expect, it } from 'vitest';
import { blockFrame, clientToBlock, containingBlock, holdsPositioned } from './blockFrame';

afterEach(() => { document.body.replaceChildren(); });

function fixedUnder(style: string): { host: HTMLElement; overlay: HTMLElement } {
  const host = document.createElement('div');
  host.setAttribute('style', style);
  const overlay = document.createElement('div');
  overlay.style.position = 'fixed';
  host.append(overlay);
  document.body.append(host);
  return { host, overlay };
}

describe('containingBlock', () => {
  it.each([
    'container-type: inline-size',
    'container-type: size',
    'content-visibility: auto',
    'content-visibility: hidden',
    'transform-style: preserve-3d',
    'offset-path: path("M 0 0 L 10 10")',
  ])('takes an ancestor with %s as a fixed overlay\'s block', (style) => {
    const { host, overlay } = fixedUnder(style);
    expect(holdsPositioned(host)).toBe(true);
    expect(containingBlock(overlay)).toBe(host);
  });

  it.each([
    'container-type: normal',
    'content-visibility: visible',
    'transform-style: flat',
    'offset-path: none',
  ])('passes over an ancestor with %s', (style) => {
    const { host, overlay } = fixedUnder(style);
    expect(holdsPositioned(host)).toBe(false);
    expect(containingBlock(overlay)).toBe(document.documentElement);
  });
});

describe('holdsPositioned by will-change', () => {
  it.each(['will-change: transform', 'will-change: opacity, filter', 'will-change: contain'])('holds under %s', (style) => {
    expect(holdsPositioned(fixedUnder(style).host)).toBe(true);
  });

  it.each(['will-change: transform-origin', 'will-change: scroll-position', 'will-change: auto'])(
    'holds nothing under %s, which only shares a name',
    (style) => {
      const { host, overlay } = fixedUnder(style);
      expect(holdsPositioned(host)).toBe(false);
      expect(containingBlock(overlay)).toBe(document.documentElement);
    },
  );
});

describe('blockFrame', () => {
  it('reads a host drawn at scale(0) as unscaled, so a point maps to finite px', () => {
    const host = document.createElement('div');
    document.body.append(host);
    // jsdom draws every box at 0 by 0; this one has a size of its own, as a box mid scale-in does.
    Object.defineProperty(host, 'offsetWidth', { value: 200 });
    Object.defineProperty(host, 'offsetHeight', { value: 100 });
    const frame = blockFrame(host);
    expect([frame.scaleX, frame.scaleY]).toEqual([1, 1]);
    const at = clientToBlock({ x: 10, y: 20 }, frame);
    expect(Number.isFinite(at.x) && Number.isFinite(at.y)).toBe(true);
  });
});
