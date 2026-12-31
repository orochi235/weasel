/**
 * Aims through the surface's handle: the root view's and a mounted view's,
 * answered and written.
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { createRef, type RefObject } from 'react';
import { SceneCanvas } from './SceneCanvas';
import { CanvasView } from '../subviews/CanvasView';
import { createScene } from 'core/scene/scene';
import { rectAim } from 'domains/viewports/aim';
import type { SceneCanvasApi } from '../extension/canvasExtension';
import type { View } from 'core/viewport/view';

type D = { kind: 'rect' };
type P = { x: number; y: number; width: number; height: number };

const ROOT: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

const widthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
const heightDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 400 });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 300 });
});
afterAll(() => {
  if (widthDesc) Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDesc);
  else Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
  if (heightDesc) Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDesc);
  else Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
});

let api: RefObject<SceneCanvasApi | null>;
let onViewChange: ReturnType<typeof vi.fn<(v: View) => void>>;

beforeEach(() => {
  api = createRef<SceneCanvasApi>();
  onViewChange = vi.fn<(v: View) => void>();
  const scene = createScene<D, 'main', P>({ systemLayers: [{ id: 'main' }] });
  render(
    <SceneCanvas scene={scene} layers={{}} width={400} height={300} view={ROOT} onViewChange={onViewChange} ref={api}>
      <CanvasView id="pip" bounds={{ x: 250, y: 180, width: 140, height: 105 }} defaultView={{ x: 0, y: 0, scale: { x: 0.25, y: 0.25 } }} />
    </SceneCanvas>,
  );
});

describe('SceneCanvas aims', () => {
  it("answers the root view's aim", () => {
    expect(api.current!.aimOf(null)!.extent).toEqual({ x: 0, y: 0, width: 400, height: 300 });
    expect(api.current!.aimOf(null)!.viewId).toBeNull();
  });

  it("answers a view's aim, and null for no such view", () => {
    expect(api.current!.aimOf('pip')!.extent).toEqual({ x: 0, y: 0, width: 560, height: 420 });
    expect(api.current!.aimOf('nope')).toBeNull();
  });

  it('round-trips a y-up root view through its aim unchanged', () => {
    const flipped: View = { x: 10, y: 300, scale: { x: 1, y: -2 } };
    const ref = createRef<SceneCanvasApi>();
    const onFlipped = vi.fn<(v: View) => void>();
    const scene = createScene<D, 'main', P>({ systemLayers: [{ id: 'main' }] });
    render(<SceneCanvas scene={scene} layers={{}} width={400} height={300} view={flipped} onViewChange={onFlipped} ref={ref} />);
    const aim = ref.current!.aimOf(null)!;
    expect(aim.extent).toMatchObject({ x: 10, y: 150, width: 400, height: 150 });
    act(() => { ref.current!.setAim(null, aim); });
    expect(onFlipped).toHaveBeenLastCalledWith(flipped);
  });

  it('writes the root aim through onViewChange', () => {
    act(() => { api.current!.setAim(null, rectAim(null, { x: 40, y: 40, width: 400, height: 300 })); });
    expect(onViewChange).toHaveBeenLastCalledWith({ x: 40, y: 40, scale: { x: 1, y: 1 } });
  });

  it('answers false for an aim write with nowhere to go: a controlled root, or view, with no handler', () => {
    const ref = createRef<SceneCanvasApi>();
    const scene = createScene<D, 'main', P>({ systemLayers: [{ id: 'main' }] });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <SceneCanvas scene={scene} layers={{}} width={400} height={300} view={ROOT} ref={ref}>
        <CanvasView id="fixed" bounds={{ x: 0, y: 0, width: 100, height: 100 }} view={ROOT} />
        <CanvasView id="free" bounds={{ x: 100, y: 0, width: 100, height: 100 }} />
      </SceneCanvas>,
    );
    const aim = rectAim(null, { x: 40, y: 40, width: 400, height: 300 });
    let wrote: boolean[] = [];
    act(() => { wrote = [ref.current!.setAim(null, aim), ref.current!.setAim('fixed', aim), ref.current!.setAim('free', aim)]; });
    expect(wrote).toEqual([false, false, true]);
    expect(warn).not.toHaveBeenCalled();
    // The imperative write says the value went nowhere, not that it was forwarded.
    act(() => { ref.current!.setView({ x: 5, y: 5, scale: { x: 1, y: 1 } }); });
    expect(String(warn.mock.calls[0]![0])).toContain('setView ignored');
    warn.mockRestore();
  });
});
