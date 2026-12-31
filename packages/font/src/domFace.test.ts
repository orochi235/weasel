import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cssFontFamily, cssFontFamilyLoading, _resetDomFacesForTests } from './domFace';
import { _resetFontRegistryForTests } from './registerFont';
import { registerCanvasFont, _resetDynamicFontsForTests, __setGlyphRasterizerForTests } from './dynamic/dynamicAtlas';
import {
  registerFontOutlines, loadFontOutlines, unregisterFontOutlines, outlineFace, _resetFontOutlinesForTests,
} from './outline/registering/outlineRegistry';
import { registerTestFont } from './testing/registerTestFont';
import { setDefaultFontFamily, setFontFallbackPolicy, _resetFallbackForTests } from './fallback';

/** jsdom has neither `FontFace` nor `document.fonts`; record what gets built. */
class StubFace {
  static made: StubFace[] = [];
  constructor(
    public family: string,
    public source: string | ArrayBuffer,
    public descriptors: FontFaceDescriptors,
  ) { StubFace.made.push(this); }
  static gate: Promise<unknown> = Promise.resolve();
  load() { return StubFace.gate.then(() => this); }
}

const PARSED = { unitsPerEm: 1000, ascender: 0.8, glyphD: () => null, advanceOf: () => 0.5, kernOf: () => 0 };

const fonts = { add: vi.fn(), delete: vi.fn() };

