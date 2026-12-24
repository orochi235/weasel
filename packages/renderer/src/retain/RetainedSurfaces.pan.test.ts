/**
 * A retained surface standing in for its group moved, against the recording
 * context: which moves composite the old pixels shifted, which draw straight
 * through, and which draw again with a margin. The pixels themselves are
 * `retained.pan.browser.test.ts`'s.
 */
import { describe, expect, it } from 'vitest';
import { mat3, type GlMat3 } from '@weasel-js/geom';
import { createGLRecorder } from '../testing/glRecorder';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import { PAN_MARGIN, RetainedSurfaces } from './RetainedSurfaces';
import type { RetainedKey } from './retainedKey';
import type { DeviceBox } from './contentBounds';
import type { DrawCommand } from '../DrawCommand';

const W = 800;
const H = 600;
const SCALE = 2;
const CHILDREN: DrawCommand[] = [];
const BUFFER = { x: 0, y: 0, width: W, height: H };
const MX = Math.round(W * PAN_MARGIN);
const MY = Math.round(H * PAN_MARGIN);
const GROWN = { x: -MX, y: -MY, width: W + 2 * MX, height: H + 2 * MY };

/** A key whose transform and view matrix both translate by `tx, ty` CSS px. */
function keyAt(tx: number, ty: number, zoom = 1): RetainedKey {
  const m: GlMat3 = mat3.scaled(mat3.translated(mat3.identity(), tx, ty), zoom, zoom);
  return {
    children: CHILDREN, transform: m, alpha: 1, colorMatrix: new Float32Array(20),
    viewMatrix: m.slice(), clips: [],
  };
}

/** Content running well past every edge of the buffer. */
const WIDE: DeviceBox = { x0: -2000, y0: -2000, x1: 3000, y1: 3000 };

function drawn(store: RetainedSurfaces, box: DeviceBox, window = BUFFER, at = keyAt(0, 0)) {
  store.beginFrame([]);
  const rect = { x: Math.max(window.x, box.x0), y: Math.max(window.y, box.y0), width: 0, height: 0 };
  rect.width = Math.min(window.x + window.width, box.x1) - rect.x;
  rect.height = Math.min(window.y + window.height, box.y1) - rect.y;
  store.reserve('a', W, H, rect, true, { box, window })!.commit(at);
  store.endFrame();
}

