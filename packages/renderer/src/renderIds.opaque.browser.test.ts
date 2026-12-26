/**
 * Id frames over a canvas whose context has no alpha (`alpha: false`): a composite reading destination alpha must see
 * the 1 the canvas gives it, as the visible frame does, not the 0 of a transparent buffer.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { WeaselRenderer, type IdBuffer } from '@weasel-js/renderer';
import type { DrawCommand } from './DrawCommand';

const W = 40;
const H = 20;

let renderer: WeaselRenderer | undefined;

afterEach(() => {
  renderer?.dispose();
  renderer = undefined;
});

function open(alpha: boolean): WeaselRenderer {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const gl = canvas.getContext('webgl2', { stencil: true, alpha, preserveDrawingBuffer: true })!;
  renderer?.dispose();
  renderer = new WeaselRenderer({ gl, width: W, height: H, dpr: 1 });
  return renderer;
}

const box = (x: number, w: number): DrawCommand => ({
  kind: 'path', path: { kind: 'rect', x, y: 0, width: w, height: H }, fill: { paint: { color: '#ff0000' } },
});
const at = (b: IdBuffer, x: number): number => b.data[(10 - b.y) * b.width + (x - b.x)];
const across = (b: IdBuffer) => [5, 15, 25, 35].map((x) => at(b, x));

describe('renderIds over an opaque canvas', () => {
  it('claims for a source-in group over nothing, which the canvas shows', () => {
    const frame: DrawCommand[] = [{ kind: 'group', pickId: 1, composite: 'source-in', children: [box(10, 20)] }];
    expect(across(open(true).renderIds(frame))).toEqual([0, 0, 0, 0]);
    expect(across(open(false).renderIds(frame))).toEqual([0, 1, 1, 0]);
  });

  it('claims nothing for a destination-atop group over nothing, which the canvas hides', () => {
    const frame: DrawCommand[] = [{ kind: 'group', pickId: 2, composite: 'destination-atop', children: [box(10, 10)] }];
    expect(across(open(true).renderIds(frame))).toEqual([0, 2, 0, 0]);
    expect(across(open(false).renderIds(frame))).toEqual([0, 0, 0, 0]);
  });

  it('keeps destination alpha at 1 after a copy, for a destination-alpha composite drawn next', () => {
    const frame: DrawCommand[] = [
      { kind: 'group', pickId: 1, composite: 'copy', children: [box(10, 10)] },
      { kind: 'group', pickId: 3, composite: 'source-in', children: [box(0, 40)] },
    ];
    expect(across(open(true).renderIds(frame))).toEqual([0, 3, 0, 0]);
    expect(across(open(false).renderIds(frame))).toEqual([3, 3, 3, 3]);
  });

  it('agrees with the pixels the canvas shows for the source-in group', () => {
    const r = open(false);
    const frame: DrawCommand[] = [{ kind: 'group', pickId: 1, composite: 'source-in', children: [box(10, 20)] }];
    r.render(frame);
    const px = r.readPixelsSync({ x: 15, y: 10, width: 1, height: 1 });
    expect(px[0]).toBe(255);
    expect(at(r.renderIds(frame), 15)).toBe(1);
  });
});