beforeEach(() => {
  _resetFontRegistryForTests();
  _resetDynamicFontsForTests();
  _resetFontOutlinesForTests();
  _resetDomFacesForTests();
  _resetFallbackForTests();
  StubFace.made = [];
  StubFace.gate = Promise.resolve();
  fonts.add.mockClear();
  fonts.delete.mockClear();
  vi.stubGlobal('FontFace', StubFace);
  Object.defineProperty(document, 'fonts', { value: fonts, configurable: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'fonts');
  vi.restoreAllMocks();
});

describe('cssFontFamily', () => {
  it('names a private face built from the outline file of the variant the canvas draws, one per variant', async () => {
    await registerTestFont('sans-serif');
    registerFontOutlines('sans-serif', {}, '/fonts/inter.ttf');
    registerFontOutlines('sans-serif', { weight: 700 }, '/fonts/inter-bold.ttf');

    expect(cssFontFamily('sans-serif')).toBe('"weasel-face-0", sans-serif');
    expect(StubFace.made.map((f) => [f.family, f.source, f.descriptors.weight])).toEqual([
      ['weasel-face-0', 'url("/fonts/inter.ttf")', '400'],
    ]);
    expect(cssFontFamily('sans-serif', 700)).toBe('"weasel-face-1", sans-serif');
    expect(StubFace.made.map((f) => [f.family, f.source, f.descriptors.weight])).toEqual([
      ['weasel-face-0', 'url("/fonts/inter.ttf")', '400'],
      ['weasel-face-1', 'url("/fonts/inter-bold.ttf")', '700'],
    ]);
    expect(fonts.add).toHaveBeenCalledTimes(2);
  });

  it('sets DOM text in the outline of the atlas variant the canvas fakes a weight from, not a nearer outline', async () => {
    await registerTestFont('F', 400);
    registerFontOutlines('F', {}, '/fonts/f.ttf');
    registerFontOutlines('F', { weight: 500 }, '/fonts/f-medium.ttf');
    expect(cssFontFamily('F', 600)).toBe('"weasel-face-0", "F"');
    expect(StubFace.made.map((f) => f.source)).toEqual(['url("/fonts/f.ttf")']);
  });

  it('names the canvas font the canvas substitutes, ahead of the family asked for', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    __setGlyphRasterizerForTests({
      faceMetrics: () => ({ ascent: 40, descent: 8 }),
      rasterize: () => ({ width: 0, height: 0, alpha: new Uint8ClampedArray(0), left: 0, top: 0, advance: 10 }),
    });
    registerCanvasFont('Arial');
    setFontFallbackPolicy('substitute');
    setDefaultFontFamily('Arial');
    expect(cssFontFamily('Missing')).toBe('"Arial", "Missing"');
  });

  it('builds each face once', async () => {
    await registerTestFont('sans-serif');
    registerFontOutlines('sans-serif', {}, '/fonts/inter.ttf');
    cssFontFamily('sans-serif');
    cssFontFamily('sans-serif', 700);
    expect(StubFace.made).toHaveLength(1);
  });

  it('replaces a face whose registration changed', async () => {
    await registerTestFont('sans-serif');
    registerFontOutlines('sans-serif', {}, '/fonts/a.ttf');
    cssFontFamily('sans-serif');
    registerFontOutlines('sans-serif', {}, '/fonts/b.ttf');
    cssFontFamily('sans-serif');
    expect(fonts.delete).toHaveBeenCalledWith(StubFace.made[0]);
    expect(StubFace.made[1].source).toBe('url("/fonts/b.ttf")');
  });

  it('drops the face of a variant when its registration is dropped, without being asked again', async () => {
    await registerTestFont('sans-serif');
    registerFontOutlines('sans-serif', {}, '/fonts/inter.ttf');
    registerFontOutlines('sans-serif', { weight: 700 }, '/fonts/inter-bold.ttf');
    cssFontFamily('sans-serif');
    cssFontFamily('sans-serif', 700);
    unregisterFontOutlines('sans-serif', { weight: 700 });
    expect(fonts.delete).toHaveBeenCalledWith(StubFace.made[1]);
    expect(fonts.delete).not.toHaveBeenCalledWith(StubFace.made[0]);
  });

  it('drops the face of an outline-only family whose last outline goes, though it now resolves elsewhere', () => {
    setFontFallbackPolicy('canvas');
    registerFontOutlines('Only', {}, new ArrayBuffer(8), { parser: () => PARSED });
    expect(cssFontFamily('Only')).toBe('"weasel-face-0", "Only"');
    unregisterFontOutlines('Only');
    expect(fonts.delete).toHaveBeenCalledWith(StubFace.made[0]);
  });

  it('drops the face of a variant whose replacement failed to load', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await registerTestFont('sans-serif');
    // The 700 face loads when the canvas resolves it, and must load, or its failure takes its DOM face out too.
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new ArrayBuffer(8))));
    registerFontOutlines('sans-serif', {}, '/fonts/inter.ttf', { parser: () => PARSED });
    registerFontOutlines('sans-serif', { weight: 700 }, '/fonts/inter-bold.ttf', { parser: () => PARSED });
    cssFontFamily('sans-serif');
    cssFontFamily('sans-serif', 700);
    await loadFontOutlines('sans-serif', { weight: 700 });
    registerFontOutlines('sans-serif', {}, () => Promise.reject(new Error('gone')));
    await loadFontOutlines('sans-serif');
    cssFontFamily('sans-serif');
    expect(fonts.delete).toHaveBeenCalledWith(StubFace.made[0]);
    expect(fonts.delete).not.toHaveBeenCalledWith(StubFace.made[1]);
  });

  it('takes the registration\'s cssSrc over its source', async () => {
    await registerTestFont('Helvetica');
    registerFontOutlines('Helvetica', {}, () => new ArrayBuffer(4), { cssSrc: 'local("Helvetica")' });
    cssFontFamily('Helvetica');
    expect(StubFace.made[0].source).toBe('local("Helvetica")');
  });

  it('hands over the bytes of a source with no URL', async () => {
    const bytes = new ArrayBuffer(8);
    const face = { unitsPerEm: 1000, ascender: 0.8, glyphD: () => null, advanceOf: () => 0.5, kernOf: () => 0 };
    registerFontOutlines('Custom', {}, bytes, { parser: () => face });
    expect(cssFontFamily('Custom')).toBe('"weasel-face-0", "Custom"');
    await vi.waitFor(() => expect(StubFace.made).toHaveLength(1));
    expect(StubFace.made[0].source).toBe(bytes);
  });

  it('leaves a family the canvas draws through the browser alone', () => {
    registerCanvasFont('Georgia');
    registerFontOutlines('Georgia', {}, '/fonts/georgia.ttf');
    expect(cssFontFamily('Georgia')).toBe('"Georgia"');
    expect(StubFace.made).toHaveLength(0);
  });

  it('warns once, and names the fix, for an atlas with no font file', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await registerTestFont('sans-serif');
    expect(cssFontFamily('sans-serif')).toBe('sans-serif');
    cssFontFamily('sans-serif');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('registerFontOutlines("sans-serif"');
  });

  it('quotes a family the DOM sets as it stands, so a name like Font 3D parses', () => {
    registerCanvasFont('Font 3D');
    expect(cssFontFamily('Font 3D')).toBe('"Font 3D"');
  });

  it('answers the family itself outside a browser', async () => {
    vi.stubGlobal('FontFace', undefined);
    await registerTestFont('sans-serif');
    registerFontOutlines('sans-serif', {}, '/fonts/inter.ttf');
    expect(cssFontFamily('sans-serif')).toBe('sans-serif');
  });
});

