import { afterEach, describe, expect, it, vi } from 'vitest';
import { blockFrame, clientToBlock, containingBlock } from './blockFrame';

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
    expect(containingBlock(overlay)).toBe(host);
  });

  it.each([
    'container-type: normal',
    'content-visibility: visible',
    'transform-style: flat',
    'offset-path: none',
    'transform: scale(2); display: contents',
  ])('passes over an ancestor with %s', (style) => {
    const { overlay } = fixedUnder(style);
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

describe('blockFrame', () => {
  it('maps points to finite px where layout is unavailable', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const frame = blockFrame(host);
    expect([frame.scaleX, frame.scaleY]).toEqual([1, 1]);
    const at = clientToBlock({ x: 10, y: 20 }, frame);
    expect(Number.isFinite(at.x) && Number.isFinite(at.y)).toBe(true);
  });

  it("reads the client origin of a host in a same-origin iframe, whose elements are another window's", () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const host = iframe.contentDocument!.createElement('div');
    iframe.contentDocument!.body.append(host);
    const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 200, 100));
    try {
      expect(blockFrame(host)).toMatchObject({ left: 10, top: 20, scaleX: 1, scaleY: 1 });
    } finally {
      rect.mockRestore();
    }
  });
});
