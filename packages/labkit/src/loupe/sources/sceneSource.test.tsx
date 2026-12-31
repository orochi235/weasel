import { act, render } from '@testing-library/react';
import { screenToWorld, viewToTransform } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { loupeInnerView } from '@weasel-js/loupe';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LensSourceRequest } from './lensSource';
import { RenderSourcePortals } from './renderSource';
import { createSceneSource, NO_SCENE, type SceneViewSource } from './sceneSource';

const drawn = vi.hoisted(() => [] as { view: View; width: number; height: number; dpr?: number }[]);

vi.mock('@weasel-js/core', async (original) => ({
  ...(await original<typeof import('@weasel-js/core')>()),
  SceneViewCanvas: (props: { view: View; width: number; height: number; dpr?: number }) => {
    drawn.push(props);
    return <canvas className="lk-loupe__canvas" />;
  },
}));

const request: LensSourceRequest<null> = {
  lensId: 'a',
  reticle: { x: 130, y: 70 },
  factor: 4,
  size: { width: 80, height: 60 },
  slotScale: { x: 1, y: 1 },
  conditions: null,
  dpr: 1,
};

function hostAt(left: number, top: number): HTMLElement {
  const el = document.createElement('div');
  el.getBoundingClientRect = () =>
    ({
      left,
      top,
      width: 200,
      height: 100,
      right: left + 200,
      bottom: top + 100,
      x: left,
      y: top,
    }) as DOMRect;
  document.body.append(el);
  return el;
}

const outer: View = { x: 10, y: -5, scale: { x: 2, y: 2 } };

function specOf(view: View | (() => View)): SceneViewSource<unknown, string, unknown> {
  return { scene: {} as never, view, drawOne: () => [] };
}

afterEach(() => {
  drawn.length = 0;
  document.body.replaceChildren();
});

describe('createSceneSource', () => {
  it('re-renders the scene through a view centered on the reticle’s world point at factor × the outer zoom', () => {
    const host = hostAt(100, 50);
    const source = createSceneSource<null, unknown, string, unknown>({
      spec: () => specOf(outer),
      host: () => host,
    });
    render(<RenderSourcePortals source={source} />);
    const slot = document.createElement('div');
    act(() => {
      source.attach(slot, request);
    });
    expect(slot.querySelector('canvas')).not.toBeNull();
    const [wx, wy] = screenToWorld(30, 20, viewToTransform(outer));
    const expected = loupeInnerView(
      { x: wx, y: wy },
      outer,
      { x: 0, y: 0, width: 80, height: 60 },
      4,
    );
    expect(drawn.at(-1)).toMatchObject({ view: expected, width: 80, height: 60 });
    expect(drawn.at(-1)?.view.scale).toEqual({ x: 8, y: 8 });
  });

  it('is unavailable while its spec has no scene, so a lens falls back', () => {
    let spec: SceneViewSource<unknown, string, unknown> | null = null;
    for (const onFrame of [undefined, () => {}]) {
      let host: HTMLElement | null = null;
      const source = createSceneSource<null, unknown, string, unknown>({
        spec: () => spec,
        host: () => host,
        onFrame,
      });
      spec = null;
      expect(source.status()).toBe(NO_SCENE);
      spec = specOf(outer);
      expect(source.status()).toBe(NO_SCENE);
      host = hostAt(0, 0);
      expect(source.status()).toBe(true);
    }
  });

  it('renders at the DPR the lens asks for', () => {
    const host = hostAt(0, 0);
    const source = createSceneSource<null, unknown, string, unknown>({
      spec: () => specOf(outer),
      host: () => host,
    });
    render(<RenderSourcePortals source={source} />);
    act(() => {
      source.attach(document.createElement('div'), { ...request, dpr: 3 });
    });
    expect(drawn.at(-1)?.dpr).toBe(3);
  });

  it('follows a camera given as a thunk while a lens is attached', () => {
    const host = hostAt(0, 0);
    let view = outer;
    const frames: (() => void)[] = [];
    const source = createSceneSource<null, unknown, string, unknown>({
      spec: () => specOf(() => view),
      host: () => host,
      onFrame: (run) => frames.push(run),
    });
    render(<RenderSourcePortals source={source} />);
    const slot = document.createElement('div');
    let handle!: ReturnType<typeof source.attach>;
    act(() => {
      handle = source.attach(slot, request);
    });
    act(() => frames.shift()?.());
    view = { ...outer, x: 40 };
    act(() => frames.shift()?.());
    expect(drawn.at(-1)?.view.x).not.toBe(drawn[0].view.x);
    act(() => handle.detach());
    frames.shift()?.();
    expect(frames).toHaveLength(0);
  });

  it('follows a camera thunk that moves one view object in place', () => {
    const host = hostAt(0, 0);
    const view: View = { x: 10, y: -5, scale: { x: 2, y: 2 } };
    const frames: (() => void)[] = [];
    const source = createSceneSource<null, unknown, string, unknown>({
      spec: () => specOf(() => view),
      host: () => host,
      onFrame: (run) => frames.push(run),
    });
    render(<RenderSourcePortals source={source} />);
    act(() => {
      source.attach(document.createElement('div'), request);
    });
    act(() => frames.shift()?.());
    const before = drawn.length;
    view.x = 40;
    view.scale.x = 3;
    act(() => frames.shift()?.());
    expect(drawn.length).toBeGreaterThan(before);
    expect(drawn.at(-1)?.view.scale.x).toBe(12);
  });

  it('keeps following once the spec turns back into a camera thunk', () => {
    const host = hostAt(0, 0);
    let view = outer;
    let spec: SceneViewSource<unknown, string, unknown> | null = specOf(() => view);
    const frames: (() => void)[] = [];
    const source = createSceneSource<null, unknown, string, unknown>({
      spec: () => spec,
      host: () => host,
      onFrame: (run) => frames.push(run),
    });
    render(<RenderSourcePortals source={source} />);
    const slot = document.createElement('div');
    const changed = vi.fn();
    source.subscribe(changed);
    act(() => {
      source.attach(slot, request);
    });
    act(() => frames.shift()?.());
    changed.mockClear();
    spec = specOf({ ...outer, scale: { x: 3, y: 3 } });
    act(() => frames.shift()?.());
    expect(drawn.at(-1)?.view.scale.x).toBe(12);
    expect(changed).toHaveBeenCalledOnce();
    changed.mockClear();
    spec = null;
    act(() => frames.shift()?.());
    expect(slot.querySelector('canvas')).toBeNull();
    expect(changed).toHaveBeenCalledOnce();
    spec = specOf(outer);
    act(() => frames.shift()?.());
    spec = specOf(() => view);
    act(() => frames.shift()?.());
    view = { ...outer, x: 40 };
    const before = drawn.length;
    act(() => frames.shift()?.());
    expect(drawn.length).toBeGreaterThan(before);
  });
});
