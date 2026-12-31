import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { OutlineFace } from './outline/parsing/OutlineFace';
import { getAtlasFont, _resetFontRegistryForTests, type FontEntry, type ResolveResult } from './registerFont';
import { cachedFontVariant, resolveFontVariant } from './resolveFontVariant';
import { registerTestFont } from './testing/registerTestFont';

beforeEach(() => {
  _resetFontRegistryForTests();
});
afterEach(() => vi.unstubAllGlobals());

describe('ResolveResult', () => {
  it('rejects a write anywhere in it', () => {
    const write = (r: ResolveResult): void => {
      // @ts-expect-error a shared result is frozen
      r.synthetic.italic = false;
      // @ts-expect-error a shared result is frozen
      r.resolved.weight = 400;
      // @ts-expect-error a shared result is frozen
      r.source = 'canvas';
    };
    expect(write).toBeTypeOf('function');
  });

  it('carries the face its source names, and no other', () => {
    const entry = {} as FontEntry;
    const outlineFace = {} as OutlineFace;
    const face = { resolved: { family: 'inter', weight: 400, style: 'normal' }, synthetic: { bold: false, italic: false } } as const;
    const accepted: ResolveResult[] = [
      { ...face, source: 'atlas', entry },
      { ...face, source: 'outline', entry: null, outlineFace },
      // @ts-expect-error an outline result has no atlas
      { ...face, source: 'outline', entry, outlineFace },
      // @ts-expect-error an outline result names its face
      { ...face, source: 'outline', entry: null },
      // @ts-expect-error a canvas result names its face
      { ...face, source: 'canvas', entry: null },
      // @ts-expect-error a served result waits for nothing
      { ...face, source: 'atlas', entry, awaiting: face.resolved },
    ];
    expect(accepted).toHaveLength(6);
  });
});

describe('cachedFontVariant', () => {
  it('hands back one frozen result per face for an exact match', async () => {
    await registerTestFont('inter', 400, 'normal');
    const a = cachedFontVariant('inter', 400, 'normal');
    expect(cachedFontVariant('inter', 400, 'normal')).toBe(a);
    expect(a).toEqual(resolveFontVariant('inter', 400, 'normal'));
    expect(Object.isFrozen(a) && Object.isFrozen(a.resolved) && Object.isFrozen(a.synthetic)).toBe(true);
  });

  it('follows a face registered again to its new entry', async () => {
    await registerTestFont('inter', 400, 'normal');
    const before = cachedFontVariant('inter', 400, 'normal');
    _resetFontRegistryForTests();
    await registerTestFont('inter', 400, 'normal');
    const after = cachedFontVariant('inter', 400, 'normal');
    expect(after.entry).toBe(getAtlasFont('inter', 400, 'normal'));
    expect(after.entry).not.toBe(before.entry);
  });

  it('resolves a fallback as resolveFontVariant does', async () => {
    await registerTestFont('inter', 400, 'normal');
    expect(cachedFontVariant('inter', 700, 'italic')).toEqual(resolveFontVariant('inter', 700, 'italic'));
  });
});

describe('resolveFontVariant', () => {
  it('returns a result of its own on every call, apart from the shared one', async () => {
    await registerTestFont('inter', 400, 'normal');
    const a = resolveFontVariant('inter', 400, 'normal');
    expect(resolveFontVariant('inter', 400, 'normal')).not.toBe(a);
    expect(cachedFontVariant('inter', 400, 'normal')).not.toBe(a);
  });
});
