import { describe, it, expect, beforeEach, afterEach, vi, type MockInstance } from 'vitest';
import { registerFont, _resetFontRegistryForTests } from './registerFont';
import { resolveFontVariant } from './resolveFontVariant';
import { setDefaultFontFamily, _resetFallbackForTests } from './fallback';
import { _resetDynamicFontsForTests } from './dynamic/dynamicAtlas';
import { registerFontOutlines, _resetFontOutlinesForTests } from './outline/registering/outlineRegistry';

/** Register `family` with an atlas whose fetch fails, so it is registered with no face. */
async function registerFailedFont(family: string): Promise<void> {
  global.fetch = vi.fn().mockRejectedValue(new Error('404 at /fonts/brand.json')) as typeof fetch;
  await registerFont(family, { weight: 400 }, `/fonts/${family}.json`, `/fonts/${family}.png`).catch(() => {});
}

let warn: MockInstance<typeof console.warn>;
const warned = (): string => warn.mock.calls.map((c) => c[0] as string).join('\n');

beforeEach(() => {
  _resetFontRegistryForTests();
  _resetFallbackForTests();
  _resetDynamicFontsForTests();
  _resetFontOutlinesForTests();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
  _resetFontOutlinesForTests();
});

describe('a default family that serves nothing', () => {
  it('names the failed load, not a missing registration, when the default itself was asked for', async () => {
    await registerFailedFont('Brand');
    setDefaultFontFamily('Brand');

    resolveFontVariant('Brand', 400, 'normal');

    expect(warned()).not.toContain('never registered');
    expect(warned()).toContain('failed to load');
    expect(warned()).toContain('404 at /fonts/brand.json');
  });

  it('does not call an outline-only default unregistered', () => {
    registerFontOutlines('Brand', { weight: 400 }, new ArrayBuffer(4));
    setDefaultFontFamily('Brand');

    resolveFontVariant('Brand', 700, 'normal');

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warned()).not.toContain('never registered');
    expect(warned()).toContain('has no variant that can serve');
  });

  it('names the failed load when another family falls back to it', async () => {
    await registerFailedFont('Brand');
    setDefaultFontFamily('Brand');

    resolveFontVariant('Comic Sans', 400, 'normal');

    expect(warned()).not.toContain('has no variant that can serve');
    expect(warned()).toContain('failed to load');
    expect(warned()).toContain('404 at /fonts/brand.json');
  });

  it('warns again for the same family once the default it falls back to changes', async () => {
    setDefaultFontFamily('Ghost');
    resolveFontVariant('Comic Sans', 400, 'normal');
    await registerFailedFont('Brand');
    setDefaultFontFamily('Brand');

    resolveFontVariant('Comic Sans', 400, 'normal');

    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[1]![0]).toContain('"Brand"');
    expect(warn.mock.calls[1]![0]).toContain('failed to load');
  });

  it('still says a default nothing registered was never registered', () => {
    setDefaultFontFamily('Ghost');

    resolveFontVariant('Ghost', 400, 'normal');

    expect(warned()).toContain('never registered');
  });
});