describe('building the DOM face when the bytes arrive', () => {
  it('builds it at registration from bytes handed over directly', async () => {
    const bytes = new ArrayBuffer(8);
    registerFontOutlines('Custom', {}, bytes, { parser: () => PARSED });
    expect(StubFace.made.map((f) => [f.family, f.source])).toEqual([['weasel-face-0', bytes]]);
    cssFontFamily('Custom');
    expect(StubFace.made).toHaveLength(1);
  });

  it('builds it from the bytes the canvas read, not the URL a second time', async () => {
    const bytes = new ArrayBuffer(8);
    await registerTestFont('sans-serif');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(bytes)));
    registerFontOutlines('sans-serif', {}, '/fonts/inter.ttf', { parser: () => PARSED });
    expect(StubFace.made).toHaveLength(0);
    await loadFontOutlines('sans-serif');
    expect(StubFace.made).toHaveLength(1);
    expect(Object.prototype.toString.call(StubFace.made[0].source)).toBe('[object ArrayBuffer]');
    cssFontFamily('sans-serif');
    expect(StubFace.made).toHaveLength(1);
  });

  it('fetches nothing for a URL or thunk registration', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const thunk = vi.fn(() => new ArrayBuffer(8));
    registerFontOutlines('A', {}, '/fonts/a.ttf');
    registerFontOutlines('B', {}, thunk);
    expect(fetch).not.toHaveBeenCalled();
    expect(thunk).not.toHaveBeenCalled();
    expect(StubFace.made).toHaveLength(0);
  });

  it('keeps a cssSrc over bytes the canvas read', async () => {
    await registerTestFont('Helvetica');
    registerFontOutlines('Helvetica', {}, () => new ArrayBuffer(4),
      { cssSrc: 'local("Helvetica")', parser: () => PARSED });
    await loadFontOutlines('Helvetica');
    expect(StubFace.made.map((f) => f.source)).toEqual(['local("Helvetica")']);
  });

  it('drops the bytes of a registration replaced while they loaded', async () => {
    await registerTestFont('sans-serif');
    const old = new ArrayBuffer(8);
    let arrive!: (b: ArrayBuffer) => void;
    registerFontOutlines('sans-serif', {}, () => new Promise<ArrayBuffer>((r) => { arrive = r; }),
      { parser: () => PARSED });
    // Starts this registration's load and no other: `loadFontOutlines` would go on to load its replacement.
    outlineFace('sans-serif', 400, 'normal');
    registerFontOutlines('sans-serif', {}, '/fonts/b.ttf', { parser: () => PARSED });
    arrive(old);
    await new Promise((r) => setTimeout(r, 0));
    expect(StubFace.made.map((f) => f.source)).not.toContain(old);
    cssFontFamily('sans-serif');
    expect(StubFace.made.map((f) => f.source)).toEqual(['url("/fonts/b.ttf")']);
  });
});

describe('cssFontFamilyLoading', () => {
  it('hands back the load in flight, then nothing once it lands', async () => {
    let open!: () => void;
    StubFace.gate = new Promise<void>((r) => { open = r; });
    await registerTestFont('sans-serif');
    registerFontOutlines('sans-serif', {}, '/fonts/inter.ttf');
    const loading = cssFontFamilyLoading('sans-serif');
    expect(loading).toBeInstanceOf(Promise);
    open();
    await loading;
    expect(cssFontFamilyLoading('sans-serif')).toBeNull();
  });

  it('waits on the variant asked for, not its siblings', async () => {
    await registerTestFont('sans-serif');
    registerFontOutlines('sans-serif', {}, '/fonts/inter.ttf');
    await cssFontFamilyLoading('sans-serif');
    let open!: () => void;
    StubFace.gate = new Promise<void>((r) => { open = r; });
    registerFontOutlines('sans-serif', { weight: 700 }, '/fonts/inter-bold.ttf');
    expect(cssFontFamilyLoading('sans-serif')).toBeNull();
    expect(cssFontFamilyLoading('sans-serif', 700)).toBeInstanceOf(Promise);
    open();
  });

  it('settles, without rejecting, on a face that fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    StubFace.gate = Promise.reject(new Error('bad font'));
    StubFace.gate.catch(() => {});
    await registerTestFont('sans-serif');
    registerFontOutlines('sans-serif', {}, '/fonts/inter.ttf');
    await expect(cssFontFamilyLoading('sans-serif')).resolves.toBeUndefined();
    expect(cssFontFamilyLoading('sans-serif')).toBeNull();
  });

  it('has nothing to wait for on a family the browser draws', () => {
    registerCanvasFont('Georgia');
    expect(cssFontFamilyLoading('Georgia')).toBeNull();
  });
});

