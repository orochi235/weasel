import { afterEach, describe, expect, it, vi } from 'vitest';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { registerTallFont } from './fontFixtures';

describe('registerTallFont', () => {
  const original = global.fetch;
  afterEach(() => {
    global.fetch = original;
    _resetFontRegistryForTests();
  });

  it('puts back the fetch it found when the registration fails', async () => {
    const installed = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.reject(new Error('bad json')) }));
    global.fetch = installed as unknown as typeof fetch;
    await expect(registerTallFont()).rejects.toThrow();
    expect(global.fetch).toBe(installed);
  });
});
