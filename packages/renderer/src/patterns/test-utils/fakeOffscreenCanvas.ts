/**
 * jsdom has no `OffscreenCanvas` or `Path2D`, so `createTilePattern` returns null there
 * and every pattern test would assert against nothing. This installs a fake
 * that records 2D calls and hands back a stub `ImageBitmap`.
 */

import { vi } from 'vitest';

export interface OffCall { fn: string; args: unknown[] }

/** A fill or stroke, and the style it was made in. */
export interface OffPaint { fn: string; color: string; lineWidth: number }

export interface FakeOffscreenState {
  /** The most recently constructed canvas, for size assertions. */
  last: { width: number; height: number; ctx: CanvasRenderingContext2D } | null;
  /** Every 2D call made on the most recent canvas, in order. A path's own calls come just before the call that
   *  draws or clips to it. */
  calls: OffCall[];
  /** Every fill and stroke made on the most recent canvas, in order. */
  paints: OffPaint[];
}

class FakePath2D {
  readonly calls: OffCall[] = [];
  moveTo(...args: unknown[]) { this.calls.push({ fn: 'moveTo', args }); }
  lineTo(...args: unknown[]) { this.calls.push({ fn: 'lineTo', args }); }
  arc(...args: unknown[]) { this.calls.push({ fn: 'arc', args }); }
  ellipse(...args: unknown[]) { this.calls.push({ fn: 'ellipse', args }); }
  rect(...args: unknown[]) { this.calls.push({ fn: 'rect', args }); }
}

function makeOffCtx(calls: OffCall[], paints: OffPaint[]): CanvasRenderingContext2D {
  const style = { strokeStyle: '#000000', fillStyle: '#000000', lineWidth: 1, lineCap: 'butt', dash: [] as number[] };
  const saved: (typeof style)[] = [];
  const rec = (fn: string, then?: () => void) =>
    vi.fn((...args: unknown[]) => {
      if (args[0] instanceof FakePath2D) calls.push(...args[0].calls);
      calls.push({ fn, args });
      then?.();
    });
  const paint = (fn: string, color: 'fillStyle' | 'strokeStyle') =>
    rec(fn, () => { paints.push({ fn, color: style[color], lineWidth: style.lineWidth }); });
  const ctx = {
    setLineDash: vi.fn((dash: number[]) => {
      calls.push({ fn: 'setLineDash', args: [dash] });
      if (dash.some((value) => value < 0 || !Number.isFinite(value))) return;
      style.dash = dash.length % 2 === 0 ? [...dash] : [...dash, ...dash];
    }),
    getLineDash: () => [...style.dash],
    getImageData: vi.fn((x: number, y: number, width: number, height: number) => {
      calls.push({ fn: 'getImageData', args: [x, y, width, height] });
      return { width, height, data: new Uint8ClampedArray(width * height * 4), colorSpace: 'srgb' };
    }),
    beginPath: rec('beginPath'),
    moveTo: rec('moveTo'),
    lineTo: rec('lineTo'),
    stroke: paint('stroke', 'strokeStyle'),
    arc: rec('arc'),
    ellipse: rec('ellipse'),
    clip: rec('clip'),
    fill: paint('fill', 'fillStyle'),
    fillRect: paint('fillRect', 'fillStyle'),
    save: rec('save', () => { saved.push({ ...style }); }),
    restore: rec('restore', () => { Object.assign(style, saved.pop()); }),
    translate: rec('translate'),
    rotate: rec('rotate'),
  };
  for (const key of ['strokeStyle', 'fillStyle', 'lineWidth', 'lineCap'] as const) {
    Object.defineProperty(ctx, key, {
      get: () => style[key],
      set: (v: never) => { style[key] = v; },
    });
  }
  return ctx as unknown as CanvasRenderingContext2D;
}

/**
 * Install the fake on `globalThis` and return the state it records into.
 * Call from `beforeEach`; pair with {@link uninstallFakeOffscreenCanvas}.
 */
export function installFakeOffscreenCanvas(): FakeOffscreenState {
  const state: FakeOffscreenState = { last: null, calls: [], paints: [] };

  class FakeOffscreenCanvas {
    width: number;
    height: number;
    private _ctx: CanvasRenderingContext2D;

    constructor(width: number, height: number) {
      this.width = width;
      this.height = height;
      state.calls = [];
      state.paints = [];
      this._ctx = makeOffCtx(state.calls, state.paints);
      (this._ctx as unknown as { canvas: FakeOffscreenCanvas }).canvas = this;
      state.last = { width, height, ctx: this._ctx };
    }
    getContext(type: string): CanvasRenderingContext2D | null {
      return type === '2d' ? this._ctx : null;
    }
    transferToImageBitmap(): ImageBitmap {
      return { width: this.width, height: this.height, close: () => {} } as unknown as ImageBitmap;
    }
  }

  const g = globalThis as FakedGlobals;
  const fakes = { OffscreenCanvas: FakeOffscreenCanvas, Path2D: FakePath2D };
  displaced.push(FAKED.map((name) => ({ name, had: Object.hasOwn(g, name), value: g[name] })));
  Object.assign(g, fakes);
  return state;
}

const FAKED = ['OffscreenCanvas', 'Path2D'] as const;
type FakedGlobals = { [K in (typeof FAKED)[number]]?: unknown };

/** What each install displaced, latest last. */
const displaced: { name: (typeof FAKED)[number]; had: boolean; value: unknown }[][] = [];

/** Put back the globals the latest install displaced, real ones included. Nothing with no install left. */
export function uninstallFakeOffscreenCanvas(): void {
  const g = globalThis as FakedGlobals;
  for (const { name, had, value } of displaced.pop() ?? []) {
    if (had) g[name] = value;
    else delete g[name];
  }
}