describe('text in another document', () => {
  /** A document as an iframe has one: a font set and a `FontFace` of its own. */
  function frameDocument() {
    const made: StubFace[] = [];
    class FrameFace extends StubFace {
      constructor(family: string, source: string | ArrayBuffer, descriptors: FontFaceDescriptors) {
        super(family, source, descriptors);
        made.push(this);
      }
    }
    const set = { add: vi.fn(), delete: vi.fn() };
    const doc = { fonts: set, defaultView: { FontFace: FrameFace } } as unknown as Document;
    return { doc, set, made };
  }

  it('adds the face to that document, under the name the script\'s own uses', async () => {
    await registerTestFont('sans-serif');
    registerFontOutlines('sans-serif', {}, '/fonts/inter.ttf');
    const frame = frameDocument();
    expect(cssFontFamily('sans-serif', 400, 'normal', frame.doc)).toBe('"weasel-face-0", sans-serif');
    expect(frame.set.add).toHaveBeenCalledExactlyOnceWith(frame.made[0]);
    expect(fonts.add).not.toHaveBeenCalled();
    expect(cssFontFamily('sans-serif')).toBe('"weasel-face-0", sans-serif');
    expect(fonts.add).toHaveBeenCalledTimes(1);
  });

  it('reads a relative URL against the script\'s document, as the canvas does', async () => {
    await registerTestFont('A');
    await registerTestFont('B');
    registerFontOutlines('A', {}, 'fonts/a.ttf');
    registerFontOutlines('B', {}, () => new ArrayBuffer(4), { cssSrc: 'local("B"), url(b.woff2) format("woff2"), url(data:font/ttf,x)' });
    const { doc, made } = frameDocument();
    cssFontFamily('A', 400, 'normal', doc);
    cssFontFamily('B', 400, 'normal', doc);
    const at = (path: string) => new URL(path, document.baseURI).href;
    expect(made.map((f) => f.source)).toEqual([
      `url("${at('fonts/a.ttf')}")`,
      `local("B"), url("${at('b.woff2')}") format("woff2"), url("data:font/ttf,x")`,
    ]);
  });

  it('waits on the load in that document', async () => {
    await registerTestFont('sans-serif');
    registerFontOutlines('sans-serif', {}, '/fonts/inter.ttf');
    await cssFontFamilyLoading('sans-serif');
    const { doc } = frameDocument();
    const loading = cssFontFamilyLoading('sans-serif', 400, 'normal', doc);
    expect(loading).toBeInstanceOf(Promise);
    await loading;
    expect(cssFontFamilyLoading('sans-serif', 400, 'normal', doc)).toBeNull();
  });

  it('takes a dropped registration\'s face out of every document', async () => {
    await registerTestFont('sans-serif');
    registerFontOutlines('sans-serif', {}, '/fonts/inter.ttf');
    const frame = frameDocument();
    cssFontFamily('sans-serif');
    cssFontFamily('sans-serif', 400, 'normal', frame.doc);
    unregisterFontOutlines('sans-serif');
    expect(fonts.delete).toHaveBeenCalledTimes(1);
    expect(frame.set.delete).toHaveBeenCalledExactlyOnceWith(frame.made[0]);
  });

  it('puts a replacement whose bytes are in hand in every document that text was set in', async () => {
    registerFontOutlines('Custom', {}, new ArrayBuffer(8), { parser: () => PARSED });
    const frame = frameDocument();
    cssFontFamily('Custom', 400, 'normal', frame.doc);
    await vi.waitFor(() => expect(frame.made).toHaveLength(1));
    const bytes = new ArrayBuffer(8);
    registerFontOutlines('Custom', {}, bytes, { parser: () => PARSED });
    expect(frame.made.map((f) => f.family)).toEqual(['weasel-face-0', 'weasel-face-0']);
    expect(frame.made[1].source).toBe(bytes);
  });

  it('answers the family itself in a document no window shows', async () => {
    await registerTestFont('sans-serif');
    registerFontOutlines('sans-serif', {}, '/fonts/inter.ttf');
    const doc = { fonts: { add: vi.fn(), delete: vi.fn() }, defaultView: null } as unknown as Document;
    expect(cssFontFamily('sans-serif', 400, 'normal', doc)).toBe('sans-serif');
  });
});
