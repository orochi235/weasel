import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Browser } from 'playwright-core';
import { createNodeRasterHost } from './host';
import { FIXTURE_RENDER, fixtureScene } from './testing/fixtureScene';

afterEach(() => { vi.useRealTimers(); });

describe('node raster host lifecycle', () => {
  it('settles, every time, when closing a page whose browser is already gone fails', async () => {
    const page = {
      on: () => {}, addScriptTag: async () => {}, isClosed: () => false,
      evaluate: async () => true,
    };
    const browser = {
      isConnected: () => true,
      newContext: async () => ({ close: async () => { throw new Error('browser has been closed'); }, newPage: async () => page }),
    } as unknown as Browser;
    const host = createNodeRasterHost({ browser, pageScript: 'x' });
    await expect(host.render({ scene: fixtureScene(), ...FIXTURE_RENDER })).rejects.toThrow();
    await expect(host.dispose()).resolves.toBeUndefined();
    await expect(host[Symbol.asyncDispose]()).resolves.toBeUndefined();
  });

  it('gives up a render the page never finishes, and opens a new page for the next', async () => {
    vi.useFakeTimers();
    let pages = 0;
    const closeContext = vi.fn(async () => {});
    const browser = {
      isConnected: () => true,
      newContext: async () => {
        const n = ++pages;
        let evaluated = 0;
        return {
          close: closeContext,
          newPage: async () => ({
            on: () => {}, addScriptTag: async () => {}, isClosed: () => false,
            evaluate: () => {
              if (evaluated++ === 0) return Promise.resolve(true);
              if (n === 1) return new Promise(() => {});
              return Promise.resolve({ width: 1, height: 1, base64: Buffer.from([2, 2, 2, 2]).toString('base64') });
            },
          }),
        };
      },
    } as unknown as Browser;
    const host = createNodeRasterHost({ browser, pageScript: 'x' });
    const stuck = host.render({ scene: fixtureScene(), ...FIXTURE_RENDER });
    const failed = expect(stuck).rejects.toThrow(/did not finish the render within/);
    await vi.advanceTimersByTimeAsync(120_000);
    await failed;
    expect(closeContext).toHaveBeenCalledTimes(1);
    expect(Array.from((await host.render({ scene: fixtureScene(), ...FIXTURE_RENDER })).data)).toEqual([2, 2, 2, 2]);
    expect(pages).toBe(2);
    await host.dispose();
  });
});
