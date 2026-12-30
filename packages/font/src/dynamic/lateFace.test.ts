import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  getDynamicFace, refreshCanvasFont, resetBakeBudget,
  _resetDynamicFontsForTests, __setGlyphRasterizerForTests, _getPagesForTests,
} from './dynamicAtlas';
import { subscribeGlyphReady } from '../glyphReady';
import { BAKE_SIZE } from './glyphRasterizer';
import * as fc from 'fast-check';
import { cssString, familyNamesOf } from '../cssFamily';

beforeEach(() => _resetDynamicFontsForTests());
afterEach(() => vi.restoreAllMocks());

describe('refreshCanvasFont', () => {
  /** A rasterizer whose every measure follows `wide`, as a face that just loaded would. */
  function swappable(): { wide: boolean } {
    const state = { wide: false };
    __setGlyphRasterizerForTests({
      faceMetrics: () => (state.wide ? { ascent: 44, descent: 12 } : { ascent: 40, descent: 8 }),
      rasterize: () => ({
        width: 20, height: 24, alpha: new Uint8ClampedArray(480).fill(255),
        left: -8, top: 26, advance: state.wide ? 30 : 22,
      }),
    });
    return state;
  }

  it('measures a family again in the faces already handed out, and says so', () => {
    const state = swappable();
    const notified = vi.fn();
    subscribeGlyphReady(notified);
    const face = getDynamicFace('Roboto', 400, 'normal');
    const bold = getDynamicFace('Roboto', 700, 'normal');
    const other = getDynamicFace('Futura', 400, 'normal');
    const kept = other.requestGlyph(65);
    expect(face.requestGlyph(65).xadvance).toBe(22);
    bold.requestGlyph(65);

    state.wide = true;
    refreshCanvasFont('"roboto"');
    expect(notified).toHaveBeenCalledTimes(1);
    expect(getDynamicFace('Roboto', 400, 'normal')).toBe(face);
    expect(face.requestGlyph(65).xadvance).toBe(30);
    expect(face.font.chars).toHaveLength(1);
    expect(face.font.common).toMatchObject({ base: 44, lineHeight: 56 });
    expect(face.font.faceMetrics).toMatchObject({ ascent: 44 / BAKE_SIZE, descent: 12 / BAKE_SIZE });
    expect(bold.requestGlyph(65).xadvance).toBe(30);
    expect(other.requestGlyph(65)).toBe(kept);
  });

  it('measures a family again under any spelling CSS matches it by', () => {
    const state = swappable();
    const face = getDynamicFace('Straße', 400, 'normal');
    face.requestGlyph(65);
    state.wide = true;
    refreshCanvasFont('STRASSE');
    expect(face.requestGlyph(65).xadvance).toBe(30);
  });

  it('measures a face again by the string it was rasterized from, and by each name that string denotes', async () => {
    const spelled = fc.oneof(
      fc.constantFrom(
        "Hoefler's Text", 'Studio  Sans', 'My\\ Font', '"Inter", sans-serif', 'A\\26  B, serif',
        'Inter /* primary */, serif', "'Fira Code'", 'Acme\\  Sans, monospace',
      ),
      fc.string({ unit: fc.constantFrom('a', 'Z', ' ', "'", '"', '\\', '\u00a0', ',', '/', '*'), minLength: 1, maxLength: 8 }),
    );
    // A name that would read as a list or a quoted name on its own (`,`) is passed as the CSS string naming it.
    const spell = (name: string): string => {
      const read = familyNamesOf(name);
      return read.length === 1 && read[0] === name ? name : cssString(name);
    };
    await fc.assert(fc.property(spelled, fc.nat(), (family, pick) => {
      const names = familyNamesOf(family);
      fc.pre(names.length > 0);
      const by = [family, ...names.map(spell)][pick % (names.length + 1)]!;
      _resetDynamicFontsForTests();
      const state = swappable();
      const face = getDynamicFace(family, 400, 'normal');
      face.requestGlyph(65);
      state.wide = true;
      refreshCanvasFont(by);
      expect(face.requestGlyph(65).xadvance).toBe(30);
    }), { numRuns: 200 });
  });

  it('measures every family again when none is named', () => {
    const state = swappable();
    const a = getDynamicFace('Roboto', 400, 'normal');
    const b = getDynamicFace('Futura', 400, 'normal');
    a.requestGlyph(65);
    b.requestGlyph(65);
    state.wide = true;
    refreshCanvasFont();
    expect(a.requestGlyph(65).xadvance).toBe(30);
    expect(b.requestGlyph(65).xadvance).toBe(30);
  });

  it('says nothing for a family the tier holds no face of', () => {
    const notified = vi.fn();
    getDynamicFace('Roboto', 400, 'normal');
    subscribeGlyphReady(notified);
    refreshCanvasFont('Futura');
    expect(notified).not.toHaveBeenCalled();
  });

  it('does not bake a glyph that was waiting when its face was measured again', () => {
    vi.useFakeTimers();
    try {
      swappable();
      resetBakeBudget(0);
      const face = getDynamicFace('Roboto', 400, 'normal');
      face.requestGlyph(65);
      refreshCanvasFont('Roboto');
      vi.runAllTimers();
      expect(_getPagesForTests()).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a font the document finishes loading', () => {
  const fonts = new EventTarget();
  const loaded = (...families: string[]): Event =>
    Object.assign(new Event('loadingdone'), { fontfaces: families.map((family) => ({ family })) });
  beforeEach(() => { Object.defineProperty(document, 'fonts', { value: fonts, configurable: true }); });
  afterEach(() => { delete (document as { fonts?: unknown }).fonts; });

  it('is measured again when the tier holds a face of that family', () => {
    const state = { advance: 22 };
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 40, descent: 8 }),
      rasterize: () => ({ width: 0, height: 0, alpha: new Uint8ClampedArray(0), left: 0, top: 0, advance: state.advance }),
    });
    const face = getDynamicFace('Roboto', 400, 'normal');
    expect(face.requestGlyph(65).xadvance).toBe(22);
    state.advance = 30;
    fonts.dispatchEvent(loaded('Open Sans'));
    expect(face.requestGlyph(65).xadvance).toBe(22);
    fonts.dispatchEvent(loaded('Open Sans', '"Roboto"'));
    expect(face.requestGlyph(65).xadvance).toBe(30);
  });

  it('is matched by the name CSS reads from the face\'s descriptor, and by its spelling as written', () => {
    const state = { advance: 22 };
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 40, descent: 8 }),
      rasterize: () => ({ width: 0, height: 0, alpha: new Uint8ClampedArray(0), left: 0, top: 0, advance: state.advance }),
    });
    const comma = getDynamicFace('"Design, Display"', 400, 'normal');
    expect(comma.requestGlyph(65).xadvance).toBe(22);
    const escaped = getDynamicFace('A&B', 400, 'normal');
    const literal = getDynamicFace("Hoefler's Text", 400, 'normal');
    escaped.requestGlyph(65);
    literal.requestGlyph(65);
    state.advance = 30;
    fonts.dispatchEvent(loaded('Design, Display'));
    expect(comma.requestGlyph(65).xadvance).toBe(30);
    fonts.dispatchEvent(loaded('A\\26 B'));
    expect(escaped.requestGlyph(65).xadvance).toBe(30);
    expect(literal.requestGlyph(65).xadvance).toBe(22);
    fonts.dispatchEvent(loaded("Hoefler's Text"));
    expect(literal.requestGlyph(65).xadvance).toBe(30);
  });

  it('is listened for once, and no longer once the tier is reset', () => {
    const add = vi.spyOn(fonts, 'addEventListener');
    const remove = vi.spyOn(fonts, 'removeEventListener');
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 40, descent: 8 }),
      rasterize: () => ({ width: 0, height: 0, alpha: new Uint8ClampedArray(0), left: 0, top: 0, advance: 1 }),
    });
    getDynamicFace('Roboto', 400, 'normal');
    getDynamicFace('Futura', 400, 'normal');
    expect(add).toHaveBeenCalledTimes(1);
    _resetDynamicFontsForTests();
    expect(remove).toHaveBeenCalledWith('loadingdone', add.mock.calls[0][1]);
  });
});

