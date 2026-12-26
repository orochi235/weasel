import { afterEach, expect, test } from 'vitest';
import { applyTheme, __resetThemeSheet } from './applyTheme';
import { styleRootOf } from './themeSheet';
import { defineTheme } from '../model/theme';

afterEach(() => {
  document.body.replaceChildren();
  __resetThemeSheet();
});

const accented = defineTheme({ name: 'moved', pins: { 'color-accent': '#123456' } });

test('a shadow root moved in from an iframe is still its descendants’ style root, and takes the rule again', async () => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const inner = frame.contentDocument!;
  const host = inner.createElement('div');
  inner.body.append(host);
  const shadow = host.attachShadow({ mode: 'open' });
  const pane = inner.createElement('div');
  shadow.append(pane);
  applyTheme(pane, accented, { mode: 'dark' });

  document.body.append(host);
  expect(styleRootOf(pane)).toBe(shadow);
  applyTheme(pane, accented, { mode: 'dark' });
  expect(getComputedStyle(pane).getPropertyValue('--wzl-color-accent').trim()).toBe('#123456');
});

test('resetting the sheets takes their rules out of the roots that held them', () => {
  const el = document.body.appendChild(document.createElement('div'));
  applyTheme(el, accented, { mode: 'dark' });
  expect(getComputedStyle(el).getPropertyValue('--wzl-color-accent').trim()).toBe('#123456');
  __resetThemeSheet();
  expect(getComputedStyle(el).getPropertyValue('--wzl-color-accent').trim()).not.toBe('#123456');
});

/** The theme css a shadow root holds, adopted and in `<style>` elements alike. */
const cssIn = (shadow: ShadowRoot): string =>
  [...shadow.adoptedStyleSheets.flatMap((s) => [...s.cssRules].map((r) => r.cssText)), ...[...shadow.querySelectorAll('style')].map((s) => s.textContent ?? '')].join('\n');

test('a shadow root moved from a windowless document into this one drops its <style> for an adopted sheet', () => {
  const detached = document.implementation.createHTMLDocument('detached');
  const host = detached.createElement('div');
  detached.body.append(host);
  const shadow = host.attachShadow({ mode: 'open' });
  const pane = detached.createElement('div');
  shadow.append(pane);
  applyTheme(pane, defineTheme({ name: 'moving', pins: { 'color-accent': '#123456', 'gap-sm': '13px' } }), { mode: 'dark' });
  expect(shadow.querySelector('style')).not.toBeNull();

  document.body.append(host);
  const release = applyTheme(pane, defineTheme({ name: 'moving', pins: { 'color-accent': '#654321' } }), { mode: 'dark' });
  expect(shadow.querySelector('style')).toBeNull();
  expect(getComputedStyle(pane).getPropertyValue('--wzl-color-accent').trim()).toBe('#654321');
  expect(getComputedStyle(pane).getPropertyValue('--wzl-gap-sm').trim()).not.toBe('13px');
  release();
  expect(cssIn(shadow)).toBe('');
  expect(shadow.querySelector('style')).toBeNull();
});

test('a shadow root moved from this document into a windowless one drops its adopted sheet for a <style>', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const shadow = host.attachShadow({ mode: 'open' });
  const pane = shadow.appendChild(document.createElement('div'));
  applyTheme(pane, defineTheme({ name: 'leaving', pins: { 'color-accent': '#123456' } }), { mode: 'dark' });
  expect(shadow.adoptedStyleSheets.length).toBe(1);

  const detached = document.implementation.createHTMLDocument('detached');
  detached.body.append(host);
  const release = applyTheme(pane, defineTheme({ name: 'leaving', pins: { 'color-accent': '#654321' } }), { mode: 'dark' });
  expect(shadow.adoptedStyleSheets.length).toBe(0);
  expect(shadow.querySelectorAll('style').length).toBe(1);
  expect(cssIn(shadow)).toContain('#654321');
  expect(cssIn(shadow)).not.toContain('#123456');
  release();
  expect(cssIn(shadow)).toBe('');
});
