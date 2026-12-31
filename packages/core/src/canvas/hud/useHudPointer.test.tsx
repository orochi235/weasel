import { describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { CursorCoordsHud } from './CursorCoordsHud';
import { PickHud } from './PickHud';
import { useHudPointer } from './useHudPointer';
import type { View } from 'core/viewport/view';

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

function setup() {
  const host = document.createElement('div');
  const canvas = document.createElement('canvas');
  host.append(canvas);
  document.body.append(host);
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100, x: 0, y: 0, toJSON: () => ({}) });
  const canvasRef = { current: canvas };
  const viewRef: { current: View } = { current: { x: 0, y: 0, scale: { x: 1, y: 1 } } };
  return { host, canvasRef, viewRef };
}

describe('dev HUDs under a still pointer', () => {
  it('re-read the world point when the view moves', async () => {
    const { host, canvasRef, viewRef } = setup();
    const pickEvery = vi.fn(() => [] as string[]);
    let container!: HTMLElement;
    await act(async () => {
      ({ container } = render(<>
        <CursorCoordsHud canvasRef={canvasRef} viewRef={viewRef} />
        <PickHud canvasRef={canvasRef} viewRef={viewRef} pickEvery={pickEvery} />
      </>));
    });
    await act(async () => { document.dispatchEvent(new MouseEvent('pointermove', { clientX: 10, clientY: 20 })); });
    expect(container.textContent).toContain('(10.0, 20.0)');
    expect(pickEvery).toHaveBeenLastCalledWith({ x: 10, y: 20 });
    viewRef.current = { x: 0, y: 0, scale: { x: 2, y: 2 } };
    await act(async () => { await frame(); await frame(); });
    expect(container.textContent).toContain('(5.0, 10.0)');
    expect(pickEvery).toHaveBeenLastCalledWith({ x: 5, y: 10 });
    host.remove();
  });

  it('re-pick when the scene changes under a still pointer and view', async () => {
    const { host, canvasRef, viewRef } = setup();
    let version = 0;
    let ids = ['a'];
    const pickEvery = vi.fn(() => ids);
    let container!: HTMLElement;
    await act(async () => {
      ({ container } = render(
        <PickHud canvasRef={canvasRef} viewRef={viewRef} pickEvery={pickEvery} version={() => version} />,
      ));
    });
    await act(async () => { document.dispatchEvent(new MouseEvent('pointermove', { clientX: 10, clientY: 20 })); });
    expect(container.textContent).toContain('pickEvery (1)');
    ids = [];
    version += 1;
    await act(async () => { await frame(); await frame(); });
    expect(container.textContent).toContain('pickEvery (0)');
    host.remove();
  });

  it('reports a custom world point even when the layout box flattens', () => {
    const { host, canvasRef, viewRef } = setup();
    const box = canvasRef.current.getBoundingClientRect();
    canvasRef.current.style.width = '100px';
    Object.defineProperty(canvasRef.current, 'offsetWidth', { value: 100 });
    canvasRef.current.getBoundingClientRect = () => ({ ...box, width: 0, right: 0 });
    const onPoint = vi.fn();
    function Hud() {
      useHudPointer(canvasRef, viewRef, (x, y) => [x + 100, y], onPoint);
      return null;
    }
    render(<Hud />);
    act(() => { document.dispatchEvent(new MouseEvent('pointermove', { clientX: 10, clientY: 20 })); });
    expect(onPoint).toHaveBeenLastCalledWith({
      client: { x: 10, y: 20 }, world: { x: 110, y: 20 }, inCanvas: false,
    });
    host.remove();
  });

  it('count a point over the canvas as in it where a coordinate override maps nothing', async () => {
    const { host, canvasRef, viewRef } = setup();
    const pickEvery = vi.fn(() => [] as string[]);
    const toWorld = (x: number, y: number): [number, number] | null => (x < 50 ? null : [x, y]);
    let container!: HTMLElement;
    await act(async () => {
      ({ container } = render(<PickHud canvasRef={canvasRef} viewRef={viewRef} toWorld={toWorld} pickEvery={pickEvery} />));
    });
    await act(async () => { document.dispatchEvent(new MouseEvent('pointermove', { clientX: 10, clientY: 20 })); });
    expect(container.textContent).not.toContain('off-canvas');
    expect(container.textContent).toContain('pickEvery (0)');
    expect(pickEvery).not.toHaveBeenCalled();
    await act(async () => { document.dispatchEvent(new MouseEvent('pointermove', { clientX: 300, clientY: 20 })); });
    expect(container.textContent).toContain('off-canvas');
    host.remove();
  });
});
