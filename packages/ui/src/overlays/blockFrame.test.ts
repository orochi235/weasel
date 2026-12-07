import { afterEach, describe, expect, it, vi } from 'vitest';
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

describe('containingBlock across a shadow root', () => {
  it("takes a transformed shadow host as a fixed overlay's block", () => {
    const host = document.createElement('div');
    host.style.transform = 'translate(40px, 30px)';
    document.body.append(host);
    const inner = document.createElement('div');
    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    inner.append(overlay);
    host.attachShadow({ mode: 'open' }).append(inner);
    expect(containingBlock(overlay)).toBe(host);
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

  it("reads the scale of a host in a same-origin iframe, whose elements are another window's", () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const host = iframe.contentDocument!.createElement('div');
    iframe.contentDocument!.body.append(host);
    Object.defineProperty(host, 'offsetWidth', { value: 100 });
    Object.defineProperty(host, 'offsetHeight', { value: 50 });
    const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 200, 100));
    try {
      expect(blockFrame(host)).toMatchObject({ left: 10, top: 20, scaleX: 2, scaleY: 2 });
    } finally {
      rect.mockRestore();
    }
  });
});
