import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { viewRectToScreen } from '@weasel-js/core';
import { OUTLINE_MIN_SCREEN_PX } from '@weasel-js/core/renderer';

const holds = new Set<object>();
vi.mock('@weasel-js/font', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/font')>()),
  registerCanvasFont: () => {
    const hold = {};
    holds.add(hold);
    return () => { holds.delete(hold); };
  },
}));

const { NODES, outlineView, TextOutlinesDemo, ZOOM } = await import('../TextOutlinesDemo');

let fonts: Set<unknown>;
const loads: string[] = [];
let settle: (face: object) => Promise<object>;

beforeEach(() => {
  holds.clear();
  loads.length = 0;
  settle = (face) => Promise.resolve(face);
  vi.stubGlobal('FontFace', class {
    constructor(readonly family: string) {}
    load() {
      loads.push(this.family);
      return settle(this);
    }
  });
  fonts = new Set();
  Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('TextOutlinesDemo', () => {
  it('loads the face again on the next mount after a load fails', async () => {
    settle = () => Promise.reject(new Error('offline'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<TextOutlinesDemo />);
    await waitFor(() => { expect(warn).toHaveBeenCalled(); });
    cleanup();
    settle = (face) => Promise.resolve(face);
    render(<TextOutlinesDemo />);
    await waitFor(() => { expect(fonts.size).toBe(1); });
    expect(loads).toHaveLength(2);
  });

  it('holds one face and one canvas-font hold across a remount, and none once unmounted', async () => {
    render(<TextOutlinesDemo />);
    await waitFor(() => { expect(holds.size).toBe(1); });
    cleanup();
    expect([fonts.size, holds.size]).toEqual([0, 0]);
    render(<TextOutlinesDemo />);
    await waitFor(() => { expect(holds.size).toBe(1); });
    expect(fonts.size).toBe(1);
    cleanup();
    expect([fonts.size, holds.size]).toEqual([0, 0]);
  });

  it('registers nothing for a load that settles after unmount', async () => {
    let finish!: () => void;
    settle = (face) => new Promise((resolve) => { finish = () => resolve(face); });
    render(<TextOutlinesDemo />);
    cleanup();
    finish();
    await Promise.resolve();
    await Promise.resolve();
    expect([fonts.size, holds.size]).toEqual([0, 0]);
  });

  it('keeps each line on the stage at the first zoom step where it crosses the outline threshold', () => {
    const stage = { width: 600, height: 300 };
    const crossed: number[] = [];
    for (const node of NODES) {
      const size = node.data.style.fontSize as number;
      let zoom: number = ZOOM.min;
      while (size * zoom < OUTLINE_MIN_SCREEN_PX && zoom < ZOOM.max) zoom += ZOOM.step;
      expect(size * zoom, node.data.text).toBeGreaterThanOrEqual(OUTLINE_MIN_SCREEN_PX);
      const r = viewRectToScreen(outlineView(zoom), node.pose);
      expect(r.x < stage.width && r.x + r.width > 0 && r.y < stage.height && r.y + r.height > 0, `${node.data.text} at ${zoom}`).toBe(true);
      crossed.push(zoom);
    }
    expect(crossed).toEqual([1, 1.75, 3.75]);
  });

  it('holds the zoom anchor in place at every zoom', () => {
    for (let zoom: number = ZOOM.min; zoom <= ZOOM.max; zoom += ZOOM.step) {
      const v = outlineView(zoom);
      expect((20 - v.x) * zoom).toBeCloseTo(20);
      expect((240 - v.y) * zoom).toBeCloseTo(240);
    }
  });
});