describe('a retained surface through a pan', () => {
  it('composites its pixels shifted for a whole-pixel move it covers', () => {
    const store = new RetainedSurfaces(webglDevice(createGLRecorder().gl), Infinity);
    drawn(store, { x0: 100, y0: 100, x1: 200, y1: 150 });
    store.beginFrame([]);
    // 3.5 CSS px at 2x is 7 device px.
    const found = store.lookup('a', W, H, keyAt(3.5, -10), true, SCALE);
    expect(found).toMatchObject({ kind: 'kept', pixels: { texture: expect.anything(), rect: { x: 107, y: 80, width: 100, height: 50 } } });
    expect(store.composited).toBe(1);
  });

  it('draws again with a margin once a move outruns what was drawn', () => {
    const store = new RetainedSurfaces(webglDevice(createGLRecorder().gl), Infinity);
    drawn(store, WIDE);
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(1, 0), true, SCALE)).toEqual({ kind: 'redraw', window: GROWN });
  });

  it('then stands in for moves within the margin, and not past it', () => {
    const store = new RetainedSurfaces(webglDevice(createGLRecorder().gl), Infinity);
    drawn(store, WIDE, GROWN);
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(MX / SCALE, -MY / SCALE), true, SCALE)).toMatchObject({ kind: 'kept' });
    expect(store.lookup('a', W, H, keyAt(MX / SCALE + 0.5, 0), true, SCALE)).toEqual({ kind: 'redraw', window: GROWN });
  });

  it('gives up the surface of a group drawn straight through on a fractional move to make room', () => {
    const box = { x0: 100, y0: 100, x1: 200, y1: 150 };
    const store = new RetainedSurfaces(webglDevice(createGLRecorder().gl), 100 * 50 * 4);
    drawn(store, box);
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(0.3, 0), true, SCALE)).toEqual({ kind: 'through' });
    expect(store.reserve('b', W, H, { x: 0, y: 0, width: 100, height: 50 })).not.toBeNull();
  });

  it('gives up a surface too small for where its group panned to once the budget refuses a new one', () => {
    const bytes = 100 * 50 * 4;
    const store = new RetainedSurfaces(webglDevice(createGLRecorder().gl), bytes);
    // All but 100 px of the group is off the left edge; the pan brings it into view and stops.
    const box = { x0: -700, y0: 100, x1: 100, y1: 150 };
    drawn(store, box);
    for (let frame = 0; frame < 2; frame++) {
      store.beginFrame([]);
      const found = store.lookup('a', W, H, keyAt(300, 0), true, SCALE);
      expect(found.kind).toBe('redraw');
      const { window } = found as { window: typeof BUFFER };
      expect(store.reserve('a', W, H, { x: 0, y: 100, width: 700, height: 50 }, true,
        { box: { x0: -100, y0: 100, x1: 700, y1: 150 }, window })).toBeNull();
      expect(store.reserve('b', W, H, { x: 700, y: 0, width: 100, height: 50 }) !== null).toBe(true);
      store.endFrame();
    }
  });

  it('draws a fractional move straight through, and again once it holds a frame', () => {
    const store = new RetainedSurfaces(webglDevice(createGLRecorder().gl), Infinity);
    drawn(store, WIDE, GROWN);
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(0.3, 0), true, SCALE)).toEqual({ kind: 'through' });
    expect(store.declined).toBe(1);
    store.endFrame();
    // Kept through the frame that did not use it.
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(1, 0), true, SCALE)).toMatchObject({ kind: 'kept' });
    store.endFrame();
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(1.3, 0), true, SCALE)).toEqual({ kind: 'through' });
    store.endFrame();
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(1.3, 0), true, SCALE)).toEqual({ kind: 'redraw', window: GROWN });
  });

  it('never shifts a surface for a zoom, or for a group that may not move', () => {
    const store = new RetainedSurfaces(webglDevice(createGLRecorder().gl), Infinity);
    drawn(store, { x0: 100, y0: 100, x1: 200, y1: 150 });
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(0, 0, 1.5), true, SCALE)).toEqual({ kind: 'redraw', window: BUFFER });
  });

  it('draws a group that may not move straight through while it moves, and again once it holds', () => {
    const store = new RetainedSurfaces(webglDevice(createGLRecorder().gl), Infinity);
    drawn(store, { x0: 100, y0: 100, x1: 200, y1: 150 });
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(1, 0))).toEqual({ kind: 'through' });
    store.endFrame();
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(1, 0))).toEqual({ kind: 'redraw', window: BUFFER });
  });

  it('never shifts one whose view matrix stays put while the transform moves', () => {
    const store = new RetainedSurfaces(webglDevice(createGLRecorder().gl), Infinity);
    drawn(store, { x0: 100, y0: 100, x1: 200, y1: 150 });
    store.beginFrame([]);
    const k = { ...keyAt(1, 0), viewMatrix: mat3.identity() };
    expect(store.lookup('a', W, H, k, true, SCALE)).toMatchObject({ kind: 'redraw' });
  });

  it('cuts a margin that does not fit the budget back to the buffer, and then draws a pan straight through', () => {
    const store = new RetainedSurfaces(webglDevice(createGLRecorder().gl), W * H * 4);
    drawn(store, WIDE);
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(1, 0), true, SCALE)).toEqual({ kind: 'redraw', window: GROWN });
    const draw = store.reserve('a', W, H, GROWN, true, { box: WIDE, window: GROWN })!;
    expect(draw.rect).toEqual(BUFFER);
    expect(store.declined).toBe(0);
    draw.commit(keyAt(1, 0));
    store.endFrame();
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(2, 0), true, SCALE)).toEqual({ kind: 'through' });
    store.endFrame();
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(2, 0), true, SCALE)).toEqual({ kind: 'redraw', window: GROWN });
  });
});

