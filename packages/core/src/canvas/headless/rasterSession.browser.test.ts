/**
 * One raster session, two different scenes and sizes, in real WebGL2: each
 * render has to come back with its own pixels, not the previous render's
 * leftovers in a buffer the session reuses.
 */
import { describe, it, expect } from 'vitest';
import { CANVAS_CONTEXT_ATTRIBUTES, createScene, createRasterSession, renderSceneToPixels, type RasterImage } from '@weasel-js/core';
import type { RectPose } from 'core/scene/posing/composePose';
import { blur, registerProgram, type DrawCommand } from '@weasel-js/renderer';

interface Box { color: string }

const drawOne = (node: { data: Box }, p: RectPose): DrawCommand[] => [{
  kind: 'path',
  path: { kind: 'rect', x: p.x, y: p.y, width: p.width, height: p.height },
  fill: { paint: { kind: 'solid', color: node.data.color } },
} as DrawCommand];

function sceneOf(boxes: Array<RectPose & Box>) {
  const scene = createScene<Box, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  for (const { color, ...pose } of boxes) scene.add({ kind: 'mark', layer: 'main', pose, data: { color } });
  return scene;
}

function pixel(img: RasterImage, x: number, y: number): number[] {
  const i = (y * img.width + x) * 4;
  return Array.from(img.data.subarray(i, i + 4));
}

describe('raster session in a real browser', () => {
  it('reports a shader whose registered GLSL cannot compile', () => {
    const diagnostics: unknown[] = [];
    const session = createRasterSession({ report: (diagnostic) => diagnostics.push(diagnostic) });
    const program = registerProgram('raster-invalid-test', { glsl: { frag: `#version 300 es
precision highp float;
out vec4 color;
void main() { color = undeclaredColor; }
` } });
    try {
      session.renderCommands([{ kind: 'shader', program, uniforms: {}, bounds: { x: 0, y: 0, width: 8, height: 8 } }],
        { width: 8, height: 8 });
      expect(diagnostics).toEqual([expect.objectContaining({ kind: 'shader', subject: 'raster-invalid-test' })]);
    } finally {
      session.dispose();
    }
  });

  it('draws a window beyond the viewport limit like a small frame', () => {
    const canvas = new OffscreenCanvas(48, 32);
    const gl = canvas.getContext('webgl2', CANVAS_CONTEXT_ATTRIBUTES)!;
    const limit = (gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array)[0]!;
    const session = createRasterSession({ gl });
    const program = registerProgram('raster-wide-window-test', { glsl: { frag: `#version 300 es
precision highp float;
uniform vec2 u_fragOrigin;
uniform float u_start;
out vec4 color;
void main() {
  float x = gl_FragCoord.x - u_fragOrigin.x - u_start;
  color = x < 18.0 ? vec4(1.0, 0.0, 0.0, 1.0) : vec4(0.0, 0.0, 1.0, 1.0);
}
` } });
    const commands = (start: number): DrawCommand[] => [{
      kind: 'group', clip: { kind: 'rect', x: start + 8, y: 4, width: 30, height: 24 },
      effects: blur({ radius: 2 }),
      children: [{ kind: 'shader', program, uniforms: { u_start: start }, bounds: { x: start + 4, y: 2, width: 36, height: 28 } }],
    }];
    const size = { width: 48, height: 32 };
    try {
      const small = session.renderCommands(commands(0), size);
      const wide = session.renderCommands(commands(limit), size,
        { window: { x: limit, y: 0, dims: { width: limit + 48, height: 32, dpr: 1 } } });
      expect(pixel(wide, 12, 16)).toEqual(pixel(small, 12, 16));
      expect(pixel(wide, 32, 16)).toEqual(pixel(small, 32, 16));
      expect(pixel(wide, 3, 16)).toEqual([0, 0, 0, 0]);
      expect(pixel(small, 12, 16)).toEqual([255, 0, 0, 255]);
      expect(pixel(small, 32, 16)).toEqual([0, 0, 255, 255]);
    } finally {
      session.dispose();
    }
  });

  it('renders two different scenes through one session, each with its own pixels', () => {
    // Red on the left half of a 40×20 page.
    const left = sceneOf([{ x: 0, y: 0, width: 20, height: 20, color: '#ff0000' }]);
    // Blue across the bottom of a taller 30×50 page, larger than the first
    // render, so the session's canvas has to grow.
    const bottom = sceneOf([{ x: 0, y: 25, width: 30, height: 25, color: '#0000ff' }]);

    const session = createRasterSession();
    try {
      const a = session.render({
        scene: left, drawOne: drawOne as never, background: '#ffffff',
        sourceRect: { x: 0, y: 0, width: 40, height: 20 }, scale: { x: 1, y: 1 },
      });
      const b = session.render({
        scene: bottom, drawOne: drawOne as never, background: '#ffffff',
        sourceRect: { x: 0, y: 0, width: 30, height: 50 }, scale: { x: 1, y: 1 },
      });
      const again = session.render({
        scene: left, drawOne: drawOne as never, background: '#ffffff',
        sourceRect: { x: 0, y: 0, width: 40, height: 20 }, scale: { x: 1, y: 1 },
      });

      expect([a.width, a.height]).toEqual([40, 20]);
      expect(pixel(a, 5, 10)).toEqual([255, 0, 0, 255]);
      expect(pixel(a, 35, 10)).toEqual([255, 255, 255, 255]);

      expect([b.width, b.height]).toEqual([30, 50]);
      expect(pixel(b, 15, 10)).toEqual([255, 255, 255, 255]);
      expect(pixel(b, 15, 40)).toEqual([0, 0, 255, 255]);
      // Where the first render put red, the second has none.
      expect(pixel(b, 5, 5)).toEqual([255, 255, 255, 255]);

      // Back to the smaller page on the grown canvas: the same bytes as the
      // first time.
      expect(Array.from(again.data)).toEqual(Array.from(a.data));
    } finally {
      session.dispose();
    }
  });
});

