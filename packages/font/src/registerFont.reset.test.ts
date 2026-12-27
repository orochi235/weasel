/**
 * What the registry's test reset leaves behind: nothing measured under the faces it drops still reads as current.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getAtlasFont, _resetFontRegistryForTests } from './registerFont';
import { _resetFallbackForTests, setDefaultFontFamily } from './fallback';
import { faceGeneration } from './glyphReady';
import { registerTestFont } from './testing/registerTestFont';

beforeEach(() => {
  _resetFontRegistryForTests();
  _resetFallbackForTests();
});
afterEach(() => vi.unstubAllGlobals());

describe('_resetFontRegistryForTests', () => {
  it('moves the face generation, so a layout measured in a dropped face is stale', async () => {
    await registerTestFont('Inter');
    const measured = faceGeneration();
    _resetFontRegistryForTests();
    expect(faceGeneration()).not.toBe(measured);
  });

  it('closes the atlas images of the faces it drops, as a replacement closes the one it replaces', async () => {
    await registerTestFont('Inter');
    const { bitmap } = getAtlasFont('Inter')!;
    _resetFontRegistryForTests();
    expect(bitmap.close).toHaveBeenCalledTimes(1);
  });
});

describe('_resetFallbackForTests', () => {
  it('moves the face generation, so a layout measured in a substitute is stale', () => {
    setDefaultFontFamily('Inter');
    const measured = faceGeneration();
    _resetFallbackForTests();
    expect(faceGeneration()).not.toBe(measured);
  });
});