describe('a margin against a full budget', () => {
  const GROWN_BYTES = GROWN.width * GROWN.height * 4;
  const BUFFER_BYTES = W * H * 4;

  /** `a`, which pans, and `b`, which may not move, both drawn at rest over the
   *  whole buffer, in a budget with room for `a`'s margin only once `b` goes. */
  function both(): RetainedSurfaces {
    const store = new RetainedSurfaces(webglDevice(createGLRecorder().gl), GROWN_BYTES + BUFFER_BYTES / 2);
    store.beginFrame([]);
    store.reserve('a', W, H, BUFFER, true, { box: WIDE, window: BUFFER })!.commit(keyAt(0, 0));
    store.reserve('b', W, H, BUFFER, true)!.commit(keyAt(0, 0));
    store.endFrame();
    return store;
  }

  it('frees a surface that cannot follow the pan to make room', () => {
    const store = both();
    store.beginFrame([]);
    expect(store.lookup('b', W, H, keyAt(1, 0))).toEqual({ kind: 'through' });
    expect(store.lookup('a', W, H, keyAt(1, 0), true, SCALE)).toEqual({ kind: 'redraw', window: GROWN });
    const draw = store.reserve('a', W, H, GROWN, true, { box: WIDE, window: GROWN })!;
    expect(draw.rect).toEqual(GROWN);
    expect(store.declined).toBe(1);
  });

  it('gives a margin it refused once a surface that cannot follow the pan has shown itself', () => {
    const store = both();
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(1, 0), true, SCALE)).toEqual({ kind: 'redraw', window: GROWN });
    store.reserve('a', W, H, GROWN, true, { box: WIDE, window: GROWN })!.commit(keyAt(1, 0));
    expect(store.lookup('b', W, H, keyAt(1, 0))).toEqual({ kind: 'through' });
    store.endFrame();
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(1000, 0), true, SCALE)).toEqual({ kind: 'redraw', window: GROWN });
    expect(store.reserve('a', W, H, GROWN, true, { box: WIDE, window: GROWN })!.rect).toEqual(GROWN);
  });

  it('draws the freed group straight through while it moves, and again once it holds', () => {
    const store = both();
    store.beginFrame([]);
    store.lookup('b', W, H, keyAt(1, 0));
    store.lookup('a', W, H, keyAt(1, 0), true, SCALE);
    store.reserve('a', W, H, GROWN, true, { box: WIDE, window: GROWN })!.commit(keyAt(1, 0));
    store.endFrame();
    store.beginFrame([]);
    expect(store.lookup('b', W, H, keyAt(2, 0))).toEqual({ kind: 'through' });
    store.endFrame();
    store.beginFrame([]);
    expect(store.lookup('b', W, H, keyAt(2, 0))).toEqual({ kind: 'redraw', window: BUFFER });
  });

  it('keeps a surface that holds still through the pan', () => {
    const store = both();
    store.beginFrame([]);
    expect(store.lookup('b', W, H, keyAt(0, 0))).toMatchObject({ kind: 'kept' });
    store.lookup('a', W, H, keyAt(1, 0), true, SCALE);
    expect(store.reserve('a', W, H, GROWN, true, { box: WIDE, window: GROWN })!.rect).toEqual(BUFFER);
    expect(store.lookup('b', W, H, keyAt(0, 0))).toMatchObject({ kind: 'kept' });
  });
});

describe('a retained surface through a pan, axes scaled apart', () => {
  it('converts a vertical pan by the vertical scale, so a fractional device move draws through', () => {
    const store = new RetainedSurfaces(webglDevice(createGLRecorder().gl), Infinity);
    drawn(store, { x0: 100, y0: 100, x1: 200, y1: 150 });
    store.beginFrame([]);
    // One CSS pixel down is 1.5 device pixels on y, though a whole one on x.
    expect(store.lookup('a', W, H, keyAt(0, 1), true, { x: 1, y: 1.5 })).toEqual({ kind: 'through' });
    store.beginFrame([]);
    expect(store.lookup('a', W, H, keyAt(1, 2), true, { x: 1, y: 1.5 })).toMatchObject({ kind: 'kept', pixels: { rect: { x: 101, y: 103 } } });
  });
});
