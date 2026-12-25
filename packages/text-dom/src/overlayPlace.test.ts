import { expect, it } from 'vitest';
import { resolveTextStyle } from '@weasel-js/text';
import { mountOverlayBoxes, placeOverlay, unwrappedWidth } from './overlayPlace';

it('lets presses through a clipping node\'s scroll box once its pose goes null', () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const overlay = document.createElement('div');
  const boxes = mountOverlayBoxes(container, overlay);
  const style = resolveTextStyle({ fontSize: 16 });
  const pose = { x: 0, y: 0, width: 200, height: 40, fontSize: 16, clip: { left: 4, top: 4, right: 4, bottom: 4 } };
  placeOverlay(overlay, boxes, pose, null, style);
  expect(boxes.scroll.style.pointerEvents).toBe('auto');
  placeOverlay(overlay, boxes, null, null, style);
  expect(boxes.scroll.style.pointerEvents).toBe('none');
  placeOverlay(overlay, boxes, pose, null, style);
  expect(boxes.scroll.style.pointerEvents).toBe('auto');
  boxes.remove();
});

it('hides the overlay with its pose gone by clipping it, which keeps it rendered and so focused', () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const overlay = document.createElement('div');
  const boxes = mountOverlayBoxes(container, overlay);
  const style = resolveTextStyle({ fontSize: 16 });
  placeOverlay(overlay, boxes, { x: 0, y: 0, width: 200, height: 40, fontSize: 16 }, null, style);
  placeOverlay(overlay, boxes, null, null, style);
  expect(overlay.style.display).not.toBe('none');
  expect(boxes.clip.style).toMatchObject({ overflow: 'clip', width: '0px', height: '0px' });
  boxes.remove();
});

it('cuts the overlay to the clip\'s path while it has one', () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const overlay = document.createElement('div');
  const boxes = mountOverlayBoxes(container, overlay);
  const style = resolveTextStyle({ fontSize: 16 });
  const pose = { x: 0, y: 0, width: 200, height: 40, fontSize: 16 };
  const box = { x: 10, y: 10, width: 50, height: 20 };
  placeOverlay(overlay, boxes, pose, { ...box, clipPath: 'path("M 0 0 L 50 0 L 0 20 Z")' }, style);
  expect(boxes.clip.style.clipPath).toBe('path("M 0 0 L 50 0 L 0 20 Z")');
  placeOverlay(overlay, boxes, pose, box, style);
  expect(boxes.clip.style.clipPath).toBe('');
  boxes.remove();
});

it('sets unwrapped lines across a width no rounding of the longest line can wrap', () => {
  expect(unwrappedWidth(100, 130)).toBe(130);
  expect(unwrappedWidth(130, 130.3)).toBe(131);
  expect(unwrappedWidth(150, 130)).toBe(151);
});
