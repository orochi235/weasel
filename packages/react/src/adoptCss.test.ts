import { afterEach, expect, test } from 'vitest';
import { adoptCss, adoptCssOnce, __resetAdoptedCss } from './adoptCss';

afterEach(() => __resetAdoptedCss());

const XHTML = 'http://www.w3.org/1999/xhtml';

test('a parsed SVG document, with no window and no head, holds the sheet as an HTML style under its root', () => {
  const doc = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg"><g/></svg>', 'image/svg+xml');
  adoptCss(doc, 'g { fill: red; }');
  const style = doc.documentElement.lastElementChild!;
  expect(style.localName).toBe('style');
  expect(style.namespaceURI).toBe(XHTML);
  expect(style.textContent).toBe('g { fill: red; }');
});

test('a document with no head gets its fixed rules under its root element', () => {
  const doc = document.implementation.createHTMLDocument('');
  doc.head.remove();
  const el = doc.body.appendChild(doc.createElement('div'));
  adoptCssOnce(el, 'div { color: red; }');
  expect(doc.documentElement.querySelector(':scope > style')?.textContent).toBe('div { color: red; }');
});

test('fixed rules that could not be placed are placed on a later try', () => {
  const doc = document.implementation.createHTMLDocument('');
  doc.documentElement.remove();
  const el = doc.createElement('div');
  expect(() => adoptCssOnce(el, 'div { color: red; }')).toThrow();
  doc.appendChild(doc.createElement('html')).appendChild(doc.createElement('head'));
  adoptCssOnce(el, 'div { color: red; }');
  expect(doc.head.querySelector('style')?.textContent).toBe('div { color: red; }');
});
