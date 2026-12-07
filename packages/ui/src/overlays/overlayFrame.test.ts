import { resolve } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { readModuleCss } from '../testing/readModuleCss';
import { mountOverlayFrame } from './overlayFrame';

afterEach(() => {
  document.body.removeAttribute('style');
  document.body.replaceChildren();
});

it('gives the frame the popover rung absolute as well as fixed, so a zoomed host stacks its popover there too', () => {
  // jsdom resolves no custom property, so the rule is read off the sheet.
  const sheet = readModuleCss(resolve(__dirname, 'overlayFrame.module.css')).replace(/\/\*[\s\S]*?\*\//g, '');
  const frame = /(?:^|\})\s*\.frame\s*\{([^}]*)\}/.exec(sheet)?.[1] ?? '';
  expect(frame).toMatch(/z-index:\s*var\(--wzl-z-popover\);/);
});

it('mounts a frame in a positioned body, which is the overlay\'s containing block, and none in a static one', () => {
  expect(mountOverlayFrame(document.body)).toBeNull();
  document.body.style.position = 'relative';
  document.body.style.margin = '24px';
  const frame = mountOverlayFrame(document.body);
  expect(frame?.parentElement).toBe(document.body);
});
