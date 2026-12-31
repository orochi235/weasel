import { describe, it, expect, beforeEach, vi } from 'vitest';
import { canQueryLocalFonts, enableLocalFontOutlines, parseFontStyle, registerLocalFontOutlines } from './localFonts';
import { subscribeGlyphReady } from '../../glyphReady';
import { glyphOutline, listFontOutlines, loadFontOutlines, outlineCssSource, outlineStatus, registerFontOutlines, unregisterFontOutlines, _resetFontOutlinesForTests } from './outlineRegistry';
import { synthesizeCollection } from '../fontFiles.fixture';
import { writeFont } from '../writtenFont.fixture';

function fontData(family: string, style: string) {
  return {
    family,
    style,
    fullName: `${family} ${style}`,
    postscriptName: `${family.replace(/\s/g, '')}-${style.replace(/\s/g, '')}`,
    blob: async () => new Blob([new Uint8Array(4)]),
  };
}

describe('parseFontStyle', () => {
  it('maps the weight words', () => {
    expect(parseFontStyle('Regular')).toEqual({ weight: 400, style: 'normal' });
    expect(parseFontStyle('Bold')).toEqual({ weight: 700, style: 'normal' });
    expect(parseFontStyle('Black')).toEqual({ weight: 900, style: 'normal' });
    expect(parseFontStyle('Medium')).toEqual({ weight: 500, style: 'normal' });
    expect(parseFontStyle('Thin')).toEqual({ weight: 100, style: 'normal' });
  });

  it('prefers the longer name where one contains another', () => {
    // 'Bold' is a substring of all of these; matching it first would file
    // every heavy face under 700.
    expect(parseFontStyle('SemiBold').weight).toBe(600);
    expect(parseFontStyle('DemiBold').weight).toBe(600);
    expect(parseFontStyle('ExtraBold').weight).toBe(800);
    expect(parseFontStyle('UltraBold').weight).toBe(800);
    expect(parseFontStyle('ExtraLight').weight).toBe(200);
    expect(parseFontStyle('ExtraHeavy').weight).toBe(950);
    expect(parseFontStyle('Ultra Heavy').weight).toBe(950);
  });

  it('reads a two-word weight the same as its one-word spelling', () => {
    expect(parseFontStyle('Demi Bold').weight).toBe(600);
    expect(parseFontStyle('Semi-Bold').weight).toBe(600);
    expect(parseFontStyle('Extra Bold Italic')).toEqual({ weight: 800, style: 'italic' });
    expect(parseFontStyle('Ultra Light').weight).toBe(200);
    expect(parseFontStyle('Condensed Extra_Black').weight).toBe(950);
  });

  it('reads a lone Demi as semibold, and a numbered W weight by its number', () => {
    // Franklin Gothic Demi; Hiragino Sans, a macOS system family, names its faces W0 to W9.
    expect(parseFontStyle('Demi').weight).toBe(600);
    expect(parseFontStyle('Demi Italic')).toEqual({ weight: 600, style: 'italic' });
    expect(parseFontStyle('DemiLight').weight).toBe(350);
    expect(parseFontStyle('W3').weight).toBe(300);
    expect(parseFontStyle('W6').weight).toBe(600);
    expect(parseFontStyle('W9').weight).toBe(900);
  });

  it('reads italic and oblique as the same slant', () => {
    expect(parseFontStyle('Italic')).toEqual({ weight: 400, style: 'italic' });
    expect(parseFontStyle('Bold Italic')).toEqual({ weight: 700, style: 'italic' });
    expect(parseFontStyle('Condensed ExtraLight Oblique'))
      .toEqual({ weight: 200, style: 'italic' });
  });

  it('falls back to regular for anything it does not recognize', () => {
    expect(parseFontStyle('Poster Compressed')).toEqual({ weight: 400, style: 'normal' });
  });
});

