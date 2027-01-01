import { describe, it, expect } from 'vitest';
import { findMountedCanvas, mountedCanvasRegistry, registerMountedCanvas, type MountedCanvas } from './mountedCanvases';

const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const canvasAt = (element: HTMLElement): MountedCanvas => ({ element, getView: () => view });

describe('mountedCanvasRegistry', () => {
  it('reflects each element, a later canvas on one element replacing the earlier, whose release then does nothing', () => {
    const el = document.createElement('div');
    document.body.append(el);
    const first = canvasAt(el);
    const second = canvasAt(el);
    const offFirst = registerMountedCanvas(first);
    const offSecond = registerMountedCanvas(second);
    try {
      const entry = mountedCanvasRegistry.entries().find((e) => e.key === el);
      expect(entry?.value).toBe(second);
      expect(entry?.shadowed).toEqual([]);
      offFirst();
      expect(findMountedCanvas(document.body)).toBe(second);
    } finally {
      offSecond();
      el.remove();
    }
    expect(mountedCanvasRegistry.has(el)).toBe(false);
  });
});

it('prefers the hinted canvas within an iframe', () => {
  const iframe = document.createElement('iframe');
  document.body.append(iframe);
  const doc = iframe.contentDocument!;
  const first = canvasAt(doc.createElement('canvas'));
  const second = canvasAt(doc.createElement('canvas'));
  doc.body.append(first.element, second.element);
  const offFirst = registerMountedCanvas(first);
  const offSecond = registerMountedCanvas(second);
  try {
    expect(findMountedCanvas(doc.body, second.element)).toBe(second);
  } finally {
    offFirst();
    offSecond();
    iframe.remove();
  }
});
