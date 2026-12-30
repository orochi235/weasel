/**
 * The registry is mocked: what this module decides is which families to
 * enroll, and that decision is made entirely from measured text widths.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';

const registerCanvasFont = vi.fn((_family: string) => () => {});
const listCanvasFonts = vi.fn(() => [] as { family: string; enrollment: string }[]);
const release = vi.fn();
const enableLocalFontOutlines = vi.fn(async (_opts?: { families?: readonly string[] }) =>
  ({ families: [] as string[], faces: 0 }));
vi.mock('./dynamic/dynamicAtlas', () => ({
  registerCanvasFont: (family: string) => registerCanvasFont(family),
  listCanvasFonts: () => listCanvasFonts(),
}));
vi.mock('./outline/localFonts', () => ({
  registerLocalFontOutlines: async (opts?: { families?: readonly string[] }) =>
    ({ result: await enableLocalFontOutlines(opts), release }),
}));

const {
  registerAvailableFonts, installedFamiliesIn, MACHINE_FONT_CANDIDATES,
  enableMachineFontOutlines, disableMachineFontOutlines,
} = await import('./machineFonts');

const { fontFamilies } = await import('./cssFamily');

const genreOf = (family: string) => MACHINE_FONT_CANDIDATES.find((c) => c.family === family)?.genre;

const GENERIC_WIDTH: Record<string, number> = { monospace: 600, serif: 500, 'sans-serif': 520 };

/**
 * Stub canvas text measurement: a font list whose first family is in `installed` measures at a width of its own,
 * and anything else at its generic's width, as a browser does for an absent family. `document.fonts.check` answers
 * true for every family, as the real API does for one the FontFaceSet does not hold.
 */
function withInstalled(
  installed: string[] | Error,
  widthOf: (family: string, sample: string, fallback: number) => number = () => 777,
  drawsAs: (family: string, sample: string, generic: string) => string = (family) => family,
): void {
  Object.defineProperty(document, 'fonts', { configurable: true, value: { check: () => true } });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => {
    let drawn = '';
    const ctx = {
      font: '10px sans-serif',
      clearRect(): void { drawn = ''; },
      fillText(sample: string): void {
        const { first, generic } = fontParts();
        drawn = first && Array.isArray(installed) && installed.includes(first)
          ? drawsAs(first, sample, generic) : generic;
      },
      getImageData(): { data: Uint8ClampedArray } {
        return { data: Uint8ClampedArray.from([...drawn].flatMap((c) => [0, 0, 0, c.charCodeAt(0)])) };
      },
      measureText(sample: string): { width: number } {
        if (installed instanceof Error) throw installed;
        const { first, generic } = fontParts();
        const fallback = GENERIC_WIDTH[generic]!;
        return { width: first && installed.includes(first) ? widthOf(first, sample, fallback) : fallback };
      },
    };
    function fontParts() {
      const list = ctx.font.replace(/^\d+px /, '');
      const first = /^"([^"]+)"/.exec(list)?.[1];
      const generic = list.split(',').map((name) => name.trim()).find((name) => Object.hasOwn(GENERIC_WIDTH, name)) ?? 'serif';
      return { first, generic };
    }
    return ctx;
  }) as never);
}

beforeEach(() => {
  vi.restoreAllMocks();
  registerCanvasFont.mockReset();
  listCanvasFonts.mockReset();
  listCanvasFonts.mockReturnValue([]);
  enableLocalFontOutlines.mockReset();
  enableLocalFontOutlines.mockResolvedValue({ families: [], faces: 0 });
  // Releases an earlier test's enable left with the module.
  disableMachineFontOutlines();
  release.mockReset();
});

