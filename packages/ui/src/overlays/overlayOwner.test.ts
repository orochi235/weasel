import { expect, it } from 'vitest';
import { isOwnedOverlay } from './overlayOwner';

it('recognizes an owned overlay from inside a shadow root below it', () => {
  const overlay = document.createElement('div');
  overlay.dataset.weaselOverlayOwner = 'editor toolbar';
  const host = overlay.appendChild(document.createElement('div'));
  const input = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('input'));
  expect(isOwnedOverlay(input, 'toolbar')).toBe(true);
  expect(isOwnedOverlay(input, 'other')).toBe(false);
});
