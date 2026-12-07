import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import type { ViewTransform2D } from '../instrument/types';
import { Default } from './CanvasStack.stories';
import type { CanvasLayerDescriptor } from './useLayerScheduler';
import type { WorldFrame } from './worldSpec';

/** A 2D context that records where each filled rect's corners land, through translate and scale. */
function recordingContext() {
  let m = { a: 1, d: 1, e: 0, f: 0 };
  const stack: (typeof m)[] = [];
  const corners: { x: number; y: number }[] = [];
  const at = (x: number, y: number) => ({ x: m.a * x + m.e, y: m.d * y + m.f });
  const ctx = {
    fillStyle: '',
    save: () => stack.push({ ...m }),
    restore: () => {
      m = stack.pop() ?? m;
    },
    translate: (x: number, y: number) => {
      m = { ...m, e: m.e + m.a * x, f: m.f + m.d * y };
    },
    scale: (sx: number, sy: number) => {
      m = { ...m, a: m.a * sx, d: m.d * sy };
    },
    fillRect: (x: number, y: number, w: number, h: number) => {
      corners.push(at(x, y), at(x + w, y + h));
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, corners };
}

describe('the CanvasStack stories', () => {
  it('draw their layers in the world frame the stack resolves', () => {
    const element = (
      Default.render as (args: object) => ReactElement<{ layers: CanvasLayerDescriptor[] }>
    )({});
    const layer = element.props.layers[0];
    if (!layer) throw new Error('no layer');
    const { ctx, corners } = recordingContext();
    const view: ViewTransform2D = { zoom: 2, pan: { x: 10, y: 20 } };
    // Centered on a 400 × 300 viewport, y up.
    const frame: WorldFrame = { originPx: { x: 200, y: 150 }, yDir: -1 };
    layer.render(ctx, view, frame);
    // World (0, 0) sits at the origin plus the pan; y runs up from it.
    expect(corners[0]).toEqual({ x: 210, y: 170 });
    expect(corners[1]).toEqual({ x: 370, y: 10 });
  });
});