describe('registerAvailableFonts', () => {
  it('enrolls only the families the machine actually has', () => {
    withInstalled(['Georgia', 'Impact']);
    const enrolled = registerAvailableFonts().families;
    expect(enrolled).toEqual(['Georgia', 'Impact']);
    expect(registerCanvasFont).toHaveBeenCalledTimes(2);
    expect(registerCanvasFont).toHaveBeenCalledWith('Georgia');
    expect(registerCanvasFont).toHaveBeenCalledWith('Impact');
  });

  it('releases each hold it took when disposed, once', () => {
    withInstalled(['Georgia', 'Impact']);
    const releases = [vi.fn(), vi.fn()];
    registerCanvasFont.mockReturnValueOnce(releases[0]!).mockReturnValueOnce(releases[1]!);
    const fonts = registerAvailableFonts();
    fonts.dispose();
    fonts.dispose();
    for (const release of releases) expect(release).toHaveBeenCalledTimes(1);
  });

  it('enrolls nothing when the machine has none of them', () => {
    withInstalled([]);
    expect(registerAvailableFonts().families).toEqual([]);
    expect(registerCanvasFont).not.toHaveBeenCalled();
  });

  it('does not enroll an absent family that document.fonts.check vouches for', () => {
    withInstalled(['Georgia']);
    expect(registerAvailableFonts().families).toEqual(['Georgia']);
  });

  it('quotes multi-word family names in the probe', () => {
    withInstalled(['Comic Sans MS', 'Times New Roman']);
    expect(registerAvailableFonts().families).toEqual(['Times New Roman', 'Comic Sans MS']);
  });

  it('writes a name holding a quote or a backslash as a CSS string the probe reads back', () => {
    withInstalled([]);
    const fonts: string[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => {
      const ctx = {
        clearRect(): void {}, fillText(): void {},
        getImageData: () => ({ data: new Uint8ClampedArray(4) }),
        measureText: () => ({ width: 500 }),
        set font(f: string) { fonts.push(f); },
        get font() { return fonts.at(-1) ?? ''; },
      };
      return ctx;
    }) as never);
    for (const family of ['Studio "Display"', 'Back\\slash']) {
      fonts.length = 0;
      installedFamiliesIn([family]);
      const probes = fonts.filter((f) => !/^\d+px (monospace|serif|sans-serif)$/.test(f));
      expect(probes.length).toBeGreaterThan(0);
      for (const font of probes) expect(fontFamilies(font.replace(/^\d+px /, ''))[0]).toBe(family);
    }
  });

  it('enrolls a family that measures like one generic, by its difference from another', () => {
    // Helvetica is macOS's default sans-serif, so it differs only from serif and monospace.
    withInstalled(['Helvetica'], () => GENERIC_WIDTH['sans-serif']!);
    expect(registerAvailableFonts().families).toEqual(['Helvetica']);
  });

  it('leaves out a family the browser draws as another candidate, keeping the one it is drawn as', () => {
    withInstalled(['Helvetica', 'Arial', 'Georgia'], undefined, (family) => family === 'Helvetica' ? 'Arial' : family);
    expect(registerAvailableFonts().families).toEqual(['Arial', 'Georgia']);
  });

  it('looks for the candidates it is given instead of the default list', () => {
    withInstalled(['Georgia', 'Fira Code']);
    expect(registerAvailableFonts([{ family: 'Fira Code' }, { family: 'Inconsolata' }]).families).toEqual(['Fira Code']);
  });

  it('enrolls nothing when there is no canvas to measure with', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(registerAvailableFonts().families).toEqual([]);
  });

  it('treats a throwing probe as "not available" rather than failing', () => {
    withInstalled(new Error('nope'));
    expect(() => registerAvailableFonts().families).not.toThrow();
    expect(registerCanvasFont).not.toHaveBeenCalled();
  });

  it('offers breadth: several genres survive a machine with a typical set', () => {
    withInstalled(['Georgia', 'Courier New', 'Impact', 'Comic Sans MS', 'Arial']);
    const genres = new Set(registerAvailableFonts().families.map((f) => genreOf(f)));
    expect(genres).toEqual(new Set(['serif', 'mono', 'display', 'script', 'sans']));
  });
});

