import { afterEach, expect, test } from 'vitest';
import { adoptCssOnce, __resetAdoptedCss } from './adoptCss';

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
