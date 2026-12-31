import { Activity, StrictMode, useLayoutEffect, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, render, renderHook } from '@testing-library/react';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/posing/composePose';
import { asNodeId } from 'core/scene/types';
import type { SceneSource, SceneStream } from './streamScene';
import { useSceneStream } from './useSceneStream';

type Data = { fill: unknown };
const flush = () => new Promise<void>((r) => setImmediate(r));
const source: SceneSource<Data, 'main', RectPose> = {
  cellSize: 100,
  load: async (cell) => [{
    id: asNodeId(`n${cell.x}_${cell.y}`), kind: 'mark', layer: 'main',
    pose: { x: cell.box[0], y: cell.box[1], width: 10, height: 10 }, data: { fill: null },
  }],
};
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 150, height: 150 };

describe('useSceneStream', () => {
  it('never starts a handle disposed before its effect attaches', () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const observe = vi.spyOn(scene.history, 'observe');
    const load = vi.fn(source.load);
    const src = { ...source, load };
    function Probe() {
      const stream = useSceneStream(scene, src);
      useLayoutEffect(() => {
        stream.update(VIEW, DIMS);
        stream.dispose();
      }, [stream]);
      return null;
    }
    render(<StrictMode><Probe /></StrictMode>);
    expect(observe).not.toHaveBeenCalled();
    expect(load).not.toHaveBeenCalled();
  });

  it('leaves no history observer behind from a render StrictMode throws away', () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    let held = 0;
    const observe = scene.history.observe.bind(scene.history);
    scene.history.observe = (listener) => {
      const off = observe(listener);
      held++;
      return () => { held--; off(); };
    };
    const wrapper = ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>;
    const { unmount } = renderHook(() => useSceneStream(scene, source), { wrapper });
    expect(held).toBe(1);
    unmount();
    expect(held).toBe(0);
  });

  it('streams again once a hidden Activity shows it, after its effects were cleaned up', async () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    let stream: SceneStream | null = null;
    const Probe = () => { stream = useSceneStream(scene, source, { margin: 0 }); return null; };
    const { rerender } = render(<Activity mode="visible"><Probe /></Activity>);
    rerender(<Activity mode="hidden"><Probe /></Activity>);
    rerender(<Activity mode="visible"><Probe /></Activity>);
    const { update } = stream!;
    await act(async () => {
      update(VIEW, DIMS);
      for (let k = 0; k < 5; k++) await flush();
    });
    expect(scene.get(asNodeId('n0_0'))).toBeDefined();
    expect(stream!.stats().nodes).toBe(scene.nodes.size);
  });

  it('loads a new source where the view already is', async () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const other: SceneSource<Data, 'main', RectPose> = {
      cellSize: 100,
      load: async (cell) => [{
        id: asNodeId(`o${cell.x}_${cell.y}`), kind: 'mark', layer: 'main',
        pose: { x: cell.box[0], y: cell.box[1], width: 10, height: 10 }, data: { fill: null },
      }],
    };
    let stream: SceneStream | null = null;
    const Probe = ({ src }: { src: SceneSource<Data, 'main', RectPose> }) => { stream = useSceneStream(scene, src, { margin: 0 }); return null; };
    const { rerender } = render(<Probe src={source} />);
    await act(async () => {
      stream!.update(VIEW, DIMS);
      for (let k = 0; k < 5; k++) await flush();
    });
    expect(scene.get(asNodeId('n0_0'))).toBeDefined();
    rerender(<Probe src={other} />);
    await act(async () => { for (let k = 0; k < 5; k++) await flush(); });
    expect(scene.get(asNodeId('n0_0'))).toBeUndefined();
    expect(scene.get(asNodeId('o0_0'))).toBeDefined();
  });

  it('keeps its subscribers through a StrictMode rerun and a new source', async () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const other: SceneSource<Data, 'main', RectPose> = { cellSize: 100, load: async () => [] };
    let stream: SceneStream | null = null;
    const Probe = ({ src }: { src: SceneSource<Data, 'main', RectPose> }) => { stream = useSceneStream(scene, src, { margin: 0 }); return null; };
    const { rerender } = render(<StrictMode><Probe src={source} /></StrictMode>);
    let heard = 0;
    const off = stream!.subscribe(() => { heard++; });
    await act(async () => {
      stream!.update(VIEW, DIMS);
      for (let k = 0; k < 5; k++) await flush();
    });
    expect(heard).toBeGreaterThan(0);
    rerender(<StrictMode><Probe src={other} /></StrictMode>);
    const next = stream!;
    heard = 0;
    await act(async () => {
      next.update({ x: 300, y: 0, scale: { x: 1, y: 1 } }, DIMS);
      for (let k = 0; k < 5; k++) await flush();
    });
    expect(heard).toBeGreaterThan(0);
    expect(next.stats().cells).toBeGreaterThan(0);
    off();
  });
});
