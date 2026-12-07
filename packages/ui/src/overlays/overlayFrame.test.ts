import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { readModuleCss } from '../testing/readModuleCss';

it('gives the frame the popover rung absolute as well as fixed, so a zoomed host stacks its popover there too', () => {
  // jsdom resolves no custom property, so the rule is read off the sheet.
  const sheet = readModuleCss(resolve(__dirname, 'overlayFrame.module.css')).replace(/\/\*[\s\S]*?\*\//g, '');
  const frame = /(?:^|\})\s*\.frame\s*\{([^}]*)\}/.exec(sheet)?.[1] ?? '';
  expect(frame).toMatch(/z-index:\s*var\(--wzl-z-popover\);/);
});