it('refreshes a loaded face while another face is still loading', async () => {
  let ready!: () => void;
  const first = { family: 'Fast', status: 'loading', loaded: new Promise<void>((resolve) => { ready = resolve; }) };
  const second = { family: 'Slow', status: 'loading', loaded: new Promise<void>(() => {}) };
  const fonts = Object.assign(new EventTarget(), {
    forEach: (visit: (face: typeof first) => void) => [first, second].forEach(visit),
  });
  Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
  try {
    let advance = 22;
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 40, descent: 8 }),
      rasterize: () => ({ width: 0, height: 0, alpha: new Uint8ClampedArray(0), left: 0, top: 0, advance }),
    });
    const face = getDynamicFace('Fast', 400, 'normal');
    expect(face.requestGlyph(65).xadvance).toBe(22);
    fonts.dispatchEvent(new Event('loading'));
    advance = 30;
    first.status = 'loaded';
    ready();
    await first.loaded;
    expect(face.requestGlyph(65).xadvance).toBe(30);

    const glyph = face.requestGlyph(65);
    fonts.dispatchEvent(Object.assign(new Event('loadingdone'), { fontfaces: [first] }));
    expect(face.requestGlyph(65)).toBe(glyph);
  } finally {
    _resetDynamicFontsForTests();
    delete (document as { fonts?: unknown }).fonts;
  }
});
