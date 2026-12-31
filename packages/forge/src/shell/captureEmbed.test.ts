import { expect, it, vi } from 'vitest';
import { embedResources, loadable, replaceUrls } from './captureEmbed';

it('reads each url() against its sheet, however it is quoted, and leaves references, data, and text alone', () => {
  const full = (css: string) => replaceUrls(css, (url) => loadable(url, 'https://a.test/css/kit.css'));
  expect(full('url(a.png), url( "../b(1).png" ), url(\'/c.png\')')).toBe(
    'url("https://a.test/css/a.png"), url("https://a.test/b(1).png"), url("https://a.test/c.png")',
  );
  const kept = 'fill:url("#dot");src:url("data:font/woff2;base64,AA");content:"url(d.png)"';
  expect(full(kept)).toBe(kept);
  expect(full(`${kept};background:url(d.png)`)).toBe(`${kept};background:url("https://a.test/css/d.png")`);
});

it('releases the responsive image deadline when decoding settles', async () => {
  const root = document.createElement('div');
  root.innerHTML = '<img srcset="sample.png 1x">';
  vi.useFakeTimers();
  const prototype = HTMLImageElement.prototype;
  const original = Object.getOwnPropertyDescriptor(prototype, 'decode');
  const decode = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(prototype, 'decode', { configurable: true, value: decode });
  try {
    await embedResources(root, document);
    expect(decode).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    if (original) Object.defineProperty(prototype, 'decode', original);
    else Reflect.deleteProperty(prototype, 'decode');
    vi.useRealTimers();
  }
});

it('localizes same-page use references without fetching the document', async () => {
  const root = document.createElement('div');
  root.innerHTML = '<svg><symbol id="star"></symbol><use></use></svg>';
  const use = root.querySelector('use')!;
  use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', new URL('#star', document.URL).href);
  const fetch = vi.spyOn(globalThis, 'fetch');
  try {
    await embedResources(root, document);
    expect(use.getAttribute('href')).toBe('#star');
    expect(use.hasAttribute('xlink:href')).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    fetch.mockRestore();
  }
});
