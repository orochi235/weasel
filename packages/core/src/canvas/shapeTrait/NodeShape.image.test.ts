import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { findNodeShape, findShapeSilhouette } from './NodeShape';
import { defaultDrawOne } from '../nodeDraw/defaultDrawOne';
import { getImageBitmap, imageReadsDuring } from '@weasel-js/renderer';
import { __setImageLoaderForTests, _resetImageCacheForTests } from '@weasel-js/renderer/test-seams';
import type { Node } from 'core/scene/types';
import type { ImageNodeData, ImageRasterSize } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { WeaselRenderer } from '@weasel-js/renderer';
import { FLOATS_PER_VERTEX } from '@weasel-js/renderer/test-seams';

const fakeBitmap = (): ImageBitmap =>
  ({ width: 2, height: 2, close() {} } as unknown as ImageBitmap);

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

const POSE = { x: 10, y: 20, width: 30, height: 40 };

function imageNode(
  src: string,
  extra: Omit<ImageNodeData['image'], 'src'> = {},
): Node<unknown, string, unknown> {
  return {
    id: 'i1', kind: 'mark', layer: 'default', parent: null,
    pose: POSE, data: { image: { src, ...extra } },
  } as unknown as Node<unknown, string, unknown>;
}

describe('kit:image painter', () => {
  beforeEach(() => _resetImageCacheForTests());

  it('matches an image node (wins over the rect fallback)', () => {
    expect(findNodeShape(imageNode('a'))?.id).toBe('kit:image');
  });

  it('paints a placeholder path while the bitmap is not ready', () => {
    __setImageLoaderForTests(() => new Promise<ImageBitmap>(() => {}));
    const painter = findNodeShape(imageNode('a'))!;
    const cmds = painter.paint(imageNode('a'), POSE);
    expect(cmds).toHaveLength(1);
    expect(cmds[0].kind).toBe('path');
  });

  it('paints an ImageDrawCommand once the bitmap is ready', async () => {
    const bmp = fakeBitmap();
    __setImageLoaderForTests(async () => bmp);
    // Prime the cache: first read kicks off the load, then it resolves.
    expect(getImageBitmap('a')).toBeUndefined();
    await flush();
    expect(getImageBitmap('a')).toBe(bmp);

    const painter = findNodeShape(imageNode('a'))!;
    const cmds = painter.paint(imageNode('a'), POSE);
    expect(cmds).toHaveLength(1);
    expect(cmds[0]).toMatchObject({ kind: 'image', image: bmp, x: 10, y: 20, width: 30, height: 40 });
  });

  it('draws its previous picture while a new src decodes, then the new one', async () => {
    const old = fakeBitmap();
    const next = fakeBitmap();
    let land: (b: ImageBitmap) => void = () => {};
    __setImageLoaderForTests((src) => (src === 'old' ? Promise.resolve(old) : new Promise<ImageBitmap>((r) => { land = r; })));
    getImageBitmap('old');
    await flush();
    const swapped = imageNode('new', { previous: 'old' });
    const painter = findNodeShape(swapped)!;
    expect(painter.paint(swapped, POSE)[0]).toMatchObject({ kind: 'image', image: old });
    land(next);
    await flush();
    expect(painter.paint(swapped, POSE)[0]).toMatchObject({ kind: 'image', image: next });
  });

  it('draws an SVG previous picture as it is held, whatever size it is drawn at', async () => {
    const asked: string[] = [];
    const old = fakeBitmap();
    __setImageLoaderForTests((src) => {
      asked.push(src);
      return src === 'old.svg' ? Promise.resolve(old) : new Promise<ImageBitmap>(() => {});
    });
    getImageBitmap('old.svg');
    await flush();
    const node = imageNode('new', { previous: 'old.svg' });
    const { value, srcs } = imageReadsDuring(() => findNodeShape(node)!.paint(node, POSE, { pixelScale: 50 }));
    expect(value[0]).toMatchObject({ kind: 'image', image: old });
    expect(asked).toEqual(['old.svg', 'new']);
    expect(srcs).toEqual(['new']);
  });

  it('shows the placeholder, and loads nothing, for a previous picture that never decoded', () => {
    const asked: string[] = [];
    __setImageLoaderForTests((src) => { asked.push(src); return new Promise<ImageBitmap>(() => {}); });
    const node = imageNode('new', { previous: 'gone' });
    expect(findNodeShape(node)!.paint(node, POSE)[0]!.kind).toBe('path');
    expect(asked).toEqual(['new']);
  });

  it('shows the failure, not the previous picture, once the new src fails', async () => {
    __setImageLoaderForTests((src) => (src === 'old' ? Promise.resolve(fakeBitmap()) : Promise.reject(new Error('boom'))));
    getImageBitmap('old');
    const node = imageNode('new', { previous: 'old' });
    findNodeShape(node)!.paint(node, POSE);
    await flush();
    expect(findNodeShape(node)!.paint(node, POSE)[0]!.kind).toBe('path');
  });

  it('reports the pose rect as its silhouette', () => {
    expect(findShapeSilhouette(imageNode('a'), POSE)).toMatchObject({
      kind: 'rect', x: 10, y: 20, width: 30, height: 40,
    });
  });

  describe('NodePaintCtx.resolveImage', () => {
    it('uses the supplied resolver instead of the global cache', () => {
      const bmp = fakeBitmap();
      const painter = findNodeShape(imageNode('a'))!;
      const cmds = painter.paint(imageNode('a'), POSE, { resolveImage: () => bmp });
      expect(cmds).toHaveLength(1);
      expect(cmds[0]).toMatchObject({ kind: 'image', image: bmp, x: 10, y: 20, width: 30, height: 40 });
    });

    it('deterministic grey placeholder when the resolver returns undefined', async () => {
      // A supplied resolver is authoritative: no global-cache read, no ambient
      // load-status read — the fallback is always the single grey outline
      // (never the error variant, which depends on ambient state).
      // Prime src 'a' into ambient ERROR state first, so this test actually
      // proves the resolver bypasses the ambient read rather than merely
      // passing because the cache happens to be in a non-error state.
      __setImageLoaderForTests(() => Promise.reject(new Error('boom')));
      getImageBitmap('a');
      await flush();

      const painter = findNodeShape(imageNode('a'))!;
      const cmds = painter.paint(imageNode('a'), POSE, { resolveImage: () => undefined });
      expect(cmds).toHaveLength(1);
      expect(cmds[0]).toMatchObject({
        kind: 'path',
        path: { kind: 'rect', x: 10, y: 20, width: 30, height: 40 },
        stroke: { paint: { color: '#bbbbbb' }, width: 1 },
      });
    });
  });

  describe('source rect and flip', () => {
    const bitmap = (width: number, height: number): ImageBitmap =>
      ({ width, height, close() {} } as unknown as ImageBitmap);
    const paint = (extra: Omit<ImageNodeData['image'], 'src'>, bmp = bitmap(200, 100)) =>
      findNodeShape(imageNode('a', extra))!.paint(imageNode('a', extra), POSE, {
        resolveImage: () => bmp,
      });

    it('omits source and flips from the command when the data has none', () => {
      const [cmd] = paint({});
      expect(cmd).not.toHaveProperty('source');
      expect(cmd).not.toHaveProperty('flipX');
      expect(cmd).not.toHaveProperty('flipY');
    });

    it('scales a fractional source rect to the decoded bitmap', () => {
      const [cmd] = paint({ source: { x: 0.25, y: 0.5, width: 0.5, height: 0.25 } });
      expect(cmd).toMatchObject({
        kind: 'image', x: 10, y: 20, width: 30, height: 40,
        source: { x: 50, y: 50, width: 100, height: 25 },
      });
    });

    it('passes the flips through', () => {
      expect(paint({ flipX: true })[0]).toMatchObject({ flipX: true });
      expect(paint({ flipY: true })[0]).toMatchObject({ flipY: true });
    });

    it('reaches the quad as UVs over the source window, mirrored, with the quad on the pose', () => {
      const recorder = createGLRecorder();
      const r = new WeaselRenderer({ gl: recorder.gl, width: 800, height: 600, dpr: 1 });
      recorder.reset();
      r.render(paint({
        source: { x: 0.25, y: 0.5, width: 0.5, height: 0.25 }, flipX: true,
      }));
      const upload = recorder.calls.find(
        (c) => c.name === 'bufferSubData'
          && c.args[2] instanceof Float32Array
          && (c.args[2] as Float32Array).length >= FLOATS_PER_VERTEX * 4,
      );
      if (!upload) throw new Error('no image quad upload recorded');
      const v = upload.args[2] as Float32Array;
      const UV = 6;
      const br = 2 * FLOATS_PER_VERTEX;
      // Top-left and bottom-right corners: position, then UV.
      expect([v[0], v[1], v[br], v[br + 1]]).toEqual([10, 20, 40, 60]);
      expect([v[UV], v[UV + 1], v[br + UV], v[br + UV + 1]]).toEqual([0.75, 0.5, 0.25, 0.75]);
    });
  });

  describe('vector sources ask for a raster at the size they land at', () => {
    const SVG = 'data:image/svg+xml,%3Csvg%3E';
    afterEach(() => vi.unstubAllGlobals());

    /** Natural raster is 2×2; returns the sizes of every later raster request. */
    async function primed(): Promise<(ImageRasterSize | undefined)[]> {
      const sizes: (ImageRasterSize | undefined)[] = [];
      __setImageLoaderForTests((_src, size) => {
        sizes.push(size);
        return size ? new Promise<ImageBitmap>(() => {}) : Promise.resolve(fakeBitmap());
      });
      getImageBitmap(SVG);
      await flush();
      sizes.length = 0;
      return sizes;
    }

    it('sizes the raster from the pose and ctx.pixelScale', async () => {
      const sizes = await primed();
      findNodeShape(imageNode(SVG))!.paint(imageNode(SVG), POSE, { pixelScale: 4 });
      // 30×40 world units at 4px each = 120×160px; 80× a 2px raster → bucket 128.
      expect(sizes).toEqual([{ width: 256, height: 256 }]);
    });

    it('counts only the part of the bitmap a source rect shows', async () => {
      const sizes = await primed();
      const node = imageNode(SVG, { source: { x: 0, y: 0, width: 0.5, height: 0.5 } });
      findNodeShape(node)!.paint(node, POSE, { pixelScale: 4 });
      expect(sizes).toEqual([{ width: 512, height: 512 }]);
    });

    it('sizes each image edge under an anisotropic view', async () => {
      vi.stubGlobal('devicePixelRatio', 1);
      const sizes = await primed();
      const pose = { ...POSE, height: 200 };
      defaultDrawOne(imageNode(SVG), pose, { x: 0, y: 0, scale: { x: 4, y: 1 } });
      expect(sizes).toEqual([{ width: 256, height: 256 }]);
    });

    it('asks for nothing without a pixel scale', async () => {
      const sizes = await primed();
      findNodeShape(imageNode(SVG))!.paint(imageNode(SVG), POSE);
      expect(sizes).toEqual([]);
    });

    it('defaultDrawOne derives the pixel scale from the view and devicePixelRatio', async () => {
      vi.stubGlobal('devicePixelRatio', 1.5);
      const sizes = await primed();
      defaultDrawOne(imageNode(SVG), POSE, { x: 0, y: 0, scale: { x: 2, y: -2 } });
      // 3px per unit: 90×120px, 60× a 2px raster → bucket 64.
      expect(sizes).toEqual([{ width: 128, height: 128 }]);
    });
  });
});
