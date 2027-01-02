import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveTextStyle } from '@weasel-js/text';
import { holdForFaces, installSelectionStyle, openingRange } from './overlayOpen';

afterEach(() => {
  document.head.innerHTML = '';
  vi.restoreAllMocks();
});

describe('installSelectionStyle', () => {
  it('writes a selection color that is not a CSS color nowhere, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const style = resolveTextStyle({
      selectionBackground: '#ff0',
      selectionColor: 'rgb(0 0 0) } body { background: url(x)',
    });
    const el = installSelectionStyle(document.body, 'edit-1', style);
    expect(el?.textContent).toBe('.edit-1::selection, .edit-1 *::selection { background: #ff0; }');
    expect(document.head.textContent).not.toContain('body');
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/selectionColor .* is not a CSS color/));
  });

  it('writes nothing when no color is one', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const style = resolveTextStyle({ selectionBackground: 'red; } * { color: red', caretColor: '#000' });
    expect(installSelectionStyle(document.body, 'edit-2', style)).toBeNull();
    expect(document.head.querySelectorAll('style')).toHaveLength(0);
  });
});

describe('openingRange', () => {
  it('clamps a negative caret to the start of the text', () => {
    const overlay = document.createElement('div');
    overlay.textContent = 'abc';
    const range = openingRange(overlay, -1);
    expect(range.collapsed).toBe(true);
    expect(range.startContainer).toBe(overlay.firstChild);
    expect(range.startOffset).toBe(0);
  });

  it("puts an 'end' caret after the last character", () => {
    const overlay = document.createElement('div');
    overlay.textContent = 'abc';
    const range = openingRange(overlay, 'end');
    expect(range.collapsed).toBe(true);
    expect(range.startContainer).toBe(overlay.firstChild);
    expect(range.startOffset).toBe(3);
  });
});

describe('holdForFaces', () => {
  it('reports a rejected CSS font load as fallback', async () => {
    const doc = { fonts: { check: () => false, load: () => Promise.reject(new Error('missing face')) } } as unknown as Document;
    await expect(holdForFaces(resolveTextStyle({ fontFamily: 'Web Font' }), [], doc)).resolves.toBe('fallback');
  });

  it('waits on a face the page\'s CSS defines and is still loading', async () => {
    let loaded = (): void => {};
    const fonts = {
      check: vi.fn(() => false),
      load: vi.fn(() => new Promise<FontFace[]>((resolve) => { loaded = () => resolve([]); })),
    };
    const doc = { fonts } as unknown as Document;
    const hold = holdForFaces(resolveTextStyle({ fontFamily: 'Web Font' }), [], doc, '日本語');
    if (!hold || hold === 'fallback') throw new Error('expected a pending font load');
    expect(fonts.load).toHaveBeenCalledWith(expect.stringContaining('Web Font'), '日本語');
    let done = false;
    void hold.then(() => { done = true; });
    await Promise.resolve();
    expect(done).toBe(false);
    loaded();
    await hold;
    expect(done).toBe(true);
  });

  describe('samples the characters the overlay draws, for a face that covers only capitals', () => {
    /** A font set whose one unloaded face covers A–Z: a sample with none of them matches no face and checks ready. */
    function upperOnly() {
      const fonts = { check: vi.fn((_: string, sample: string) => !/[A-Z]/.test(sample)), load: vi.fn(() => Promise.resolve([])) };
      return { fonts, doc: { fonts } as unknown as Document };
    }

    it.each([
      ['the node transforms', { textTransform: 'uppercase' }, []],
      ['a run transforms', {}, [{ text: 'abc', textTransform: 'uppercase' }]],
      ['the node synthesizes small caps', { fontVariantCaps: 'small-caps' }, []],
      ['a run synthesizes small caps', {}, [{ text: 'abc', fontVariantCaps: 'small-caps' }]],
    ] as const)('waits on it where %s', (_, node, runs) => {
      const { fonts, doc } = upperOnly();
      const hold = holdForFaces(resolveTextStyle({ fontFamily: 'Capitals', ...node }), runs, doc, 'abc');
      expect(hold).not.toBeNull();
      expect(fonts.load).toHaveBeenCalledWith(expect.stringContaining('Capitals'), 'ABC');
    });

    it('capitalizes a word split across runs once', () => {
      const { fonts, doc } = upperOnly();
      holdForFaces(resolveTextStyle({ fontFamily: 'Capitals', textTransform: 'capitalize' }), [{ text: 'ab' }, { text: 'c d' }], doc);
      expect(fonts.load).toHaveBeenCalledWith(expect.stringContaining('Capitals'), 'Abc D');
    });

    it('holds for nothing for lowercase it draws as lowercase', () => {
      const { doc } = upperOnly();
      expect(holdForFaces(resolveTextStyle({ fontFamily: 'Capitals' }), [], doc, 'abc')).toBeNull();
    });
  });

  it('holds for nothing when the page has the face in hand', () => {
    const doc = { fonts: { check: () => true, load: vi.fn() } } as unknown as Document;
    expect(holdForFaces(resolveTextStyle({ fontFamily: 'Web Font' }), [], doc)).toBeNull();
  });
});
