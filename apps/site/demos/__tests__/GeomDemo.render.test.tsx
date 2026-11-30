import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { GeomDemo } from '../GeomDemo';

beforeAll(() => {
  window.history.replaceState(null, '', '/?test=1');
  const proto = HTMLCanvasElement.prototype as unknown as {
    setPointerCapture: (...args: unknown[]) => void;
    releasePointerCapture: (...args: unknown[]) => void;
  };
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});
afterEach(cleanup);

const drag = (canvas: HTMLCanvasElement, altKey: boolean) => {
  const fire = (type: string, x: number, y: number) => act(() => {
    canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, altKey }));
  });
  fire('pointerdown', 170, 40);
  fire('pointermove', 190, 60);
  fire('pointermove', 220, 90);
  fire('pointerup', 220, 90);
};
const scene = () => window.__weaselTest!.getScene();

describe('GeomDemo', () => {
  it('moves a dot on a plain drag', () => {
    const { container } = render(<GeomDemo />);
    drag(container.querySelector('canvas')!, false);
    expect(scene().nodes.find((n) => n.id === 'p1')!.pose).toMatchObject({ x: 213, y: 83 });
  });

  it('makes no copy of a dot on an Alt-drag, since the curve has a fixed set of points', () => {
    const { container } = render(<GeomDemo />);
    const before = scene().nodes.length;
    drag(container.querySelector('canvas')!, true);
    expect(scene().nodes.length).toBe(before);
  });
});
