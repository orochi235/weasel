/** An id read of a canvas with a tiled layer names that layer's nodes, though its tiles carry no ids. */
import { afterEach, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { createRef } from 'react';
import { WeaselRenderer } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { createScene } from 'core/scene/scene';
import { asNodeId, type RectPose } from 'core/scene/types';
import { SceneCanvas } from '../SceneCanvas/SceneCanvas';
import type { SceneCanvasApi } from '@weasel-js/core';

afterEach(() => { vi.restoreAllMocks(); });

it('reads the ids of a tiled layer\'s nodes', async () => {
  const rec = createGLRecorder();
  HTMLCanvasElement.prototype.getContext = (function (this: HTMLCanvasElement, kind: string) {
    if (kind !== 'webgl2') return null;
    return new Proxy(rec.gl, { get: (gl, prop) => (prop === 'canvas' ? this : Reflect.get(gl, prop)) });
  }) as HTMLCanvasElement['getContext'];
  const renderIds = vi.spyOn(WeaselRenderer.prototype, 'renderIds').mockImplementation(() => null as never);
  const scene = createScene<object, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: [{ id: asNodeId('a'), kind: 'mark', layer: 'main', pose: { x: 10, y: 10, width: 30, height: 30 }, data: {} }],
  });
  const ref = createRef<SceneCanvasApi>();
  render(<SceneCanvas ref={ref} scene={scene} width={100} height={80} dpr={1} tiles={{ main: { tilePx: 64, fadeMs: 0 } }} />);
  for (let i = 0; i < 10; i++) await act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));
  ref.current!.readIdsSync({ x: 0, y: 0, width: 100, height: 80 });
  const read = JSON.stringify(renderIds.mock.calls[0]![0]);
  expect(read).toContain('"pickId"');
  expect(read).not.toContain('"kind":"tile"');
  // With the programs that frame was painted with, not a shader re-registered since.
  expect(renderIds.mock.calls[0]![2]).toMatchObject({ drawnPrograms: true });
});

it('reads the frame on the canvas: an edit since the last paint is painted before its ids are read', async () => {
  const rec = createGLRecorder();
  HTMLCanvasElement.prototype.getContext = (function (this: HTMLCanvasElement, kind: string) {
    if (kind !== 'webgl2') return null;
    return new Proxy(rec.gl, { get: (gl, prop) => (prop === 'canvas' ? this : Reflect.get(gl, prop)) });
  }) as HTMLCanvasElement['getContext'];
  const renderIds = vi.spyOn(WeaselRenderer.prototype, 'renderIds').mockImplementation(() => null as never);
  const paints = vi.spyOn(WeaselRenderer.prototype, 'render');
  const a = asNodeId('a');
  const scene = createScene<object, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: [{ id: a, kind: 'mark', layer: 'main', pose: { x: 10, y: 10, width: 30, height: 30 }, data: {} }],
  });
  const ref = createRef<SceneCanvasApi>();
  render(<SceneCanvas ref={ref} scene={scene} width={100} height={80} dpr={1} tiles={{ main: { tilePx: 64, fadeMs: 0 } }} />);
  for (let i = 0; i < 10; i++) await act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));

  act(() => { scene.setPose(a, { x: 50, y: 30, width: 30, height: 30 }); });
  const before = paints.mock.calls.length;
  ref.current!.readIdsSync({ x: 0, y: 0, width: 100, height: 80 });
  // The moved node's frame was painted in place, and the read is built from that frame.
  expect(paints.mock.calls.length).toBeGreaterThan(before);
  expect(paints.mock.invocationCallOrder.at(-1)!).toBeLessThan(renderIds.mock.invocationCallOrder.at(-1)!);
  expect(JSON.stringify(renderIds.mock.calls.at(-1)![0])).toContain('"x":50');

  // A second read of the same frame paints nothing more.
  const after = paints.mock.calls.length;
  ref.current!.readIdsSync({ x: 0, y: 0, width: 100, height: 80 });
  expect(paints.mock.calls.length).toBe(after);
});

it('discards the id frame at zero width and replaces it when the canvas grows', async () => {
  const rec = createGLRecorder();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement, kind: string) {
    if (kind !== 'webgl2') return null;
    return new Proxy(rec.gl, { get: (gl, prop) => (prop === 'canvas' ? this : Reflect.get(gl, prop)) });
  } as HTMLCanvasElement['getContext']);
  const buffer = { x: 0, y: 0, width: 1, height: 1, data: Uint32Array.of(1) };
  vi.spyOn(WeaselRenderer.prototype, 'renderIds').mockReturnValue(buffer);
  const scene = createScene<object, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: [{ id: asNodeId('a'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 30, height: 30 }, data: {} }],
  });
  const ref = createRef<SceneCanvasApi>();
  const ui = (width: number) => <SceneCanvas ref={ref} scene={scene} width={width} height={80} dpr={1} />;
  const { rerender } = render(ui(100));
  const nextFrame = () => act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
  await nextFrame();
  expect(ref.current!.readIdsSync(buffer)).toBe(buffer);
  rerender(ui(0));
  await nextFrame();
  expect(ref.current!.readIdsSync(buffer)).toBeNull();
  expect(await ref.current!.readIds(buffer)).toBeNull();
  rerender(ui(100));
  await nextFrame();
  expect(ref.current!.readIdsSync(buffer)).toBe(buffer);
});
