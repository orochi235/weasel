import './fonts.css';
import { afterEach, expect, test } from 'vitest';
import type { ThemeDefinition } from './model/definition';
import { bake, axisDependencies, emitCss } from '@weasel-js/theme/engine';

const acme: ThemeDefinition = {
  name: 'acme',
  axes: { mode: { default: 'dark', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' } } } },
  pins: {
    'font-ui': { by: 'mode', dark: { value: ['DarkFace', 'serif'], type: 'fontFamily' }, light: { value: ['LightFace', 'sans-serif'], type: 'fontFamily' } },
    'font-weight-normal': { by: 'mode', dark: { value: 300, type: 'fontWeight' }, light: { value: 600, type: 'fontWeight' } },
  },
};

const style = document.createElement('style');
afterEach(() => {
  document.body.replaceChildren();
  style.remove();
});

test("an element stamping only a mode sets its text in that mode's face and weight", () => {
  style.textContent = emitCss([{ baked: bake(acme, () => undefined), deps: axisDependencies(acme, () => undefined), isDefault: false }]);
  document.head.append(style);
  const section = document.body.appendChild(document.createElement('section'));
  section.dataset.wzlTheme = 'acme';
  section.dataset.wzlMode = 'dark';
  const aside = section.appendChild(document.createElement('aside'));
  aside.dataset.wzlMode = 'light';
  const text = aside.appendChild(document.createElement('p'));

  expect(getComputedStyle(section).fontFamily).toMatch(/^"?DarkFace"?, serif$/);
  expect(getComputedStyle(section).fontWeight).toBe('300');
  expect(getComputedStyle(text).fontFamily).toMatch(/^"?LightFace"?, sans-serif$/);
  expect(getComputedStyle(text).fontWeight).toBe('600');
});
