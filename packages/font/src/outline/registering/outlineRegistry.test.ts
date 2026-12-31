import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  registerFontOutlines, unregisterFontOutlines, hasFontOutlines,
  outlineStatus, listFontOutlines, fontOutlineRegistry, glyphOutline, loadFontOutlines, outlineCssSource,
  _resetFontOutlinesForTests,
} from './outlineRegistry';
import type { OutlineFace, OutlineParser } from '../parsing/OutlineFace';
import { subscribeGlyphReady, glyphGeneration, _clearGlyphReadySubscribers } from '../../glyphReady';

/** A face that answers for 'A' and nothing else. */
const stubFace: OutlineFace = {
  unitsPerEm: 1000,
  ascender: 0.8,
  advanceOf: (cp: number) => (cp === 32 ? 0.25 : 0.6),
  kernOf: () => 0,
  glyphD: (cp) => (cp === 65 ? 'M0 0L0.5 -0.7L1 0Z' : null),
};

const stubParser: OutlineParser = () => stubFace;

/** Let the registry's internal load promise settle. */
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('outline registry', () => {
  beforeEach(() => {
    _resetFontOutlinesForTests();
    _clearGlyphReadySubscribers();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('registers without loading anything', () => {
    const source = vi.fn(() => new ArrayBuffer(4));
    registerFontOutlines('Fake', { weight: 400 }, source, { parser: stubParser });

    expect(hasFontOutlines('Fake', 400, 'normal')).toBe(true);
    expect(outlineStatus('Fake', 400, 'normal')).toBe('idle');
    // Registration is the cheap half — the bytes are not read until a frame
    // actually asks for a glyph.
    expect(source).not.toHaveBeenCalled();
  });

  it('returns null on the first ask, then the outline once loaded', async () => {
    registerFontOutlines('Fake', {}, new ArrayBuffer(4), { parser: stubParser });

    // Synchronous by construction: the first call can only start the load.
    expect(glyphOutline('Fake', 400, 'normal', 65)).toBeNull();
    expect(outlineStatus('Fake', 400, 'normal')).toBe('loading');

    await settle();
    expect(outlineStatus('Fake', 400, 'normal')).toBe('ready');
    expect(glyphOutline('Fake', 400, 'normal', 65)).toBe('M0 0L0.5 -0.7L1 0Z');
  });

  it('notifies glyph-ready when a face lands, so a static canvas redraws', async () => {
    // Subscribed after registering, which notifies in its own right: what
    // this pins is the landing, which is the half a static canvas waits on.
    registerFontOutlines('Fake', {}, new ArrayBuffer(4), { parser: stubParser });
    const seen = vi.fn();
    subscribeGlyphReady(seen);

    glyphOutline('Fake', 400, 'normal', 65);
    expect(seen).not.toHaveBeenCalled();
    await settle();
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('reports a codepoint the face lacks as null, and asks the face once', async () => {
    const glyphD = vi.fn(stubFace.glyphD);
    registerFontOutlines('Fake', {}, new ArrayBuffer(4), {
      parser: () => ({ unitsPerEm: 1000, ascender: 0.8, advanceOf: (cp: number) => (cp === 32 ? 0.25 : 0.6), kernOf: () => 0, glyphD }),
    });
    glyphOutline('Fake', 400, 'normal', 65);
    await settle();

    expect(glyphOutline('Fake', 400, 'normal', 0x4e00)).toBeNull();
    expect(glyphOutline('Fake', 400, 'normal', 0x4e00)).toBeNull();
    // The miss is memoized too: it is asked for on every frame that draws the
    // character, and re-deriving it would mean a cmap lookup forever.
    expect(glyphD).toHaveBeenCalledTimes(1);
  });

  it('matches the variant exactly rather than falling back', async () => {
    registerFontOutlines('Fake', { weight: 400, style: 'normal' }, new ArrayBuffer(4), {
      parser: stubParser,
    });
    glyphOutline('Fake', 400, 'normal', 65);
    await settle();

    // Painting 400-weight outlines at 700-weight advances looks worse than the
    // SDF it would replace, so a variant miss declines rather than substitutes.
    expect(glyphOutline('Fake', 700, 'normal', 65)).toBeNull();
    expect(glyphOutline('Fake', 400, 'italic', 65)).toBeNull();
    expect(glyphOutline('Other', 400, 'normal', 65)).toBeNull();
  });

  it('degrades to null and warns once when the bytes will not load', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerFontOutlines('Broken', {}, () => Promise.reject(new Error('offline')), {
      parser: stubParser,
    });

    glyphOutline('Broken', 400, 'normal', 65);
    await settle();

    expect(outlineStatus('Broken', 400, 'normal')).toBe('failed');
    expect(glyphOutline('Broken', 400, 'normal', 65)).toBeNull();
    glyphOutline('Broken', 400, 'normal', 66);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('offline');
  });

  it('survives a parser that throws on one glyph', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerFontOutlines('Fake', {}, new ArrayBuffer(4), {
      parser: () => ({
        unitsPerEm: 1000,
        ascender: 0.8,
        advanceOf: (cp: number) => (cp === 32 ? 0.25 : 0.6),
        kernOf: () => 0,
        glyphD: (cp) => {
          if (cp === 66) throw new Error('bad glyf entry');
          return 'M0 0Z';
        },
      }),
    });
    glyphOutline('Fake', 400, 'normal', 65);
    await settle();

    expect(glyphOutline('Fake', 400, 'normal', 66)).toBeNull();
    // One bad glyph costs that glyph, not the face.
    expect(glyphOutline('Fake', 400, 'normal', 65)).toBe('M0 0Z');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('warns again when a face registered again fails again', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const why of ['first', 'second']) {
      registerFontOutlines('Broken', {}, () => Promise.reject(new Error(why)), { parser: stubParser });
      await loadFontOutlines('Broken');
    }
    expect(warn.mock.calls.map((c) => String(c[0]).includes('second'))).toEqual([false, true]);
  });

  it('warns again when a face registered again fails a glyph', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const parser: OutlineParser = () => ({ ...stubFace, glyphD: () => { throw new Error('bad glyf entry'); } });
    for (let i = 0; i < 2; i++) {
      registerFontOutlines('Fake', {}, new ArrayBuffer(4), { parser });
      await loadFontOutlines('Fake');
      glyphOutline('Fake', 400, 'normal', 65);
    }
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('remembers a bounded number of glyphs, however many it is asked for', async () => {
    const glyphD = vi.fn((cp: number) => `M${cp} 0Z`);
    registerFontOutlines('Fake', {}, new ArrayBuffer(4), { parser: () => ({ ...stubFace, glyphD }) });
    await loadFontOutlines('Fake');
    for (let cp = 0; cp < 20_000; cp++) glyphOutline('Fake', 400, 'normal', cp);
    glyphD.mockClear();
    glyphOutline('Fake', 400, 'normal', 0);
    glyphOutline('Fake', 400, 'normal', 19_999);
    expect(glyphD.mock.calls).toEqual([[0]]);
  });

  it('reads a URL source through fetch', async () => {
    const bytes = new ArrayBuffer(8);
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      arrayBuffer: async () => bytes,
    })));
    const parser = vi.fn(stubParser);
    registerFontOutlines('Fake', {}, 'https://example.test/f.ttf', { parser });

    glyphOutline('Fake', 400, 'normal', 65);
    await settle();

    expect(fetch).toHaveBeenCalledWith('https://example.test/f.ttf');
    expect(parser).toHaveBeenCalledWith(bytes);
    vi.unstubAllGlobals();
  });

  it('reports an HTTP failure as a load failure, not a parse of the error page', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 })));
    registerFontOutlines('Fake', {}, 'https://example.test/missing.ttf', { parser: stubParser });

    glyphOutline('Fake', 400, 'normal', 65);
    await settle();

    expect(outlineStatus('Fake', 400, 'normal')).toBe('failed');
    expect(warn.mock.calls[0][0]).toContain('404');
    vi.unstubAllGlobals();
  });

  it('unregisters', async () => {
    registerFontOutlines('Fake', {}, new ArrayBuffer(4), { parser: stubParser });
    glyphOutline('Fake', 400, 'normal', 65);
    await settle();

    unregisterFontOutlines('Fake', {});
    expect(hasFontOutlines('Fake')).toBe(false);
    expect(outlineStatus('Fake')).toBeNull();
    expect(glyphOutline('Fake', 400, 'normal', 65)).toBeNull();
  });

  /**
   * A glyph contour is closed by definition — TrueType and CFF have no other
   * kind — but not every serializer says so, and the ones that don't are
   * invisible until someone strokes the result: a fill closes the contour
   * implicitly (earcut joins last to first), while a stroke follows the path
   * it is given and leaves the closing edge unpainted, capped at both ends.
   */
  describe('contour closure', () => {
    const openParser: OutlineParser = () => ({
      unitsPerEm: 1000,
      ascender: 0.8,
      advanceOf: (cp: number) => (cp === 32 ? 0.25 : 0.6),
      kernOf: () => 0,
      glyphD: (cp) => (cp === 65 ? 'M0 0L0.5-0.7L1 0' : null),
    });

    const twoContourParser: OutlineParser = () => ({
      unitsPerEm: 1000,
      ascender: 0.8,
      advanceOf: (cp: number) => (cp === 32 ? 0.25 : 0.6),
      kernOf: () => 0,
      glyphD: (cp) => (cp === 65 ? 'M0 0L1 0L1-1M0.2-0.2L0.8-0.2L0.8-0.8' : null),
    });

    it('closes a contour the parser left open', async () => {
      registerFontOutlines('Open', {}, new ArrayBuffer(4), { parser: openParser });
      glyphOutline('Open', 400, 'normal', 65);
      await settle();
      expect(glyphOutline('Open', 400, 'normal', 65)).toBe('M0 0L0.5-0.7L1 0Z');
    });

    it('preserves a compact implicit line after a rewritten relative move', async () => {
      const parser: OutlineParser = async (bytes) => ({ ...await openParser(bytes), glyphD: () => 'M0 0L1 0m1 0.0.5 1' });
      registerFontOutlines('Compact', {}, new ArrayBuffer(4), { parser });
      glyphOutline('Compact', 400, 'normal', 65);
      await settle();
      expect(glyphOutline('Compact', 400, 'normal', 65)).toBe('M0 0L1 0Zm2 0 .5 1Z');
    });

    it('closes every contour, not just the last', async () => {
      registerFontOutlines('Two', {}, new ArrayBuffer(4), { parser: twoContourParser });
      glyphOutline('Two', 400, 'normal', 65);
      await settle();
      expect(glyphOutline('Two', 400, 'normal', 65))
        .toBe('M0 0L1 0L1-1ZM0.2-0.2L0.8-0.2L0.8-0.8Z');
    });

    // A `Z` moves the pen back to its contour's start, so the relative `m` after
    // it grows by the way back, keeping every contour after it in place.
    it('closes a contour a relative move continues from, keeping the next one in place', async () => {
      const relative: OutlineParser = () => ({
        unitsPerEm: 1000,
        ascender: 0.8,
        advanceOf: () => 0.6,
        kernOf: () => 0,
        glyphD: (cp) => (cp === 65 ? 'M0 0L1 0L1-1m-0.8 0.8l0.6 0l0-0.6' : null),
      });
      registerFontOutlines('Rel', {}, new ArrayBuffer(4), { parser: relative });
      glyphOutline('Rel', 400, 'normal', 65);
      await settle();
      expect(glyphOutline('Rel', 400, 'normal', 65)).toBe('M0 0L1 0L1-1Zm0.2 -0.2l0.6 0l0-0.6Z');
    });
  });

  it('enumerates registered faces in a stable order', () => {
    registerFontOutlines('Zed', { weight: 700 }, new ArrayBuffer(4), { parser: stubParser });
    registerFontOutlines('Abe', { weight: 400, style: 'italic' }, new ArrayBuffer(4), { parser: stubParser });
    registerFontOutlines('Abe', { weight: 400 }, new ArrayBuffer(4), { parser: stubParser });

    expect(listFontOutlines()).toEqual([
      { family: 'Abe', weight: 400, style: 'italic', status: 'idle' },
      { family: 'Abe', weight: 400, style: 'normal', status: 'idle' },
      { family: 'Zed', weight: 700, style: 'normal', status: 'idle' },
    ]);
  });

  it('reflects each face under family|weight|style and notifies as its load state moves', async () => {
    const listener = vi.fn();
    const off = fontOutlineRegistry.subscribe(listener);
    registerFontOutlines('Fake', { weight: 700 }, new ArrayBuffer(4), { parser: stubParser });
    expect(listener).toHaveBeenCalledTimes(1);
    glyphOutline('Fake', 700, 'normal', 65);
    await settle();
    const [entry] = fontOutlineRegistry.entries();
    expect(entry).toMatchObject({ key: 'Fake|700|normal', value: { family: 'Fake', weight: 700, status: 'ready' } });
    expect(listener).toHaveBeenCalledTimes(3);
    off();
  });

  // `layoutCache` keys nothing on the font set and polls `glyphGeneration()`
  // instead, so a registration the counter does not move is a layout the
  // renderer keeps serving from the tier that is no longer registered.
  describe('glyph generation', () => {
    it('advances when a face is registered', () => {
      const before = glyphGeneration();
      registerFontOutlines('Fake', { weight: 400 }, new ArrayBuffer(4), { parser: stubParser });
      expect(glyphGeneration()).not.toBe(before);
    });

    it('advances when a face is unregistered', () => {
      registerFontOutlines('Fake', { weight: 400 }, new ArrayBuffer(4), { parser: stubParser });
      const before = glyphGeneration();
      unregisterFontOutlines('Fake', { weight: 400 });
      expect(glyphGeneration()).not.toBe(before);
    });

    // `disableMachineFontOutlines` sweeps 18 variants per family, nearly all
    // of them absent. A miss that invalidated every text layout in the app
    // would cost more than the registration it did not find.
    it('stands still when an unregister removes nothing', () => {
      const before = glyphGeneration();
      unregisterFontOutlines('Never Registered', { weight: 400 });
      expect(glyphGeneration()).toBe(before);
    });
  });

  describe('loadFontOutlines', () => {
    it('starts an idle face loading and resolves once it is ready', async () => {
      registerFontOutlines('Fake', {}, new ArrayBuffer(4), { parser: stubParser });
      const pending = loadFontOutlines('Fake');
      expect(outlineStatus('Fake', 400, 'normal')).toBe('loading');
      await expect(pending).resolves.toBe('ready');
      expect(glyphOutline('Fake', 400, 'normal', 65)).toBe('M0 0L0.5 -0.7L1 0Z');
    });

    it('joins a load a glyph request already started instead of parsing twice', async () => {
      const parser = vi.fn(stubParser);
      registerFontOutlines('Fake', {}, new ArrayBuffer(4), { parser });
      glyphOutline('Fake', 400, 'normal', 65);
      await expect(loadFontOutlines('Fake')).resolves.toBe('ready');
      expect(parser).toHaveBeenCalledTimes(1);
    });

    it('parses once when a subscriber asks for the face as it starts loading', async () => {
      const parser = vi.fn(stubParser);
      registerFontOutlines('Fake', {}, new ArrayBuffer(4), { parser });
      const loads: Promise<unknown>[] = [];
      let asked = 0;
      const off = fontOutlineRegistry.subscribe(() => {
        if (outlineStatus('Fake', 400, 'normal') === 'loading' && asked++ === 0) loads.push(loadFontOutlines('Fake'));
      });
      loads.push(loadFontOutlines('Fake'));
      await Promise.all(loads);
      off();
      expect(parser).toHaveBeenCalledTimes(1);
    });

    it('shares the read when the source requests its own face', async () => {
      const loads: Promise<unknown>[] = [];
      let asked = false;
      const source = vi.fn(() => {
        if (!asked) {
          asked = true;
          loads.push(loadFontOutlines('Fake'));
        }
        return new ArrayBuffer(4);
      });
      const parser = vi.fn(stubParser);
      registerFontOutlines('Fake', {}, source, { parser });
      await expect(loadFontOutlines('Fake')).resolves.toBe('ready');
      await expect(Promise.all(loads)).resolves.toEqual(['ready']);
      expect(source).toHaveBeenCalledTimes(1);
      expect(parser).toHaveBeenCalledTimes(1);
    });

    it('does not announce completion of an unregistered face', async () => {
      let finish!: (face: OutlineFace) => void;
      const parser = vi.fn(() => new Promise<OutlineFace>((resolve) => { finish = resolve; }));
      const unregister = registerFontOutlines('Fake', {}, new ArrayBuffer(4), { parser });
      const pending = loadFontOutlines('Fake');
      await settle();
      expect(parser).toHaveBeenCalledOnce();
      unregister();
      const generation = glyphGeneration();
      const updated = vi.fn();
      const off = fontOutlineRegistry.subscribe(updated);
      finish(stubFace);
      await expect(pending).resolves.toBeNull();
      await settle();
      off();
      expect(updated).not.toHaveBeenCalled();
      expect(glyphGeneration()).toBe(generation);
    });

    it('resolves to failed rather than rejecting when the bytes do not parse', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      registerFontOutlines('Fake', {}, new ArrayBuffer(4), {
        parser: () => { throw new Error('bad font'); },
      });
      await expect(loadFontOutlines('Fake')).resolves.toBe('failed');
    });

    it('resolves to null for a face nobody registered', async () => {
      await expect(loadFontOutlines('Nobody', { weight: 700 })).resolves.toBeNull();
    });

    it('settles on the registration that replaced the one it began loading', async () => {
      let release!: () => void;
      const held = new Promise<void>((r) => { release = r; });
      registerFontOutlines('Fake', {}, new ArrayBuffer(4), { parser: async () => { await held; return stubFace; } });
      const pending = loadFontOutlines('Fake');
      await settle();
      registerFontOutlines('Fake', {}, new ArrayBuffer(4), {
        parser: () => { throw new Error('bad font'); },
      });
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      release();
      await expect(pending).resolves.toBe('failed');
      expect(outlineStatus('Fake', 400, 'normal')).toBe('failed');
    });

    it('moves to a ready replacement without waiting for the load it replaced', async () => {
      registerFontOutlines('Fake', {}, () => new Promise<ArrayBuffer>(() => {}), { parser: stubParser });
      const pending = loadFontOutlines('Fake');
      await settle();
      registerFontOutlines('Fake', {}, new ArrayBuffer(4), { parser: stubParser });
      await expect(pending).resolves.toBe('ready');
    });

    it('reads a thunk source once when DOM text asks for the bytes before the canvas does', async () => {
      const source = vi.fn(() => new ArrayBuffer(4));
      registerFontOutlines('Fake', {}, source, { parser: stubParser });
      const css = outlineCssSource('Fake', 400, 'normal');
      if (!css || !('bytes' in css)) throw new Error('expected a bytes source');
      await css.bytes();
      await expect(loadFontOutlines('Fake')).resolves.toBe('ready');
      expect(source).toHaveBeenCalledTimes(1);
    });

    it('reads a thunk source again for DOM text after a failed read', async () => {
      const source = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(new ArrayBuffer(4));
      registerFontOutlines('Fake', {}, source, { parser: stubParser });
      const css = outlineCssSource('Fake', 400, 'normal');
      if (!css || !('bytes' in css)) throw new Error('expected a bytes source');
      await expect(css.bytes()).rejects.toThrow('offline');
      await expect(css.bytes()).resolves.toBeInstanceOf(ArrayBuffer);
    });

    it('resolves to null when the face is dropped while it loads', async () => {
      let release!: () => void;
      const held = new Promise<void>((r) => { release = r; });
      registerFontOutlines('Fake', {}, new ArrayBuffer(4), { parser: async () => { await held; return stubFace; } });
      const pending = loadFontOutlines('Fake');
      unregisterFontOutlines('Fake');
      release();
      await expect(pending).resolves.toBeNull();
    });
  });
});
