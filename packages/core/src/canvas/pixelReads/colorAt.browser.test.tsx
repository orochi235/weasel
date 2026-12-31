/**
 * `<SceneCanvas>`'s `colorAt` dep samples exactly: chrome painted over a node — here a selection-handle
 * square on a layer above the scene — shows on the canvas, and the sample still answers the node's own
 * color. jsdom has no WebGL2 to redraw with.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { createElement, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { SceneCanvas, createScene, readCanvasPixels, type RenderLayer, type SceneCanvasApi } from '@weasel-js/core';
import { useDepRegistry, type DepRegistry } from '@weasel-js/routing/react';
import { blur, registerProgram, type DrawCommand } from '@weasel-js/renderer';
import type { RectPose } from 'core/scene/posing/composePose';

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  root?.unmount();
  host?.remove();
  root = null;
  host = null;
});

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const settle = async () => { await frame(); await frame(); await frame(); };

const drawOne = ((_node: unknown, pose: RectPose): DrawCommand[] => [
  { kind: 'path', path: { kind: 'rect', ...pose }, fill: { paint: { kind: 'solid', color: '#ff0000' } } },
]) as never;

/** A handle-sized square at (40, 40), on a layer of the canvas's own above the scene. */
const handle: RenderLayer<unknown> = {
  id: 'handle', label: 'Handle', space: 'screen',
  draw: () => [{ kind: 'path', path: { kind: 'rect', x: 36, y: 36, width: 8, height: 8 }, fill: { paint: { kind: 'solid', color: '#0000ff' } } }],
};

/** Says where each fragment is, so a quad drawn anywhere but its own place reads as another color. */
const WHERE = registerProgram('color-at-browser-where', { glsl: { frag: `#version 300 es
precision highp float;
uniform vec2 u_fragOrigin;
in vec2 v_screen;
in vec2 v_uv;
out vec4 outColor;
void main() {
  outColor = vec4(v_screen.x / 100.0, (gl_FragCoord.y - u_fragOrigin.y) / 200.0, v_uv.y, 1.0);
}
` } });

function Capture({ onRegistry }: { onRegistry: (r: DepRegistry) => void }) {
  onRegistry(useDepRegistry());
  return null;
}

describe('colorAt on a real canvas', () => {
  it('answers the node under a handle drawn over it, not the handle', async () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({ kind: 'mark', layer: 'main', pose: { x: 10, y: 10, width: 60, height: 60 }, data: {} });
    const api = createRef<SceneCanvasApi>();
    let registry!: DepRegistry;
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    flushSync(() => root!.render(createElement(SceneCanvas, {
      scene, width: 100, height: 100, dpr: 2, ref: api,
      layers: { scene: { drawOne }, handle: { layer: handle, after: 'scene' } },
    } as never, createElement(Capture, { onRegistry: (r: DepRegistry) => { registry = r; } }))));
    await settle();

    // The canvas shows the handle at (40, 40)…
    const shown = await readCanvasPixels(api.current!.surface!, { x: 80, y: 80, width: 1, height: 1 });
    expect(Array.from(shown!)).toEqual([0, 0, 255, 255]);

    // …and the sample there is the node's own red; off the node, nothing.
    const colorAt = registry.get('colorAt')!;
    expect(await colorAt({ x: 40, y: 40 })).toBe('#ff0000');
    expect(await colorAt({ x: 90, y: 90 })).toBeNull();
  });

  it.each(['a custom shader', 'a blur'])('answers what %s paints where the canvas has it', async (what) => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({ kind: 'mark', layer: 'main', pose: { x: 5, y: 10, width: 30, height: 25 }, data: {} });
    const api = createRef<SceneCanvasApi>();
    let registry!: DepRegistry;
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    const shaded = (_node: unknown, pose: RectPose, view: { x: number; y: number; scale: { x: number; y: number } }): DrawCommand[] => {
      const box = {
        x: (pose.x - view.x) * view.scale.x, y: (pose.y - view.y) * view.scale.y,
        width: pose.width * view.scale.x, height: pose.height * view.scale.y,
      };
      if (what === 'a custom shader') return [{ kind: 'shader', program: WHERE, uniforms: {}, bounds: box }];
      // In world units: the two colors meet at screen x = 17.
      return [{
        kind: 'group', effects: blur({ radius: 12 }),
        children: [
          { kind: 'path', path: { kind: 'rect', x: -60, y: -60, width: 71.5, height: 220 }, fill: { paint: { kind: 'solid', color: '#ff0000' } } },
          { kind: 'path', path: { kind: 'rect', x: 11.5, y: -60, width: 150, height: 220 }, fill: { paint: { kind: 'solid', color: '#0000ff' } } },
        ],
      }];
    };
    flushSync(() => root!.render(createElement(SceneCanvas, {
      scene, width: 100, height: 100, dpr: 2, ref: api, view: { x: 3, y: 4, scale: { x: 2, y: 2 } },
      layers: { scene: { drawOne: shaded } },
    } as never, createElement(Capture, { onRegistry: (r: DepRegistry) => { registry = r; } }))));
    await settle();
    const seen = new Set<string>();
    for (const [x, y] of [[12, 20], [17, 30], [21, 35]] as const) {
      const shown = Array.from((await readCanvasPixels(api.current!.surface!, { x: x * 2, y: y * 2, width: 1, height: 1 }))!);
      expect(shown[3]).toBeGreaterThan(250);
      const sample = (await registry.get('colorAt')!({ x, y }))!;
      const got = [1, 3, 5].map((i) => Number.parseInt(sample.slice(i, i + 2), 16));
      got.forEach((c, i) => expect(Math.abs(c - shown[i]!), `${sample} against ${shown.join()}`).toBeLessThanOrEqual(4));
      seen.add(sample);
    }
    expect(seen.size).toBe(3);
  });
});
