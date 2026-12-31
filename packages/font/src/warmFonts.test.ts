/** What `warmFonts` waits for when registrations and outline loads settle, fail, or are released while it waits. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _resetFontRegistryForTests, registerFont } from './registerFont';
import { resolveFontVariant } from './resolveFontVariant';
import { warmFonts } from './warmFonts';
import { FIXTURE_FONT } from './FontAtlas';
import { _resetFallbackForTests } from './fallback';
import { isExplicitCanvasFont, registerCanvasFont, tryDynamicFace, _resetDynamicFontsForTests } from './dynamic/dynamicAtlas';
import {
  loadFontOutlines, outlineStatus, registerFontOutlines, unregisterFontOutlines, _resetFontOutlinesForTests,
} from './outline/registering/outlineRegistry';
import type { OutlineFace } from './outline/parsing/OutlineFace';

const FACE: OutlineFace = { unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => null };
const fetched: string[] = [];

beforeEach(() => {
  _resetFontRegistryForTests();
  _resetFallbackForTests();
  _resetDynamicFontsForTests();
  _resetFontOutlinesForTests();
  fetched.length = 0;
  vi.stubGlobal('fetch', (url: string) => {
    fetched.push(url);
    return Promise.resolve({ ok: true, json: () => Promise.resolve(FIXTURE_FONT), blob: () => Promise.resolve(new Blob(['PNG'])) });
  });
  vi.stubGlobal('createImageBitmap', () => Promise.resolve({ width: 512, height: 512, close() {} }));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const lazy = (family: string, variant: { weight?: number; style?: 'italic' }, name: string) => {
  void registerFont(family, variant, `/${name}.json`, `/${name}.png`, { lazy: true });
};

/** Resolving `family` draws in a landed face and fetches nothing more. */
function expectWarm(family: string, weight: number, style: 'normal' | 'italic'): void {
  const before = fetched.length;
  expect(resolveFontVariant(family, weight, style).awaiting).toBeUndefined();
  expect(fetched).toHaveLength(before);
}

describe('warmFonts while what a font draws with changes', () => {
  it('loads the atlas a canvas family draws in once its exact outline fails', async () => {
    registerCanvasFont('Brand');
    expect(isExplicitCanvasFont('Brand') && tryDynamicFace('Brand', 400, 'italic')).toBeTruthy();
    lazy('Brand', {}, 'regular');
    registerFontOutlines('Brand', { style: 'italic' }, new ArrayBuffer(4), { parser: () => Promise.reject(new Error('bad')) });
    await warmFonts([{ family: 'Brand', style: 'italic' }]);
    expect(fetched).toEqual(['/regular.json', '/regular.png']);
    expect(resolveFontVariant('Brand', 400, 'italic')).toMatchObject({ source: 'atlas', synthetic: { italic: true } });
  });

  it('loads the atlas left once a ready outline is released in the same turn', async () => {
    lazy('Brand', {}, 'regular');
    registerFontOutlines('Brand', { weight: 700 }, new ArrayBuffer(4), { parser: () => FACE });
    await loadFontOutlines('Brand', { weight: 700 });
    const warm = warmFonts([{ family: 'Brand', weight: 700 }]);
    unregisterFontOutlines('Brand', { weight: 700 });
    await warm;
    expect(fetched).toEqual(['/regular.json', '/regular.png']);
    expectWarm('Brand', 700, 'normal');
  });

  it('asks again for a font already warm when another one\'s load outlasts a change to it', async () => {
    let finish!: (face: OutlineFace) => void;
    registerFontOutlines('Slow', {}, new ArrayBuffer(4), { parser: () => new Promise<OutlineFace>((r) => { finish = r; }) });
    registerFontOutlines('Brand', { weight: 700 }, new ArrayBuffer(4), { parser: () => FACE });
    await loadFontOutlines('Brand', { weight: 700 });
    lazy('Brand', {}, 'regular');
    const warm = warmFonts([{ family: 'Brand', weight: 700 }, { family: 'Slow' }]);
    await vi.waitFor(() => expect(finish).toBeDefined());
    unregisterFontOutlines('Brand', { weight: 700 });
    finish(FACE);
    await warm;
    expect(outlineStatus('Slow')).toBe('ready');
    expectWarm('Brand', 700, 'normal');
  });

  it('waits for a face registered while it waits that outranks the one it was loading', async () => {
    lazy('Brand', {}, 'regular');
    const warm = warmFonts([{ family: 'Brand', weight: 700 }]);
    lazy('Brand', { weight: 700 }, 'bold');
    await warm;
    expect(fetched).toContain('/bold.json');
    expectWarm('Brand', 700, 'normal');
  });
});
