import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const holds = new Set<object>();
vi.mock('@weasel-js/font', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/font')>()),
  registerCanvasFont: () => {
    const hold = {};
    holds.add(hold);
    return () => { holds.delete(hold); };
  },
}));

const { TextOutlinesDemo } = await import('../TextOutlinesDemo');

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
});
