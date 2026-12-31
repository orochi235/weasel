import { expect, it } from 'vitest';
import { OVERLAY_FACE_STATUS } from '../editing/editOverlay';
import { overlayReady } from './overlayReady';

function loadedOverlay(): HTMLElement {
  const overlay = document.createElement('div');
  overlay.setAttribute('contenteditable', 'true');
  overlay.setAttribute(OVERLAY_FACE_STATUS, 'loaded');
  return overlay;
}

it('answers the overlay that replaced the first while it settled', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  host.append(loadedOverlay());
  const ready = overlayReady(host);
  const next = loadedOverlay();
  host.replaceChildren(next);
  expect(await ready).toBe(next);
  host.remove();
});

it('rejects when the overlay closed while it settled', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  host.append(loadedOverlay());
  const ready = overlayReady(host);
  host.replaceChildren();
  await expect(ready).rejects.toThrow('never settled');
  host.remove();
});
