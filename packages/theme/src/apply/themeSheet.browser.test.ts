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