describe('enableLocalFontOutlines', () => {
  beforeEach(() => {
    _resetFontOutlinesForTests();
    vi.unstubAllGlobals();
  });

  it('reports the API as absent when the browser has none', () => {
    expect(canQueryLocalFonts()).toBe(false);
  });

  it('rejects rather than half-registering when the API is missing', async () => {
    await expect(enableLocalFontOutlines()).rejects.toThrow(/Local Font Access/);
    expect(listFontOutlines()).toEqual([]);
  });

  it('names a face to DOM text by a local() its PostScript name reads back from as CSS', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [{ ...fontData('Odd', 'Regular'), postscriptName: 'Odd\nName\u0001"' }]));
    await enableLocalFontOutlines();
    expect(outlineCssSource('Odd', 400, 'normal')).toMatchObject({ src: 'local("Odd\\a Name\u0001\\"")' });
  });

  it('hands DOM text the bytes of a face with no PostScript name, which local() cannot name', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [{ ...fontData('Odd', 'Regular'), postscriptName: '' }]));
    await enableLocalFontOutlines();
    expect(outlineCssSource('Odd', 400, 'normal')).toHaveProperty('bytes');
  });

  it('loads a collection face with no PostScript name from its first member, as DOM text gets its bytes', async () => {
    const ttc = synthesizeCollection(writeFont({ family: 'Odd', unitsPerEm: 1000, glyphs: [{ unicodes: [65], advance: 500, contours: [] }] }));
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [
      { ...fontData('Odd', 'Regular'), postscriptName: '', blob: async () => new Blob([ttc]) },
    ]));
    await enableLocalFontOutlines();
    expect(await loadFontOutlines('Odd')).toBe('ready');
  });

  it('registers a face per variant, without reading any blob', async () => {
    const georgia = fontData('Georgia', 'Regular');
    const blob = vi.spyOn(georgia, 'blob');
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [
      georgia,
      fontData('Georgia', 'Bold'),
      fontData('Impact', 'Regular'),
    ]));

    const result = await enableLocalFontOutlines();

    expect(result.families).toEqual(['Georgia', 'Impact']);
    expect(result.faces).toBe(3);
    expect(listFontOutlines()).toEqual([
      { family: 'Georgia', weight: 400, style: 'normal', status: 'idle' },
      { family: 'Georgia', weight: 700, style: 'normal', status: 'idle' },
      { family: 'Impact', weight: 400, style: 'normal', status: 'idle' },
    ]);
    // A machine can hold hundreds of faces and a .ttc runs to tens of MB;
    // reading them at enable time would be worse than not offering the tier.
    expect(blob).not.toHaveBeenCalled();
  });

  it('keeps a two-word weight in its own slot, and the plain face of that slot', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [
      fontData('Avenir Next', 'Bold'),
      fontData('Avenir Next', 'Condensed Demi Bold'),
      fontData('Avenir Next', 'Demi Bold'),
    ]));

    const result = await enableLocalFontOutlines();

    expect(result.faces).toBe(2);
    expect(listFontOutlines()).toEqual([
      { family: 'Avenir Next', weight: 600, style: 'normal', status: 'idle' },
      { family: 'Avenir Next', weight: 700, style: 'normal', status: 'idle' },
    ]);
  });

  it('counts a weight joined to the slant after it as no qualifier, as it reads the weight', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [
      fontData('Futura', 'Condensed DemiBold Italic'),
      fontData('Futura', 'Demi Oblique'),
      fontData('Futura', 'Wide Thin'),
      fontData('Futura', 'Ultra Thin'),
    ]));
    await enableLocalFontOutlines();
    expect(outlineCssSource('Futura', 600, 'italic')).toMatchObject({ src: 'local("Futura-DemiOblique")' });
    expect(outlineCssSource('Futura', 100, 'normal')).toMatchObject({ src: 'local("Futura-UltraThin")' });
  });

  it('counts a qualifier run together with a weight, keeping the plain face of the slot', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [
      fontData('Gill Sans', 'DisplayBold'),
      fontData('Gill Sans', 'Bold'),
      fontData('Gill Sans', 'W3'),
    ]));
    await enableLocalFontOutlines();
    expect(outlineCssSource('Gill Sans', 700, 'normal')).toMatchObject({ src: 'local("GillSans-Bold")' });
    expect(outlineCssSource('Gill Sans', 300, 'normal')).toMatchObject({ src: 'local("GillSans-W3")' });
  });

  it('gives the 400 slot to a Roman or Plain face over a lighter Book', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [
      fontData('Avenir', 'Book'),
      fontData('Avenir', 'Roman'),
      fontData('Times', 'Book Italic'),
      fontData('Times', 'Plain Italic'),
      fontData('Optima', 'Book'),
    ]));
    await enableLocalFontOutlines();
    expect(outlineCssSource('Avenir', 400, 'normal')).toMatchObject({ src: 'local("Avenir-Roman")' });
    expect(outlineCssSource('Times', 400, 'italic')).toMatchObject({ src: 'local("Times-PlainItalic")' });
    expect(outlineCssSource('Optima', 400, 'normal')).toMatchObject({ src: 'local("Optima-Book")' });
  });

  it('gives the 100 slot to a W1 face over a lighter W0, which takes it alone', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [
      fontData('Hiragino Sans', 'W0'),
      fontData('Hiragino Sans', 'W1'),
      fontData('Hiragino Maru', 'W1'),
      fontData('Hiragino Maru', 'W0'),
      fontData('Hiragino Mincho', 'W0'),
    ]));
    await enableLocalFontOutlines();
    expect(outlineCssSource('Hiragino Sans', 100, 'normal')).toMatchObject({ src: 'local("HiraginoSans-W1")' });
    expect(outlineCssSource('Hiragino Maru', 100, 'normal')).toMatchObject({ src: 'local("HiraginoMaru-W1")' });
    expect(outlineCssSource('Hiragino Mincho', 100, 'normal')).toMatchObject({ src: 'local("HiraginoMincho-W0")' });
  });

  it('registers no face of another width, even where the family has no normal one at that weight', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [
      fontData('Helvetica Neue', 'Bold'),
      fontData('Helvetica Neue', 'Condensed Black'),
      fontData('Helvetica Neue', 'CondensedBold'),
      fontData('DIN', 'Bold Cond'),
      fontData('DIN', 'Demi Cond'),
      fontData('DIN', 'ExtraWide'),
      fontData('Futura', 'Wide Thin'),
    ]));
    expect(await enableLocalFontOutlines()).toMatchObject({ families: ['Helvetica Neue'], faces: 1 });
    expect(listFontOutlines()).toEqual([{ family: 'Helvetica Neue', weight: 700, style: 'normal', status: 'idle' }]);
  });

  it.each([
    'XCond Bold', 'XXCond', 'XCondBold', 'SemiCond Bold', 'CondDisplay', 'XWide', 'SuperWide Light', 'Extra Narrow',
    'Cn', 'BoldCn', 'XCn Bold', 'Extra Cn', 'Demi Cn', 'Ext', 'Bold Ext', 'UltraExt Black', 'Exp Medium', 'SemiExp', 'Compr', 'XCompr Bold',
  ])('registers no face of the style "%s", whose width is not normal', async (style) => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [fontData('Probe', style)]));
    expect(await enableLocalFontOutlines()).toMatchObject({ families: [], faces: 0 });
  });

  it.each(['Extra Bold', 'ExtraBold Italic', 'Extra Light', 'XLight', 'Text', 'Text Bold', 'Display', 'Expert', 'W6'])(
    'registers a face of the style "%s", whose width is normal', async (style) => {
      vi.stubGlobal('queryLocalFonts', vi.fn(async () => [fontData('Probe', style)]));
      expect(await enableLocalFontOutlines()).toMatchObject({ families: ['Probe'], faces: 1 });
    });

  it('keeps a face the app registered for the same variant unless asked to replace it', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [fontData('Inter', 'Regular'), fontData('Inter', 'Bold')]));
    registerFontOutlines('Inter', {}, 'https://example.com/inter.ttf');
    expect(await enableLocalFontOutlines()).toMatchObject({ faces: 1, kept: 1 });
    expect(outlineCssSource('Inter', 400, 'normal')).toMatchObject({ url: 'url("https://example.com/inter.ttf")' });
    // Every installed face kept, and the family has outlines, so it is still listed.
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [fontData('Inter', 'Regular')]));
    expect(await enableLocalFontOutlines()).toEqual({ families: ['Inter'], faces: 0, kept: 1 });
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [fontData('Inter', 'Regular'), fontData('Inter', 'Bold')]));
    // A face the last call registered is its own to replace.
    expect(await enableLocalFontOutlines()).toMatchObject({ faces: 1, kept: 1 });
    expect(await enableLocalFontOutlines({ replace: true })).toMatchObject({ faces: 2, kept: 0 });
    expect(outlineCssSource('Inter', 400, 'normal')).toMatchObject({ src: 'local("Inter-Regular")' });
  });

  it('releases only the faces it registered, not ones the app registered before or over them', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [
      fontData('Inter', 'Regular'), fontData('Inter', 'Bold'), fontData('Inter', 'Italic'),
    ]));
    registerFontOutlines('Inter', {}, 'https://example.com/inter.ttf');
    registerFontOutlines('Inter', { weight: 300 }, 'https://example.com/inter-light.ttf');
    const held = await registerLocalFontOutlines();
    registerFontOutlines('Inter', { style: 'italic' }, 'https://example.com/inter-italic.ttf');
    held.release();
    expect(listFontOutlines().map((f) => [f.weight, f.style])).toEqual([[300, 'normal'], [400, 'italic'], [400, 'normal']]);
  });

  it('keeps a shared outline until its last holder releases it', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [fontData('Inter', 'Regular')]));
    const first = await registerLocalFontOutlines({}, true);
    const second = await registerLocalFontOutlines({}, true);
    second.release();
    expect(listFontOutlines().map((face) => face.family)).toEqual(['Inter']);
    first.release();
    expect(listFontOutlines()).toEqual([]);
  });

  describe('holds on a face several requests want', () => {
    const inter = () => listFontOutlines().filter((f) => f.family === 'Inter').length;
    const hold = (replace = false) => registerLocalFontOutlines({ replace }, true);
    beforeEach(() => { vi.stubGlobal('queryLocalFonts', vi.fn(async () => [fontData('Inter', 'Regular')])); });

    it('leaves a face enabled for good registered when a later hold on it is released', async () => {
      await enableLocalFontOutlines();
      (await hold()).release();
      expect(inter()).toBe(1);
      (await hold(true)).release();
      expect(inter()).toBe(1);
    });

    it('leaves a face registered when it was enabled for good between two holds', async () => {
      const first = await hold();
      await enableLocalFontOutlines();
      const second = await hold();
      second.release();
      expect(inter()).toBe(1);
      first.release();
      expect(inter()).toBe(1);
    });

    it.each([[0, 1, 2], [2, 1, 0], [1, 0, 2]])('drops a replaced face with the last of its holds (%i, %i, %i)', async (...order) => {
      const all = [await hold(), await hold(true), await registerLocalFontOutlines()];
      for (const i of order.slice(0, 2)) {
        all[i]!.release();
        all[i]!.release();
        expect(inter()).toBe(1);
      }
      all[order[2]!]!.release();
      expect(inter()).toBe(0);
    });

    it('ends its holds where the app unregisters the face or registers its own', async () => {
      const first = await hold();
      unregisterFontOutlines('Inter');
      const second = await hold();
      first.release();
      expect(inter()).toBe(1);
      registerFontOutlines('Inter', {}, 'https://example.com/inter.ttf');
      const third = await hold(true);
      second.release();
      expect(inter()).toBe(1);
      third.release();
      expect(inter()).toBe(0);
    });
  });

  it('registers the rest when a glyph-ready subscriber drops or takes over a face as it lands', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [
      fontData('Inter', 'Regular'), fontData('Inter', 'Bold'), fontData('Inter', 'Italic'),
    ]));
    let reconciled = false;
    const stop = subscribeGlyphReady(() => {
      if (outlineCssSource('Inter', 400, 'normal')) unregisterFontOutlines('Inter');
      if (!reconciled && outlineCssSource('Inter', 700, 'normal')) {
        reconciled = true;
        registerFontOutlines('Inter', { weight: 700 }, 'https://example.com/inter-bold.ttf');
      }
    });
    const held = await registerLocalFontOutlines({}, true);
    stop();
    expect(listFontOutlines().map((f) => [f.weight, f.style])).toEqual([[400, 'italic'], [700, 'normal']]);
    // The subscriber's own face is the app's, to keep.
    expect(await enableLocalFontOutlines()).toMatchObject({ faces: 2, kept: 1 });
    held.release();
    expect(outlineCssSource('Inter', 700, 'normal')).toHaveProperty('url');
  });

  it('reports what is registered once a glyph-ready subscriber has dropped or taken over a face', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [
      fontData('Dropped', 'Regular'), fontData('Inter', 'Regular'), fontData('Taken', 'Regular'),
    ]));
    let taken = false;
    const stop = subscribeGlyphReady(() => {
      if (outlineCssSource('Dropped', 400, 'normal')) unregisterFontOutlines('Dropped');
      if (!taken && outlineCssSource('Taken', 400, 'normal')) {
        taken = true;
        registerFontOutlines('Taken', {}, 'https://example.com/taken.ttf');
      }
    });
    const result = await enableLocalFontOutlines();
    stop();
    expect(result).toEqual({ families: ['Inter', 'Taken'], faces: 1, kept: 0 });
  });

  it('honors a family filter', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [
      fontData('Georgia', 'Regular'),
      fontData('Impact', 'Regular'),
      fontData('Zapfino', 'Regular'),
    ]));

    const result = await enableLocalFontOutlines({ families: ['Impact'] });

    expect(result.families).toEqual(['Impact']);
    expect(listFontOutlines().map((f) => f.family)).toEqual(['Impact']);
  });

  it('matches a requested family in any case, and registers it under each spelling asked for', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [fontData('Arial', 'Regular'), fontData('Arial', 'Bold')]));
    const result = await enableLocalFontOutlines({ families: ['arial', 'ARIAL'] });
    expect(result).toEqual({ families: ['arial', 'ARIAL'], faces: 4, kept: 0 });
    expect(outlineCssSource('arial', 700, 'normal')).toMatchObject({ src: 'local("Arial-Bold")' });
    expect(outlineCssSource('ARIAL', 400, 'normal')).toMatchObject({ src: 'local("Arial-Regular")' });
    expect(outlineCssSource('Arial', 400, 'normal')).toBeNull();
  });

  it('matches a requested family whose case folds to more letters, under the spelling asked for', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [fontData('Straße', 'Regular')]));
    expect(await enableLocalFontOutlines({ families: ['STRASSE'] })).toEqual({ families: ['STRASSE'], faces: 1, kept: 0 });
    expect(outlineCssSource('STRASSE', 400, 'normal')).toMatchObject({ src: 'local("Straße-Regular")' });
  });

  // "Helvetica Neue Condensed Bold" reduces to the same 700/normal slot as
  // "Helvetica Neue Bold", and only one of them can hold it. The plain face
  // has to win from either query order, or a condensed face paints at the
  // upright face's advances on whichever machine reports it last.
  it.each([['qualified first', true], ['plain first', false]])(
    'keeps the plain face when a qualified one lands on the same slot (%s)',
    async (_label, qualifiedFirst) => {
      const plain = fontData('Helvetica Neue', 'Bold');
      const condensed = fontData('Helvetica Neue', 'Condensed Bold');
      const plainBlob = vi.spyOn(plain, 'blob');
      const condensedBlob = vi.spyOn(condensed, 'blob');
      vi.stubGlobal('queryLocalFonts', vi.fn(async () =>
        (qualifiedFirst ? [condensed, plain] : [plain, condensed])));

      const result = await enableLocalFontOutlines();

      expect(result.faces).toBe(1);
      expect(listFontOutlines()).toEqual([
        { family: 'Helvetica Neue', weight: 700, style: 'normal', status: 'idle' },
      ]);
      glyphOutline('Helvetica Neue', 700, 'normal', 65);
      await vi.waitFor(() => expect(plainBlob).toHaveBeenCalled());
      expect(condensedBlob).not.toHaveBeenCalled();
    },
  );

  it('propagates a denied permission and registers nothing', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => {
      throw new DOMException('The user denied access', 'NotAllowedError');
    }));

    await expect(enableLocalFontOutlines()).rejects.toThrow(/denied/);
    expect(listFontOutlines()).toEqual([]);
  });
});

