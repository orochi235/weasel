/**
 * What the registry's test reset leaves behind: nothing measured under the faces it drops still reads as current.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { _resetFontRegistryForTests } from './registerFont';
import { _resetFallbackForTests, setDefaultFontFamily } from './fallback';
import { faceGeneration } from './glyphReady';
import { registerTestFont } from './testing/registerTestFont';

beforeEach(() => {
  _resetFontRegistryForTests();
  _resetFallbackForTests();
});

describe('_resetFontRegistryForTests', () => {
  it('moves the face generation, so a layout measured in a dropped face is stale', async () => {
    await registerTestFont('Inter');
    const measured = faceGeneration();
    _resetFontRegistryForTests();
    expect(faceGeneration()).not.toBe(measured);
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
