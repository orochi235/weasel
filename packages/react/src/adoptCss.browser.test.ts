import { afterEach, expect, test } from 'vitest';
import { adoptCss, adoptCssOnce, __resetAdoptedCss } from './adoptCss';

afterEach(() => {
  document.body.replaceChildren();
  __resetAdoptedCss();
});

test('a shadow root moved in from an iframe is given its rules again, once', () => {
  const frame = document.body.appendChild(document.createElement('iframe'));
  const inner = frame.contentDocument!;
  const host = inner.body.appendChild(inner.createElement('div'));
  const shadow = host.attachShadow({ mode: 'open' });
  const el = shadow.appendChild(inner.createElement('div'));
  const css = 'div { letter-spacing: 3px; }';
  adoptCssOnce(el, css);
  expect(getComputedStyle(el).letterSpacing).toBe('3px');

  document.body.append(host);
  adoptCssOnce(el, css);
  adoptCssOnce(el, css);
  expect(getComputedStyle(el).letterSpacing).toBe('3px');
  expect(shadow.adoptedStyleSheets).toHaveLength(1);
});

test('writing a sheet restores it after the shadow host moves documents', () => {
  const frame = document.body.appendChild(document.createElement('iframe'));
  const inner = frame.contentDocument!;
  const host = inner.body.appendChild(inner.createElement('div'));
  const shadow = host.attachShadow({ mode: 'open' });
  const el = shadow.appendChild(inner.createElement('div'));
  const sheet = adoptCss(shadow, 'div { letter-spacing: 3px; }');
  document.body.append(host);
  sheet.write('div { letter-spacing: 4px; }');
  expect(getComputedStyle(el).letterSpacing).toBe('4px');
  sheet.release();
  expect(shadow.adoptedStyleSheets).toHaveLength(0);
});

test('css with an import loads it, on first placement and when a write adds or drops one', async () => {
  const shadow = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  const el = shadow.appendChild(document.createElement('div'));
  const imported = (px: number) => `@import url("data:text/css,div{letter-spacing:${px}px}");`;
  const spacing = () => getComputedStyle(el).letterSpacing;
  const held = () => [shadow.adoptedStyleSheets.length, shadow.querySelectorAll('style#kit').length];

  const sheet = adoptCss(shadow, imported(3), 'kit');
  await expect.poll(spacing).toBe('3px');
  expect(held()).toEqual([0, 1]);
  sheet.write('div { letter-spacing: 4px; }');
  expect(spacing()).toBe('4px');
  expect(held()).toEqual([1, 0]);
  sheet.write(imported(5));
  await expect.poll(spacing).toBe('5px');
  expect(held()).toEqual([0, 1]);

  sheet.release();
  expect(held()).toEqual([0, 0]);
  sheet.write('div { letter-spacing: 6px; }');
  expect(held()).toEqual([0, 0]);
});
