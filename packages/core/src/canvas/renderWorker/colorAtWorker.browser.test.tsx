/** `<SceneCanvas worker>`'s `colorAt` answers what the worker's own `drawOne` paints, not the page's default. */
import { afterEach, describe, expect, it } from 'vitest';
import { createElement, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { SceneCanvas, asNodeId, createScene, type SceneCanvasApi } from '@weasel-js/core';
import { useDepRegistry, type DepRegistry } from '@weasel-js/routing/react';

type Pose = { x: number; y: number; width: number; height: number };

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = null;
  host = null;
});

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

function Capture({ onRegistry }: { onRegistry: (r: DepRegistry) => void }) {
  onRegistry(useDepRegistry());
  return null;
}

/** A node on each of three layers, `a` under `b` with `note` an annotation layer, all painted red by the page's default. */
function mount(extra: object = {}) {
  const scene = createScene<object, string, Pose>({
    systemLayers: [{ id: 'a' }, { id: 'b' }, { id: 'note', annotation: true } as never],
    initial: [
      { id: asNodeId('na'), kind: 'mark', layer: 'a', pose: { x: 10, y: 10, width: 40, height: 30 }, data: { fill: { paint: { kind: 'solid', color: '#ff0000' } } } },
      { id: asNodeId('nb'), kind: 'mark', layer: 'b', pose: { x: 30, y: 10, width: 40, height: 30 }, data: { fill: { paint: { kind: 'solid', color: '#ff0000' } } } },
      { id: asNodeId('nn'), kind: 'mark', layer: 'note', pose: { x: 10, y: 10, width: 10, height: 30 }, data: {} },
    ],
  });
  const api = createRef<SceneCanvasApi>();
  let registry!: DepRegistry;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  flushSync(() => root!.render(createElement(SceneCanvas, {
    scene, width: 100, height: 50, dpr: 2, ref: api,
    worker: () => new Worker(new URL('./testing/customDraw.worker.ts', import.meta.url), { type: 'module' }),
    ...extra,
  } as never, createElement(Capture, { onRegistry: (r: DepRegistry) => { registry = r; } }))));
  const at = async (x: number, y: number) => registry.get('colorAt')!({ x, y });
  /** Sample until the worker has its first frame. */
  const ready = async (x: number, y: number) => {
    for (let i = 0; i < 300; i++) {
      const c = await at(x, y);
      if (c !== null) return c;
      await frame();
    }
    return null;
  };
  return { scene, api, at, ready };
}

describe('colorAt under a render worker', () => {
  it("answers the worker's own painter, under the annotation over it, and nothing off the nodes", async () => {
    const { api, at, ready } = mount();
    expect(await ready(25, 20)).toBe('#00aa00');
    expect(await at(15, 20)).toBe('#00aa00');
    expect(await at(90, 45)).toBeNull();
    expect(await at(200, 20)).toBeNull();
    expect(await api.current!.worker!.colorAt({ x: 25, y: 20 })).toBe('#00aa00');
  });

  it('lays a layer from one worker over a layer from another', async () => {
    const between = { id: 'mid', label: 'mid', draw: () => [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 100, height: 50 }, fill: { paint: { kind: 'solid', color: '#ffffff' } } }] };
    const { ready } = mount({ layers: { mid: { layer: between, after: 'scene:a' } } });
    expect(await ready(25, 20)).toBe('#00aa00');
    // Half-opaque blue over the green beneath; the page's white between them is no part of the document.
    const mixed = (await ready(40, 20))!;
    const bytes = [1, 3, 5].map((i) => Number.parseInt(mixed.slice(i, i + 2), 16));
    for (const [i, want] of [0, 85, 128].entries()) expect(Math.abs(bytes[i]! - want)).toBeLessThanOrEqual(2);
  });

  it('answers where a moved node now is', async () => {
    const { scene, at, ready } = mount();
    await ready(25, 20);
    scene.setPose(asNodeId('na'), { x: 70, y: 10, width: 25, height: 30 });
    expect(await ready(90, 20)).toBe('#00aa00');
    expect(await at(15, 20)).toBeNull();
  });
});
