import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  DEFAULT_PAPER, PAPERS, isPaperKey, orientationOf, paperKeyOf, paperOptions, paperSetupOf, paperSize, papersFor,
  withOrientation, type Paper, type PaperKey,
} from './paper';

describe('paper catalog', () => {
  it('keeps the keys saved documents carry, each paper portrait', () => {
    expect(PAPERS.map((p) => p.key)).toEqual(['letter', 'legal', 'tabloid', 'a4', 'a3']);
    for (const p of PAPERS) expect(p.width).toBeLessThan(p.height);
    expect(paperSize(DEFAULT_PAPER)).toEqual({ width: 816, height: 1056 });
  });

  it('turns a paper either way up', () => {
    expect(paperSize('a4')).toEqual({ width: 794, height: 1123 });
    expect(paperSize('a4', 'landscape')).toEqual({ width: 1123, height: 794 });
    expect(withOrientation({ width: 500, height: 300 }, 'portrait')).toEqual({ width: 300, height: 500 });
    expect(orientationOf({ width: 500, height: 300 })).toBe('landscape');
    expect(orientationOf({ width: 300, height: 300 })).toBe('portrait');
  });

  it('reads a size back as a paper either way up, and any other size as custom', () => {
    expect(paperSetupOf({ width: 1056, height: 816 })).toEqual({ paper: 'letter', orientation: 'landscape', width: 1056, height: 816 });
    expect(paperSetupOf({ width: 1123, height: 1587 })).toMatchObject({ paper: 'a3', orientation: 'portrait' });
    expect(paperSetupOf({ width: 500, height: 600 })).toEqual({ paper: 'custom', orientation: 'portrait', width: 500, height: 600 });
  });

  it('reads a paper key only off a portrait page of the offered papers', () => {
    const offered = papersFor(['letter', 'a4', 'legal']);
    expect(paperKeyOf({ width: 794, height: 1123 }, offered)).toBe('a4');
    expect(paperKeyOf({ width: 1123, height: 794 }, offered)).toBeNull();
    expect(paperKeyOf(paperSize('tabloid'), offered)).toBeNull();
    expect(paperKeyOf(paperSize('tabloid'))).toBe('tabloid');
    expect(paperSetupOf(paperSize('tabloid'), offered).paper).toBe('custom');
  });

  it('offers a subset in its own order, as select options', () => {
    const offered = papersFor(['letter', 'a4', 'legal']);
    expect(paperOptions(offered)).toEqual([
      { value: 'letter', label: 'US Letter' }, { value: 'a4', label: 'A4' }, { value: 'legal', label: 'Legal' },
    ]);
    expect(isPaperKey('legal', offered)).toBe(true);
    expect(isPaperKey('tabloid', offered)).toBe(false);
    expect(isPaperKey('tabloid')).toBe(true);
    expect(isPaperKey('custom')).toBe(false);
  });

  it('types an answer by the list it is given, and takes no other key without one', () => {
    const size = paperSize('a4');
    const mine: readonly Paper<'poster'>[] = [{ key: 'poster', label: 'Poster', ...size }];
    expectTypeOf(paperOptions(mine)[0]!.value).toEqualTypeOf<'poster'>();
    expectTypeOf(paperKeyOf(size, mine)).toEqualTypeOf<'poster' | null>();
    expectTypeOf(paperSetupOf(size, mine).paper).toEqualTypeOf<'poster' | 'custom'>();
    expectTypeOf(paperOptions()[0]!.value).toEqualTypeOf<PaperKey>();
    // @ts-expect-error a custom key needs its list
    void paperOptions<'poster'>();
    // @ts-expect-error a custom key needs its list
    void paperKeyOf<'poster'>(size);
    // @ts-expect-error a custom key needs its list
    void paperSetupOf<'poster'>(size);
    // @ts-expect-error a custom key needs its list
    void isPaperKey<'poster'>('letter');
  });
});