describe('installedFamiliesIn', () => {
  it('ignores generic keywords in discovery but measures a quoted name', () => {
    withInstalled(['monospace']);
    expect(installedFamiliesIn(['monospace', 'Missing, monospace', '"monospace"'])).toEqual(['"monospace"']);
  });

  it('finds a Han-only font with the same advances as every fallback', () => {
    withInstalled(['Han'], (_family, _sample, fallback) => fallback,
      (family, sample, generic) => /\p{Script=Han}/u.test(sample) ? family : generic);
    expect(installedFamiliesIn(['Missing', 'Han'])).toEqual(['Han']);
  });

  it('keeps two installed fonts that share Latin glyphs but differ in Han', () => {
    withInstalled(['Japanese', 'Chinese'], undefined,
      (family, sample) => /\p{Script=Han}/u.test(sample) ? family : 'shared');
    expect(installedFamiliesIn(['Japanese', 'Chinese'])).toEqual(['Japanese', 'Chinese']);
  });

  it('uses an offscreen context in a worker', () => {
    withInstalled(['Arial']);
    const ctx = document.createElement('canvas').getContext('2d');
    vi.stubGlobal('OffscreenCanvas', class { getContext() { return ctx; } });
    vi.stubGlobal('document', undefined);
    try {
      expect(installedFamiliesIn(['Arial'])).toEqual(['Arial']);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('answers the installed families in the order given, enrolling none', () => {
    withInstalled(['Impact', 'Georgia']);
    expect(installedFamiliesIn(['Impact', 'Papyrus', 'Georgia'])).toEqual(['Impact', 'Georgia']);
    expect(registerCanvasFont).not.toHaveBeenCalled();
  });

  it('leaves out a family the document loaded a web font for, which the probe would measure', () => {
    // The web font measures as a face of its own, as an installed family would.
    withInstalled(['Georgia', 'Impact']);
    const faces = [{ family: '"georgia"' }];
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { check: () => true, forEach: (fn: (face: { family: string }) => void) => faces.forEach((f) => fn(f)) },
    });
    expect(installedFamiliesIn(['Georgia', 'Impact'])).toEqual(['Impact']);
  });
});

describe('machine-font outlines', () => {
  it('asks only for the families already in the menu', async () => {
    listCanvasFonts.mockReturnValue([
      { family: 'Georgia', enrollment: 'explicit' },
      { family: 'Impact', enrollment: 'explicit' },
    ]);
    enableLocalFontOutlines.mockResolvedValue({ families: ['Georgia'], faces: 3 });

    await expect(enableMachineFontOutlines()).resolves.toEqual(['Georgia']);
    // A machine can carry hundreds of faces; registering all of them to serve
    // a list of eighteen would hold hundreds of inert entries.
    expect(enableLocalFontOutlines).toHaveBeenCalledWith({ families: ['Georgia', 'Impact'] });
  });

  it('leaves out a family the canvas fallback policy enrolled on a miss', async () => {
    listCanvasFonts.mockReturnValue([
      { family: 'Georgia', enrollment: 'explicit' },
      { family: 'Avenir Next', enrollment: 'auto' },
    ]);
    await enableMachineFontOutlines();
    expect(enableLocalFontOutlines).toHaveBeenCalledWith({ families: ['Georgia'] });
  });

  it('propagates a refusal rather than swallowing it', async () => {
    enableLocalFontOutlines.mockRejectedValue(
      new DOMException('denied', 'NotAllowedError'));
    await expect(enableMachineFontOutlines()).rejects.toThrow('denied');
  });

  it('drops the faces it registered when switched off, once', async () => {
    listCanvasFonts.mockReturnValue([{ family: 'Impact', enrollment: 'explicit' }]);
    await enableMachineFontOutlines();
    disableMachineFontOutlines();
    disableMachineFontOutlines();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('keeps nothing from an enable still pending when switched off', async () => {
    listCanvasFonts.mockReturnValue([{ family: 'Impact', enrollment: 'explicit' }]);
    let grant!: (v: { families: string[]; faces: number }) => void;
    enableLocalFontOutlines.mockReturnValue(new Promise((resolve) => { grant = resolve; }));
    const pending = enableMachineFontOutlines();
    disableMachineFontOutlines();
    grant({ families: ['Impact'], faces: 1 });
    await expect(pending).resolves.toEqual([]);
    expect(release).toHaveBeenCalledTimes(1);
    disableMachineFontOutlines();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('keeps an enable that starts after a switch-off', async () => {
    listCanvasFonts.mockReturnValue([{ family: 'Impact', enrollment: 'explicit' }]);
    disableMachineFontOutlines();
    await enableMachineFontOutlines();
    expect(release).not.toHaveBeenCalled();
    disableMachineFontOutlines();
    expect(release).toHaveBeenCalledTimes(1);
  });
});
