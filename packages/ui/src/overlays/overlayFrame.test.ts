import { resolve } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { readModuleCss } from '../testing/readModuleCss';
import { boundaryInFrame, holdOverlayFrame, overlayFrameFor } from './overlayFrame';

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

it('gives a positioned body a frame, which is the overlay\'s containing block, and none in a static one', () => {
  expect(overlayFrameFor(document.body)).toBeNull();
  document.body.style.position = 'relative';
  document.body.style.margin = '24px';
  const frame = overlayFrameFor(document.body)!;
  const release = holdOverlayFrame(document.body, frame);
  expect(frame.parentElement).toBe(document.body);
  release();
  expect(frame.parentElement).toBeNull();
});

it('releases a shared boundary when the last overlay using it closes', () => {
  document.body.style.position = 'relative';
  const frame = overlayFrameFor(document.body)!;
  const boundary = document.createElement('div');
  const standIn = boundaryInFrame(boundary, frame);
  const first = holdOverlayFrame(document.body, frame, boundary);
  const second = holdOverlayFrame(document.body, frame, boundary);
  expect(standIn.parentElement).toBe(frame);
  first();
  expect(standIn.parentElement).toBe(frame);
  second();
  expect(standIn.parentElement).toBeNull();
});
