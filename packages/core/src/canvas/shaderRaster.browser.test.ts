/** A custom shader draws in an offscreen raster over the same shapes as a path with its bounds, at any pixel ratio. */
import { describe, expect, it } from 'vitest';
import { commandRasterizer, createRasterSession, renderLayersToPixels, type RasterImage, type RenderLayer } from '@weasel-js/core';
import { registerProgram, type DrawCommand } from '@weasel-js/renderer';

const RED = registerProgram('shader-raster-red', { glsl: { frag: `#version 300 es
precision highp float;
out vec4 outColor;
void main() { outColor = vec4(1.0, 0.0, 0.0, 1.0); }
` } });

const bounds = { x: 10, y: 12, width: 20, height: 8 };
const shader: DrawCommand = { kind: 'shader', program: RED, uniforms: {}, bounds };
const path: DrawCommand = { kind: 'path', path: { kind: 'rect', ...bounds }, fill: { paint: { kind: 'solid', color: '#ff0000' } } };

/** The box of `image`'s opaque pixels. */
function painted({ width, data }: RasterImage): number[] {
  const at = [...data.keys()].filter((i) => i % 4 === 3 && data[i]! > 200).map((i) => (i - 3) / 4);
  const xs = at.map((i) => i % width);
  const ys = at.map((i) => Math.floor(i / width));
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

describe('a custom shader in an offscreen raster', () => {
  it('lands where a layer raster puts a path', () => {
    const draw = (cmd: DrawCommand) => {
      const layer: RenderLayer<unknown> = { id: 'l', label: 'l', space: 'screen', draw: () => [cmd] };
      return painted(renderLayersToPixels({
        layers: [layer], data: null, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, size: { width: 50, height: 40 }, pixelRatio: 2,
      }));
    };
    expect(draw(path)).toEqual([20, 24, 59, 39]);
    expect(draw(shader)).toEqual([20, 24, 59, 39]);
  });

  it('lands where a command rasterizer puts a path, in a rect away from the origin', async () => {
    const session = createRasterSession();
    try {
      const draw = async (cmd: DrawCommand) => painted(
        await commandRasterizer(session)([{ kind: 'group', children: [cmd] }], { x: 5, y: 6, width: 40, height: 30 }, 2, undefined));
      expect(await draw(path)).toEqual([10, 12, 49, 27]);
      expect(await draw(shader)).toEqual([10, 12, 49, 27]);
    } finally {
      session.dispose();
    }
  });
});
