import { expect, it } from 'vitest';
import { loadable, replaceUrls } from './captureEmbed';

it('reads each url() against its sheet, however it is quoted, and leaves references, data, and text alone', () => {
  const full = (css: string) => replaceUrls(css, (url) => loadable(url, 'https://a.test/css/kit.css'));
  expect(full('url(a.png), url( "../b(1).png" ), url(\'/c.png\')')).toBe(
    'url("https://a.test/css/a.png"), url("https://a.test/b(1).png"), url("https://a.test/c.png")',
  );
  const kept = 'fill:url("#dot");src:url("data:font/woff2;base64,AA");content:"url(d.png)"';
  expect(full(kept)).toBe(kept);
  expect(full(`${kept};background:url(d.png)`)).toBe(`${kept};background:url("https://a.test/css/d.png")`);
});
