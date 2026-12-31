/**
 * A tiled layer of translucent paint fading from one level to the next on a real renderer: every frame
 * shows the paint as it is drawn live, neither doubled where the two levels overlap nor thinned, with no
 * line where tiles meet.
 */
import { afterEach, expect, it } from 'vitest';
import { WeaselRenderer, viewToMat3, type DrawCommand } from '@weasel-js/renderer';
import { createTileHost } from 'core/layers/tileHost';
import { drawLayers, type RenderLayer } from 'core/layers/render';
import type { View } from 'core/viewport/view';
import { CANVAS_CONTEXT_ATTRIBUTES } from '../backend/contextAttributes';

const W = 160, H = 120;
let free = () => {};
afterEach(() => { free(); });

const paint: DrawCommand = {
  kind: 'path', path: { kind: 'rect', x: -1000, y: -1000, width: 4000, height: 4000 }, fill: { paint: { kind: 'solid', color: 'rgba(255, 0, 0, 0.5)' } },
};
const ground: RenderLayer<null> = {
  id: 'ground', label: 'ground', space: 'screen',
  draw: () => [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: W, height: H }, fill: { paint: { kind: 'solid', color: '#0000ff' } } }],
};

it('shows translucent paint unchanged through a level crossfade, seam and all', () => {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const gl = canvas.getContext('webgl2', { ...CANVAS_CONTEXT_ATTRIBUTES, preserveDrawingBuffer: true })!;
  const renderer = new WeaselRenderer({ gl, canvas, width: W, height: H, dpr: 1 });
  free = () => renderer.dispose();
  let now = 0;
  const host = createTileHost(renderer.tiles, { ms: Infinity, tiles: 100 }, () => now);
  const layer: RenderLayer<null> = { id: 'glass', label: 'glass', tiles: { tilePx: 64, fadeMs: 100 }, draw: () => [paint] };
  const frame = (scale: number, ms: number): { off: number; mixed: boolean } => {
    now += ms;
    const view: View = { x: 3.3, y: 1.7, scale: { x: scale, y: scale } };
    const cmds = drawLayers([ground, layer], null, {}, undefined, view, { width: W, height: H, dpr: 1 }, undefined, undefined, undefined, undefined, false, host);
    renderer.render(cmds, viewToMat3(view));
    const px = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let off = 0;
    for (let i = 0; i < px.length; i += 4) off = Math.max(off, Math.abs(px[i]! - 128), px[i + 1]!, Math.abs(px[i + 2]! - 127), 255 - px[i + 3]!);
    return { off, mixed: JSON.stringify(cmds).includes('"isolate":true') };
  };
  for (let i = 0; i < 4; i++) frame(0.9, 1000);
  expect(frame(0.9, 1000).off).toBeLessThanOrEqual(3);
  frame(1.7, 16);
  let mixed = 0;
  for (let i = 0; i < 8; i++) {
    const f = frame(1.7, 16);
    expect(f.off).toBeLessThanOrEqual(4);
    if (f.mixed) mixed++;
  }
  expect(mixed).toBeGreaterThanOrEqual(4);
  expect(host.owesFrame()).toBe(false);
});
