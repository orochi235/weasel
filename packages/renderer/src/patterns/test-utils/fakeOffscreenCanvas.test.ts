import { afterEach, describe, expect, it, vi } from 'vitest';
import { installFakeOffscreenCanvas, uninstallFakeOffscreenCanvas } from './fakeOffscreenCanvas';

describe('installFakeOffscreenCanvas', () => {
  afterEach(uninstallFakeOffscreenCanvas);

  it("logs each canvas's calls apart, so drawing on an older canvas leaves the newest one's log alone", () => {
    const state = installFakeOffscreenCanvas();
    const first = new OffscreenCanvas(4, 4).getContext('2d')!;
    new OffscreenCanvas(8, 8);
    first.fillRect(0, 0, 1, 1);
    expect(state.calls).toEqual([]);
  });

  it('restores the drawing styles a save kept', () => {
    installFakeOffscreenCanvas();
    const ctx = new OffscreenCanvas(4, 4).getContext('2d')!;
    ctx.fillStyle = 'red';
    ctx.lineWidth = 2;
    ctx.save();
    ctx.fillStyle = 'blue';
    ctx.lineWidth = 5;
    ctx.restore();
    expect([ctx.fillStyle, ctx.lineWidth]).toEqual(['red', 2]);
  });
});

describe('uninstallFakeOffscreenCanvas', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('leaves the environment OffscreenCanvas alone once every install is undone', () => {
    const real = class {};
    vi.stubGlobal('OffscreenCanvas', real);
    installFakeOffscreenCanvas();
    uninstallFakeOffscreenCanvas();
    uninstallFakeOffscreenCanvas();
    expect(globalThis.OffscreenCanvas).toBe(real);
  });
});
