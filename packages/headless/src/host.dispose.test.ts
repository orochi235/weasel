import { describe, expect, it } from 'vitest';
import type { Browser } from 'playwright-core';
import { createNodeRasterHost } from './host';
import { FIXTURE_RENDER, fixtureScene } from './testing/fixtureScene';

describe('node raster host dispose', () => {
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
});