describe('the variant an installed face takes', () => {
  beforeEach(() => {
    _resetFontOutlinesForTests();
    vi.unstubAllGlobals();
  });

  const src = (family: string, weight: number, style: 'normal' | 'italic' = 'normal') =>
    (outlineCssSource(family, weight, style) as { src?: string } | null)?.src;

  it('reads an X-abbreviated extra weight as the extra weight, so XLight and Light keep their own slots', async () => {
    expect(parseFontStyle('XLight').weight).toBe(200);
    expect(parseFontStyle('X Bold').weight).toBe(800);
    expect(parseFontStyle('XBlack Italic')).toEqual({ weight: 950, style: 'italic' });
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [fontData('Probe', 'XLight'), fontData('Probe', 'Light')]));
    expect(await enableLocalFontOutlines()).toMatchObject({ faces: 2 });
    expect(src('Probe', 200)).toBe('local("Probe-XLight")');
    expect(src('Probe', 300)).toBe('local("Probe-Light")');
  });

  it.each([['Heavy first', false], ['Black first', true]])(
    'puts a family\'s Heavy at 800 beside its Black at 900 (%s)', async (_label, blackFirst) => {
      const faces = [fontData('Avenir', 'Heavy'), fontData('Avenir', 'Black'), fontData('Avenir', 'Heavy Oblique')];
      vi.stubGlobal('queryLocalFonts', vi.fn(async () => (blackFirst ? [...faces].reverse() : faces)));
      expect(await enableLocalFontOutlines()).toMatchObject({ faces: 3 });
      expect(src('Avenir', 800)).toBe('local("Avenir-Heavy")');
      expect(src('Avenir', 900)).toBe('local("Avenir-Black")');
      // Its Heavy Oblique has no Black Oblique beside it, so it is the 900 that CSS calls Heavy.
      expect(src('Avenir', 900, 'italic')).toBe('local("Avenir-HeavyOblique")');
    });

  it.each([['Heavy first', false], ['Black first', true]])(
    'gives 900 to Black over Heavy where the family\'s ExtraBold holds 800 (%s)', async (_label, blackFirst) => {
      const faces = [fontData('Probe', 'ExtraBold'), fontData('Probe', 'Heavy'), fontData('Probe', 'Black')];
      vi.stubGlobal('queryLocalFonts', vi.fn(async () => (blackFirst ? [faces[0]!, faces[2]!, faces[1]!] : faces)));
      await enableLocalFontOutlines();
      expect(src('Probe', 800)).toBe('local("Probe-ExtraBold")');
      expect(src('Probe', 900)).toBe('local("Probe-Black")');
    });

  it('leaves a lone Heavy at 900', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [fontData('Probe', 'Heavy')]));
    await enableLocalFontOutlines();
    expect(listFontOutlines()).toEqual([{ family: 'Probe', weight: 900, style: 'normal', status: 'idle' }]);
  });

  it('takes the weight and slant a localized style leaves out from the PostScript name', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [
      { ...fontData('Probe', 'Gras Italique'), postscriptName: 'Probe-BoldItalic' },
      { ...fontData('Probe', 'Fett'), postscriptName: 'Probe-Bold' },
      // What the style string states wins over the name.
      { ...fontData('Probe', 'Light'), postscriptName: 'Probe-Black' },
      // A face neither names keeps losing the 400 slot to a plain one.
      { ...fontData('Probe', 'Normaali'), postscriptName: 'Probe' },
      fontData('Probe', 'Regular'),
    ]));
    await enableLocalFontOutlines();
    expect(src('Probe', 700, 'italic')).toBe('local("Probe-BoldItalic")');
    expect(src('Probe', 700)).toBe('local("Probe-Bold")');
    expect(src('Probe', 300)).toBe('local("Probe-Black")');
    expect(src('Probe', 400)).toBe('local("Probe-Regular")');
  });

  it.each([['Oblique first', false], ['Italic first', true]])(
    'gives the italic slot to a true Italic over an Oblique (%s)', async (_label, italicFirst) => {
      const faces = [fontData('Probe', 'Oblique'), fontData('Probe', 'Italic')];
      vi.stubGlobal('queryLocalFonts', vi.fn(async () => (italicFirst ? [...faces].reverse() : faces)));
      await enableLocalFontOutlines();
      expect(src('Probe', 400, 'italic')).toBe('local("Probe-Italic")');
    });
});