describe('a window reaching past its frame', () => {
  const fill = (color: string): DrawCommand[] => [{
    kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 40, height: 20 }, fill: { paint: { kind: 'solid', color } },
  } as DrawCommand];

  it('is transparent out there, whatever the session drew before', () => {
    const session = createRasterSession();
    try {
      session.renderCommands(fill('#0000ff'), { width: 40, height: 20 });
      const img = session.renderCommands(fill('#ff0000'), { width: 40, height: 20 }, {
        window: { x: 20, y: 0, dims: { width: 40, height: 20, dpr: 1 } },
      });
      expect(pixel(img, 10, 10)).toEqual([255, 0, 0, 255]);
      expect(pixel(img, 30, 10)).toEqual([0, 0, 0, 0]);
    } finally {
      session.dispose();
    }
  });
});

describe('one-shot renders in a loop', () => {
  // Chromium keeps 16 live contexts per page and loses the oldest for a 17th.
  // Fourteen idle ones stand in for a longer loop, which compiles every
  // program again on each pass: with the canvas on the page that is 16, so a
  // second pass is the 17th if the first kept its context.
  // Alone this takes about 0.5 s; beside the rest of the browser project it took
  // 15 to 19 s on fleet nodes, so the limit covers that wait, not the work.
  it('do not push a canvas already on the page out of its context', { timeout: 45_000 }, () => {
    const onPage = document.createElement('canvas');
    document.body.appendChild(onPage);
    // Contexts nothing renders into, held only to fill Chromium's quota; their attributes don't matter.
    // eslint-disable-next-line no-restricted-syntax
    const gl = onPage.getContext('webgl2')!;
    // eslint-disable-next-line no-restricted-syntax
    const idle = Array.from({ length: 14 }, () => document.createElement('canvas').getContext('webgl2')!);
    const scene = sceneOf([{ x: 0, y: 0, width: 4, height: 4, color: '#ff0000' }]);
    try {
      for (let i = 0; i < 2; i++) {
        renderSceneToPixels({
          scene, drawOne: drawOne as never, sourceRect: { x: 0, y: 0, width: 4, height: 4 }, scale: { x: 1, y: 1 },
        });
      }
      expect(gl.isContextLost()).toBe(false);
    } finally {
      onPage.remove();
      for (const ctx of idle) ctx.getExtension('WEBGL_lose_context')?.loseContext();
    }
  });
});
