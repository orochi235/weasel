import { renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useWheelPassThrough } from './useWheelPassThrough';

afterEach(() => {
  document.body.replaceChildren();
});

it('hit-tests the document the lens layer lives in, not the module’s own', () => {
  const frame = document.body.appendChild(document.createElement('iframe'));
  const doc = frame.contentDocument as Document;
  const layer = doc.body.appendChild(doc.createElement('div'));
  layer.className = 'lk-lens-layer';
  const input = layer.appendChild(doc.createElement('div'));
  const beneath = doc.body.appendChild(doc.createElement('div'));
  doc.elementsFromPoint = vi.fn(() => [beneath]);
  document.elementsFromPoint = vi.fn(() => []);
  const heard = vi.fn();
  beneath.addEventListener('wheel', heard);
  renderHook(() => useWheelPassThrough(input, layer));
  const View = doc.defaultView as Window & typeof globalThis;
  input.dispatchEvent(
    new View.WheelEvent('wheel', { deltaY: 10, bubbles: true, cancelable: true }),
  );
  expect(heard).toHaveBeenCalledTimes(1);
});

it('cancels the original wheel even when the target beneath it cannot scroll', () => {
  const layer = document.body.appendChild(document.createElement('div'));
  layer.className = 'lk-lens-layer';
  const input = layer.appendChild(document.createElement('div'));
  const beneath = document.body.appendChild(document.createElement('div'));
  document.elementsFromPoint = vi.fn(() => [beneath]);
  const heard = vi.fn();
  beneath.addEventListener('wheel', heard);
  renderHook(() => useWheelPassThrough(input, layer));
  const wheel = new WheelEvent('wheel', { deltaY: 40, bubbles: true, cancelable: true });
  expect(input.dispatchEvent(wheel)).toBe(false);
  expect(heard).toHaveBeenCalledTimes(1);
});