describe('what a request reports and shares', () => {
  beforeEach(() => {
    _resetFontOutlinesForTests();
    vi.unstubAllGlobals();
  });

  it('counts as kept only the app registrations still in place once every face has landed', async () => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [fontData('A', 'Regular'), fontData('A', 'Bold')]));
    registerFontOutlines('A', {}, 'https://example.com/a.ttf');
    const stop = subscribeGlyphReady(() => {
      if (outlineCssSource('A', 700, 'normal') && outlineCssSource('A', 400, 'normal')) unregisterFontOutlines('A');
    });
    const result = await enableLocalFontOutlines();
    stop();
    expect(result).toMatchObject({ faces: 1, kept: 0 });
  });

  const good = () => new Blob([writeFont({ family: 'A', unitsPerEm: 1000, glyphs: [{ unicodes: [65], advance: 500, contours: [] }] })]);

  it('replaces a failed registration rather than sharing it, keeping the earlier request\'s hold', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [{ ...fontData('A', 'Regular'), blob: async () => { throw new Error('unreadable'); } }]));
    const first = await registerLocalFontOutlines({}, true);
    expect(await loadFontOutlines('A')).toBe('failed');
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [{ ...fontData('A', 'Regular'), blob: async () => good() }]));
    const second = await registerLocalFontOutlines({}, true);
    expect(await loadFontOutlines('A')).toBe('ready');
    first.release();
    expect(outlineStatus('A', 400, 'normal')).toBe('ready');
    second.release();
    expect(listFontOutlines()).toEqual([]);
  });

  it('shares a healthy face from the same installed face, so a second request does not restart its load', async () => {
    const blob = vi.fn(async () => good());
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [{ ...fontData('A', 'Regular'), blob }]));
    const first = await registerLocalFontOutlines({}, true);
    expect(await loadFontOutlines('A')).toBe('ready');
    const second = await registerLocalFontOutlines({}, true);
    expect(outlineStatus('A', 400, 'normal')).toBe('ready');
    expect(blob).toHaveBeenCalledTimes(1);
    second.release();
    first.release();
    expect(listFontOutlines()).toEqual([]);
  });

  it.each([[0, 1], [1, 0]])('draws from the installed face a later request chose, released in order %i, %i', async (...order) => {
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [fontData('Hiragino Sans', 'W0')]));
    const held = [await registerLocalFontOutlines({}, true)];
    expect(outlineCssSource('Hiragino Sans', 100, 'normal')).toMatchObject({ src: 'local("HiraginoSans-W0")' });
    vi.stubGlobal('queryLocalFonts', vi.fn(async () => [fontData('Hiragino Sans', 'W0'), fontData('Hiragino Sans', 'W1')]));
    held.push(await registerLocalFontOutlines({}, true));
    expect(outlineCssSource('Hiragino Sans', 100, 'normal')).toMatchObject({ src: 'local("HiraginoSans-W1")' });
    held[order[0]!]!.release();
    expect(listFontOutlines()).toHaveLength(1);
    held[order[1]!]!.release();
    expect(listFontOutlines()).toEqual([]);
  });
});
