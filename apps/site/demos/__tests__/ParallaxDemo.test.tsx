import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { worldPoseOf, type CanvasSize, type Scene } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { ParallaxDemo } from '../ParallaxDemo';

const held = vi.hoisted(() => ({
  scene: null as Scene<unknown, string, unknown> | null,
  view: null as View | null,
  onResize: null as ((size: CanvasSize) => void) | null,
}));
vi.mock('@weasel-js/core', async (importOriginal) => {
  const core = await importOriginal<typeof import('@weasel-js/core')>();
  return {
    ...core,
    useScene: (opts: never) => {
      const scene = core.useScene(opts);
      held.scene = scene as never;
      return scene;
    },
    SceneCanvas: (props: { view: View; onResize: (size: CanvasSize) => void }) => {
      held.view = props.view;
      held.onResize = props.onResize;
      return createElement(core.SceneCanvas, props as never);
    },
  };
});

// jsdom lays nothing out: the canvas measures the stage the demo opens at.
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ x: 0, y: 0, left: 0, top: 0, right: 600, bottom: 400, width: 600, height: 400, toJSON() {} }) as DOMRect,
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ParallaxDemo', () => {
  it('keeps a per-plane zoom toggle made while the intro plays', () => {
    const queued = new Map<number, FrameRequestCallback>();
    let nextId = 1;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { queued.set(nextId, cb); return nextId++; });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => { queued.delete(id); });
    let now = 0;
    const step = (ms: number): void => {
      now += ms;
      const due = [...queued.values()];
      queued.clear();
      act(() => { for (const cb of due) cb(now); });
    };
    const trees = () => held.scene!.layers.find((l) => l.id === 'trees')!.parallax!;

    render(<ParallaxDemo />);
    fireEvent.click(screen.getByRole('button', { name: 'play intro' }));
    step(16);
    step(200);
    const mid = trees().anchor!.x;
    expect(mid).toBeLessThan(0);
    act(() => { fireEvent.click(screen.getByRole('checkbox', { name: 'per-plane zoom' })); });
    // The toggle leaves the intro where it was rather than jumping it to its end.
    expect(trees()).toMatchObject({ zoom: 1.5, anchor: { x: mid } });
    step(200);
    expect(trees().zoom).toBe(1.5);
    for (let i = 0; i < 10; i++) step(200);
    expect(trees()).toMatchObject({ zoom: 1.5, anchor: { x: 0 } });
  });

  it('draws every tree part inside its tree, on the stage', () => {
    render(<ParallaxDemo />);
    const scene = held.scene!;
    type Rect = { x: number; y: number; width: number; height: number };
    const parts = [...scene.nodes.values()].filter((n) => n.layer === 'trees' && n.parent != null);
    expect(parts.length).toBeGreaterThan(0);
    for (const part of parts) {
      const tree = worldPoseOf(scene, part.parent!) as Rect;
      const at = worldPoseOf(scene, part.id) as Rect;
      expect(at.x, part.id).toBeGreaterThanOrEqual(tree.x);
      expect(at.y, part.id).toBeGreaterThanOrEqual(tree.y);
      expect(at.x + at.width, part.id).toBeLessThanOrEqual(tree.x + tree.width);
      expect(at.y + at.height, part.id).toBeLessThanOrEqual(tree.y + tree.height);
    }
  });

  it('keeps the ground on the stage when the zoom control zooms in', () => {
    render(<ParallaxDemo />);
    const field = screen.getByRole('spinbutton', { name: 'Zoom' });
    fireEvent.change(field, { target: { value: '300%' } });
    fireEvent.blur(field);
    const view = held.view!;
    expect(view.scale).toEqual({ x: 3, y: 3 });
    // The ground band spans world y 320–400 on a 400px stage, and panning is horizontal only.
    const screenY = (y: number) => (y - view.y) * view.scale.y;
    expect(screenY(320)).toBeLessThan(400);
    expect(screenY(400)).toBeCloseTo(400);
  });

  const groundOnStage = (view: View) => {
    const screenY = (y: number) => (y - view.y) * view.scale.y;
    expect(screenY(320)).toBeLessThan(400);
    expect(screenY(400)).toBeCloseTo(400);
  };

  it('keeps the ground on the stage when the wheel zooms in over the sky', () => {
    const { container } = render(<ParallaxDemo />);
    const canvas = container.querySelector('canvas')!;
    for (let i = 0; i < 5; i++) fireEvent.wheel(canvas, { deltaY: -100, ctrlKey: true, clientX: 300, clientY: 20 });
    expect(held.view!.scale.x).toBeGreaterThan(1);
    groundOnStage(held.view!);
  });

  it('keeps the ground on the bottom edge of a stage made taller, and zooms about that edge', () => {
    render(<ParallaxDemo />);
    act(() => { held.onResize!({ width: 600, height: 520 }); });
    const bottom = (view: View) => (400 - view.y) * view.scale.y;
    expect(bottom(held.view!)).toBeCloseTo(520);
    const field = screen.getByRole('spinbutton', { name: 'Zoom' });
    fireEvent.change(field, { target: { value: '200%' } });
    fireEvent.blur(field);
    expect(held.view!.scale.x).toBe(2);
    expect(bottom(held.view!)).toBeCloseTo(520);
    // Zoomed about the bottom center: world x 300 stays at screen x 300.
    expect((300 - held.view!.x) * 2).toBeCloseTo(300);
  });

  it('gives each hill one anchor per corner', () => {
    render(<ParallaxDemo />);
    const hills = [...held.scene!.nodes.values()].filter((n) => n.layer === 'hills');
    expect(hills.length).toBeGreaterThan(0);
    for (const hill of hills) {
      const { coords } = (hill.data as { path: { coords: Float32Array } }).path;
      const anchors = Array.from({ length: coords.length / 2 }, (_, i) => `${coords[2 * i]!.toFixed(3)},${coords[2 * i + 1]!.toFixed(3)}`);
      expect(new Set(anchors).size, hill.id).toBe(anchors.length);
    }
  });

  it('holds wheel zoom to the zoom control\'s range', () => {
    const { container } = render(<ParallaxDemo />);
    const canvas = container.querySelector('canvas')!;
    for (let i = 0; i < 60; i++) fireEvent.wheel(canvas, { deltaY: 200, ctrlKey: true, clientX: 300, clientY: 200 });
    expect(held.view!.scale.x).toBeCloseTo(0.5);
    for (let i = 0; i < 120; i++) fireEvent.wheel(canvas, { deltaY: -200, ctrlKey: true, clientX: 300, clientY: 200 });
    expect(held.view!.scale.x).toBeCloseTo(3);
  });

  it('keeps the ground on the stage through a middle-drag downward', () => {
    const { container } = render(<ParallaxDemo />);
    const canvas = container.querySelector('canvas')!;
    const at = (x: number, y: number) => ({ pointerId: 1, button: 1, buttons: 4, clientX: x, clientY: y, pointerType: 'mouse' });
    fireEvent.pointerDown(canvas, at(300, 100));
    for (let y = 120; y <= 300; y += 20) fireEvent.pointerMove(canvas, at(300 + (y - 100) / 4, y));
    fireEvent.pointerUp(canvas, at(345, 300));
    expect(held.view!.x).not.toBe(0);
    groundOnStage(held.view!);
  });
});
