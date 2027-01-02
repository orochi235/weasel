/** A canvas too large for the GPU: its lease keeps the size the renderer chose, and what it draws sees that density. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WeaselRenderer } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { leaseCanvasRenderer, paintedDpr, type CanvasRendererLease } from './canvasRenderer';
import { renderSceneToCanvas } from '../sceneView/sceneViewRender';
import { createScene } from '../../core/scene/scene';

const LIMIT = 1000;
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
/** 1600 × 400 as asked, 1000 × 250 as drawn. */
const size = { width: 800, height: 200, dpr: 2 };

/** A page canvas whose WebGL context draws at most `LIMIT` a side, its buffer as large as the canvas up to `given`. */
function limitedCanvas(given = Infinity): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const { gl } = createGLRecorder();
  const context = new Proxy(gl, {
    get(target, key) {
      if (key === 'canvas') return canvas;
      if (key === 'drawingBufferWidth') return Math.min(given, canvas.width);
      if (key === 'drawingBufferHeight') return Math.min(given, canvas.height);
      const value: unknown = Reflect.get(target, key);
      if (key !== 'getParameter') return value;
      return (name: number): unknown => (
        name === target.MAX_TEXTURE_SIZE || name === target.MAX_RENDERBUFFER_SIZE
          ? LIMIT : (value as (n: number) => unknown).call(target, name));
    },
  });
  canvas.getContext = ((kind: string) => (kind === 'webgl2' ? context : null)) as HTMLCanvasElement['getContext'];
  return canvas;
}

const leases: CanvasRendererLease[] = [];
const lease = (): CanvasRendererLease => {
  const made = leaseCanvasRenderer();
  leases.push(made);
  return made;
};
afterEach(() => {
  for (const l of leases.splice(0)) l.release();
  vi.restoreAllMocks();
});

describe('a canvas past the GPU\'s largest', () => {
  it('is sized once, and repainting it at the same size leaves it alone', () => {
    const canvas = limitedCanvas();
    const l = lease();
    const resize = vi.spyOn(WeaselRenderer.prototype, 'resize');
    for (let i = 0; i < 3; i++) expect(l.paint(canvas, [], VIEW, size)).toBe(true);
    expect([canvas.width, canvas.height]).toEqual([1000, 250]);
    expect(resize).not.toHaveBeenCalled();
    // React writes the CSS size back; the next paint puts the buffer right.
    canvas.width = 800;
    l.paint(canvas, [], VIEW, size);
    expect(resize).toHaveBeenCalledTimes(1);
    expect(canvas.width).toBe(1000);
  });

  it('answers the density it paints at, and the one it asks for before it has a renderer', () => {
    const canvas = limitedCanvas();
    expect(paintedDpr(canvas, 2)).toBe(2);
    lease().bind(canvas, size);
    expect(paintedDpr(canvas, 2)).toBe(1.25);
  });

  it('tells a scene drawn into it that density from the first frame', () => {
    const scene = createScene<object, 'a', { x: number; y: number; width: number; height: number }>({ systemLayers: [{ id: 'a' }] });
    scene.add({ kind: 'mark', layer: 'a', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const seen: number[] = [];
    renderSceneToCanvas({
      canvas: limitedCanvas(), scene, view: { x: 0, y: 0, scale: { x: 2, y: 2 } }, ...size,
      drawOne: (_node, _pose, _view, ctx) => { seen.push(ctx!.pixelScale!); return []; },
    });
    expect(seen).toEqual([2.5]);
  });
});

describe('a shared canvas its host sized past the GPU\'s largest', () => {
  it('refuses a tile, naming both sizes, and takes it once the host sizes it down', () => {
    const canvas = limitedCanvas(LIMIT);
    canvas.width = 1600;
    canvas.height = 400;
    const l = lease();
    const tile = { tile: { x: 400, y: 0 } };
    expect(() => l.bind(canvas, { width: 400, height: 200, dpr: 2 }, tile)).toThrow(RangeError);
    expect(() => l.bind(canvas, { width: 400, height: 200, dpr: 2 }, tile)).toThrow(/1600 × 400.*1000 × 400/);
    canvas.width = 800;
    canvas.height = 200;
    expect(l.bind(canvas, { width: 400, height: 200, dpr: 1 }, tile)).not.toBeNull();
  });
});
