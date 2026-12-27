import { mat3, PATH_L, PATH_M, PATH_Z, type Path, type Rect } from '@weasel-js/geom';
import { blur, dropShadowCommand, type DrawCommand, registerProgram } from '@weasel-js/renderer';
import { _resetProgramRegistryForTests } from '@weasel-js/renderer/test-seams';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { composeMatrix, foldColor, foldPixels } from './color';
import { NESTING_LIMIT } from './drawCommands';
import { latin1 } from './latin1';
import { NO_FONTS } from './testing/noFonts';
import { type RasterPixels, type WritePdfOptions, writePdf } from './writePdf';

const rect: Path = { kind: 'rect', x: 10, y: 20, width: 30, height: 40 };
const red: DrawCommand = { kind: 'path', path: rect, fill: { paint: { color: '#ff0000' } } };
const GRAY = [0.3, 0.3, 0.3, 0, 0, 0.3, 0.3, 0.3, 0, 0, 0.3, 0.3, 0.3, 0, 0, 0, 0, 0, 1, 0];

async function render(commands: DrawCommand[], opts: Partial<WritePdfOptions> = {}) {
  const { bytes, skipped } = await writePdf([{ width: 100, height: 100, commands }], {
    fonts: NO_FONTS,
    compress: false,
    ...opts,
  });
  const s = latin1(bytes);
  const content = s.slice(s.indexOf('stream\n') + 7, s.indexOf('\nendstream'));
  return { s, content, skipped };
}

const FRAG = `#version 300 es
precision highp float;
out vec4 o;
void main() { o = vec4(1.0, 0.0, 0.0, 1.0); }`;
const VERT = `#version 300 es
in vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }`;

/** A shader over `bounds`, its program registered so what it can paint is known: with `vert`, anywhere. */
const shaderOver = (bounds: Rect, vert?: string): DrawCommand => ({
  kind: 'shader', program: registerProgram(vert ? 'pdf-moved' : 'pdf-plain', { glsl: { frag: FRAG, ...(vert ? { vert } : {}) } }), uniforms: {}, bounds,
});

afterEach(() => _resetProgramRegistryForTests());

const pixels = (): RasterPixels => ({ width: 2, height: 2, data: new Uint8ClampedArray(16).fill(255) });

describe('foldColor', () => {
  it('maps straight rgba through a 4x5 matrix and clamps', () => {
    expect(foldColor([1, 0, 0, 1], GRAY)).toEqual([0.3, 0.3, 0.3, 1]);
    expect(foldColor([1, 1, 1, 0.5], [2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0.25])).toEqual([1, 1, 1, 0.75]);
    expect(foldColor([0.2, 0.4, 0.6, 1], null)).toEqual([0.2, 0.4, 0.6, 1]);
  });
});

describe('composeMatrix', () => {
  it('carries an inner bias through the outer matrix', () => {
    const inner = [1, 0, 0, 0, 0.5, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
    const outer = [2, 0, 0, 0, 0.1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
    const out = composeMatrix(outer, inner);
    expect(out?.[0]).toBe(2);
    expect(out?.[4]).toBeCloseTo(1.1);
    expect(composeMatrix(null, undefined)).toBeNull();
    expect(composeMatrix(null, inner)).toEqual(inner);
  });
});

describe('foldPixels', () => {
  it('applies a matrix to straight pixels and leaves identity untouched', () => {
    const data = Uint8ClampedArray.from([255, 0, 0, 255]);
    expect([...foldPixels(data, GRAY)]).toEqual([76, 76, 76, 255]);
    expect(foldPixels(data, null)).toBe(data);
  });
});

describe('writeGroup', () => {
  it('folds an accumulated color matrix into solid colors', async () => {
    const { content } = await render([
      { kind: 'group', colorMatrix: GRAY, children: [red] },
      {
        kind: 'group',
        colorMatrix: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        children: [{ kind: 'group', colorMatrix: GRAY, children: [red] }],
      },
    ]);
    expect(content).toContain('0.3 0.3 0.3 rg\n');
    expect(content).toContain('0 0.3 0.3 rg\n');
  });

  it('sends a paint\'s opacity through the color matrix, as the renderer does', async () => {
    const opaque = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1];
    const stops = [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f' }];
    const gradient = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 10, y: 0 }, units: 'local', stops, opacity: 0.5 } as const;
    for (const paint of [{ color: '#ff0000', opacity: 0.5 }, gradient]) {
      const { s } = await render([{ kind: 'group', colorMatrix: opaque, children: [{ ...red, fill: { paint } }] }]);
      expect(s).not.toContain('/ca 0.5');
    }
    const { s } = await render([{ ...red, fill: { paint: { color: '#ff0000', opacity: 0.5 } } }]);
    expect(s).toContain('/ca 0.5');
  });

  it('drops and reports an isolated group with a NaN alpha, as it does one not isolated', async () => {
    const { content, skipped } = await render([{ kind: 'group', isolate: true, alpha: NaN, children: [red] }]);
    expect(content).not.toContain('Do');
    expect(skipped.map((s) => s.detail)).toEqual(['group has a non-finite coordinate']);
  });

  it('draws an isolated group as a transparency group form', async () => {
    const { s, content } = await render([
      { kind: 'group', isolate: true, alpha: 0.5, children: [red, red] },
    ]);
    expect(s).toContain('/Subtype /Form');
    expect(s).toMatch(/\/Group <<\/Type \/Group \/S \/Transparency \/I true/);
    expect(content).toMatch(/\/GS1 gs\n\/Im1 Do\n/);
    expect(s).toContain('/ca 0.5');
    expect(content).not.toContain('rg');
    expect(s).toContain('1 0 0 rg');
  });

  it('rasterizes a group with effects through the hook and places the image', async () => {
    const rasterize = vi.fn(async () => pixels());
    const children = [red];
    const { s, content, skipped } = await render(
      [{ kind: 'group', effects: [{ kind: 'blur', radius: 2 } as never], transform: Float64Array.from([1, 0, 0, 0, 1, 0, 5, 0, 1]), children }],
      { rasterize },
    );
    expect(skipped).toEqual([]);
    expect(rasterize).toHaveBeenCalledTimes(1);
    const [cmds, box, scale] = rasterize.mock.calls[0] as unknown as [DrawCommand[], { x: number; y: number; width: number; height: number }, number];
    expect(scale).toBe(2);
    expect((rasterize.mock.calls[0] as unknown[])[3]).toBeUndefined();
    expect(box).toEqual({ x: 0, y: 0, width: 100, height: 100 });
    expect(cmds).toHaveLength(1);
    expect(cmds[0]).toMatchObject({ kind: 'group', children: [{ kind: 'group', children }] });
    expect(s).toContain('/Subtype /Image');
    expect(content).toMatch(/100 0 0 -100 0 100 cm\n\/Im1 Do\n/);
  });

  it('rasterizes a blurred group over its bounds grown by the blur, not the whole page', async () => {
    const rasterize = vi.fn(async () => pixels());
    const { content } = await render([{ kind: 'group', effects: blur({ radius: 4 }), children: [red] }], { rasterize });
    const box = (rasterize.mock.calls[0] as unknown[])[1];
    // Two passes of 4 raster pixels each are 4 points at a scale of 2, plus a point of slack.
    expect(box).toEqual({ x: 5, y: 15, width: 40, height: 50 });
    expect(content).toMatch(/40 0 0 -50 5 65 cm\n\/Im1 Do\n/);
  });

  it('hands the hook the page view', async () => {
    const rasterize = vi.fn(async () => pixels());
    const view = Float64Array.from([0.75, 0, 0, 0, 0.75, 0, -3, 0, 1]);
    await writePdf(
      [{ width: 100, height: 100, view, commands: [{ kind: 'group', effects: [{ kind: 'blur', radius: 2 } as never], children: [red] }] }],
      { fonts: NO_FONTS, compress: false, rasterize },
    );
    expect((rasterize.mock.calls[0] as unknown[])[3]).toBe(view);
  });

  it('bakes the group transform into the raster commands and places the image under a transformed ancestor', async () => {
    const rasterize = vi.fn(async () => pixels());
    const fx: DrawCommand = { kind: 'group', effects: [{ kind: 'blur', radius: 2 } as never], transform: Float64Array.from([1, 0, 0, 0, 1, 0, 5, 0, 1]), children: [red] };
    const { content } = await render(
      [{ kind: 'group', transform: Float64Array.from([2, 0, 0, 0, 2, 0, 0, 0, 1]), children: [fx] }],
      { rasterize },
    );
    const [cmds] = rasterize.mock.calls[0] as unknown as [{ transform: Float64Array }[]];
    expect([...cmds[0].transform]).toEqual([2, 0, 0, 0, 2, 0, 0, 0, 1]);
    expect(cmds[0]).toMatchObject({ children: [fx] });
    expect(content).toMatch(/q\n0\.5 0 0 0\.5 0 0 cm\n.*\n?q\n100 0 0 -100 0 100 cm\n\/Im1 Do\nQ\nQ/s);
  });

  it('rasterizes shader commands', async () => {
    const rasterize = vi.fn(async () => pixels());
    const shader = shaderOver({ x: 10, y: 20, width: 30, height: 40 });
    const { skipped } = await render([shader], { rasterize });
    expect(skipped).toEqual([]);
    const [cmds, box] = rasterize.mock.calls[0] as unknown as [DrawCommand[], unknown];
    expect(cmds).toMatchObject([{ kind: 'group', children: [shader] }]);
    // A point of slack around it.
    expect(box).toEqual({ x: 9, y: 19, width: 32, height: 42 });
  });

  it('draws a composite group as vector source-over and says so when there is no hook', async () => {
    const { skipped, content } = await render([
      { kind: 'group', composite: 'destination-out', children: [red] },
      { kind: 'group', composite: { source: 'one', destination: 'zero' }, children: [red] },
      { kind: 'group', composite: 'source-over', children: [red] },
    ]);
    expect(skipped.map((k) => k.detail)).toEqual([
      'composite destination-out drawn as source-over',
      'composite one/zero drawn as source-over',
    ]);
    expect(content.match(/1 0 0 rg/g)).toHaveLength(3);
  });

  it('rasterizes a composite group over everything drawn before it, cropped to the group', async () => {
    const rasterize = vi.fn(async () => pixels());
    const ground: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 100, height: 100 }, fill: { paint: { color: '#0000ff' } } };
    const cut: DrawCommand = { kind: 'group', composite: 'destination-out', children: [red] };
    const after: DrawCommand = { kind: 'path', path: rect, fill: { paint: { color: '#00ff00' } } };
    const outer: DrawCommand = { kind: 'group', alpha: 0.5, transform: Float64Array.from([1, 0, 0, 0, 1, 0, 5, 0, 1]), children: [red, cut, after] };
    const { skipped, content } = await render([ground, outer, after], { rasterize });
    expect(skipped).toEqual([]);
    expect(rasterize).toHaveBeenCalledTimes(1);
    const [cmds, box] = rasterize.mock.calls[0] as unknown as [DrawCommand[], unknown];
    expect(cmds).toEqual([ground, { ...outer, children: [red, cut] }]);
    // The red rect moved 5 right, plus a point of slack.
    expect(box).toEqual({ x: 14, y: 19, width: 32, height: 42 });
    // Paper under the raster, so what the composite cleared does not show the vectors beneath.
    expect(content).toMatch(/1 1 1 rg\n14 19 32 42 re\nf\n.*32 0 0 -42 14 61 cm\n\/Im1 Do\n/s);
    expect(content.match(/0 1 0 rg/g)).toHaveLength(2);
  });

  it('leaves a command the stream dropped out of a composite\'s backdrop', async () => {
    const rasterize = vi.fn(async () => pixels());
    const rejected: DrawCommand = { ...red, stroke: { paint: { color: '#000' }, width: 1, miterLimit: Infinity } };
    const under: DrawCommand = { kind: 'group', composite: 'destination-over', children: [red] };
    const { skipped } = await render([rejected, { kind: 'group', children: [rejected, under] }], { rasterize });
    expect(skipped.map((s) => s.detail)).toEqual(['path has a non-finite coordinate', 'path has a non-finite coordinate']);
    const [cmds] = rasterize.mock.calls[0] as unknown as [DrawCommand[]];
    expect(cmds).toEqual([{ kind: 'group', children: [under] }]);
  });

  it('rasterizes a composite that clears what its group leaves empty over the whole page', async () => {
    const rasterize = vi.fn(async () => pixels());
    await render([red, { kind: 'group', composite: 'source-in', children: [red] }], { rasterize });
    expect((rasterize.mock.calls[0] as unknown[])[1]).toEqual({ x: 0, y: 0, width: 100, height: 100 });
  });

  it('rasterizes an isolated group holding a composite whole, with no backdrop', async () => {
    const rasterize = vi.fn(async () => pixels());
    const iso: DrawCommand = { kind: 'group', isolate: true, alpha: 0.5, children: [red, { kind: 'group', composite: 'xor', children: [red] }] };
    const { skipped, s } = await render([red, iso], { rasterize });
    expect(skipped).toEqual([]);
    expect(rasterize).toHaveBeenCalledTimes(1);
    const [cmds] = rasterize.mock.calls[0] as unknown as [DrawCommand[]];
    expect(cmds).toHaveLength(1);
    expect(cmds[0]).toMatchObject({ kind: 'group', alpha: 1, children: [iso] });
    expect(s).not.toContain('/S /Transparency');
    expect(s).not.toContain('/ca 0.5');
  });

  it('rasterizes a composite group with effects against its backdrop', async () => {
    const rasterize = vi.fn(async () => pixels());
    const fx: DrawCommand = { kind: 'group', composite: 'xor', effects: [{ kind: 'blur', radius: 2 } as never], children: [red] };
    const { skipped } = await render([red, fx], { rasterize });
    expect(rasterize).toHaveBeenCalledTimes(1);
    expect((rasterize.mock.calls[0] as unknown[])[0]).toEqual([red, fx]);
    expect(skipped).toEqual([]);
  });

  it('skips a failed or malformed raster instead of failing the document', async () => {
    const fx: DrawCommand = { kind: 'group', effects: [{ kind: 'blur', radius: 2 } as never], children: [red] };
    const failed = await render([fx], { rasterize: async () => Promise.reject(new Error('no gl')) });
    expect(failed.skipped.map((k) => k.detail)).toEqual(['effects raster failed: no gl']);
    const short = await render([fx], {
      rasterize: async () => ({ width: 2, height: 2, data: new Uint8ClampedArray(4) }),
    });
    expect(short.skipped.map((k) => k.detail)).toEqual(['effects raster has the wrong number of pixels']);
    expect(short.s).not.toContain('/Subtype /Image');
  });

  describe('an isolated group under a color matrix', () => {
    const identity = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
    /** The identity but for one entry. */
    const but = (at: number, v: number) => identity.map((x, i) => (i === at ? v : x));
    const iso = (colorMatrix: number[]): DrawCommand => ({ kind: 'group', isolate: true, colorMatrix, children: [red, red] });

    it('stays a form where the matrix gives the same surface through its children, a fade on the form', async () => {
      const rasterize = vi.fn(async () => pixels());
      for (const matrix of [GRAY, but(18, 0.5)]) {
        const { s, skipped } = await render([iso(matrix)], { rasterize });
        expect(skipped).toEqual([]);
        expect(s).toContain('/S /Transparency');
        if (matrix !== GRAY) expect(s.match(/\/ca 0\.5/g)).toHaveLength(1);
      }
      expect(rasterize).not.toHaveBeenCalled();
    });

    it('keeps a blurred drop shadow a form, in the shadow\'s color and faded once', async () => {
      const rasterize = vi.fn(async () => pixels());
      const shadow = dropShadowCommand({ x: 10, y: 10, width: 60, height: 40 }, 4, { x: 0, y: 2, blur: 8 }, 'rgb(51 102 204 / 0.4)');
      const { s, skipped } = await render([shadow], { rasterize });
      expect(skipped).toEqual([]);
      expect(rasterize).not.toHaveBeenCalled();
      expect(s).toContain('/S /Transparency');
      expect(s).toContain('0.2 0.4 0.8 rg');
      expect(s.match(/\/ca 0\.4\b/g)).toHaveLength(1);
    });

    it('is rasterized whole where it would not, and approximated and reported with no hook', async () => {
      for (const matrix of [but(19, 0.2), but(0, 2), but(3, 0.5), but(18, 2)]) {
        const rasterize = vi.fn(async () => pixels());
        const cmd = iso(matrix);
        expect((await render([cmd], { rasterize })).skipped).toEqual([]);
        expect((rasterize.mock.calls[0] as unknown[])[0]).toMatchObject([{ kind: 'group', children: [cmd] }]);
        const { s, skipped } = await render([cmd]);
        expect(s).toContain('/S /Transparency');
        expect(skipped.map((k) => k.detail)).toEqual(['isolated group color matrix applied to its children, not to what they draw together']);
      }
    });
  });

  it('skips and reports what needs a raster when no hook is given', async () => {
    const { skipped, content } = await render([
      { kind: 'group', effects: [{ kind: 'blur', radius: 2 } as never], children: [red] },
      { kind: 'shader', program: {}, uniforms: {}, bounds: { x: 0, y: 0, width: 5, height: 5 } } as never,
    ]);
    expect(skipped.map((k) => k.kind)).toEqual(['command', 'command']);
    expect(skipped[0].detail).toMatch(/effects/);
    expect(skipped[1].detail).toMatch(/shader/);
    expect(content).not.toContain('rg');
  });

  it('clips through the fill, leaving out open contours under openFill none', async () => {
    const mixed: Path = {
      kind: 'polygon',
      commands: Uint8Array.from([PATH_M, PATH_L, PATH_L, PATH_Z, PATH_M, PATH_L, PATH_L]),
      coords: Float32Array.from([0, 0, 10, 0, 10, 10, 20, 20, 30, 20, 30, 30]),
      fillRule: 'nonzero',
      openFill: 'none',
    };
    const { content } = await render([{ kind: 'group', clip: mixed, children: [red] }]);
    const clip = content.slice(0, content.indexOf('W\nn\n'));
    expect(clip).toContain('0 0 m');
    expect(clip).not.toContain('20 20 m');
  });

  describe('hands the renderer the command as it stands under its groups', () => {
    const BIAS = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0.5];
    const clear = async (): Promise<RasterPixels> => ({ width: 2, height: 2, data: new Uint8ClampedArray(16) });
    const moved = mat3.fromAffine([2, 0, 0, 2, 5, 0]);

    /** What the hook was handed for `cmd` under a moved, faded, tinted group, and the file. */
    async function under(cmd: DrawCommand) {
      const rasterize = vi.fn(clear);
      const { s, skipped } = await render([{ kind: 'group', transform: moved, alpha: 0.5, colorMatrix: BIAS, children: [cmd] }], { rasterize });
      expect(skipped).toEqual([]);
      const [cmds, box] = rasterize.mock.calls[0] as unknown as [DrawCommand[], Rect];
      return { cmds, box, s };
    }

    it('gives a shader the transform, alpha, and matrix it reads for itself', async () => {
      const shader = shaderOver({ x: 10, y: 20, width: 30, height: 40 });
      const { cmds, s } = await under(shader);
      expect(cmds).toEqual([{ kind: 'group', transform: moved, alpha: 0.5, colorMatrix: BIAS, children: [shader] }]);
      expect(s).not.toContain('/ca');
    });

    it('takes the whole page for a shader whose vertex program can draw anywhere', async () => {
      expect((await under(shaderOver({ x: 10, y: 20, width: 3, height: 4 }, VERT))).box).toEqual({ x: 0, y: 0, width: 100, height: 100 });
    });

    it('leaves the clear pixels around a fill or an effects group clear under an alpha offset', async () => {
      const fill = { kind: 'path', path: rect, fill: { paint: { kind: 'pdf-test-kind' } } } as unknown as DrawCommand;
      for (const cmd of [fill, { kind: 'group', effects: blur({ radius: 1 }), children: [red] } as DrawCommand]) {
        const { cmds, s } = await under(cmd);
        expect(cmds).toMatchObject([{ alpha: 0.5, colorMatrix: BIAS }]);
        // The image's own alpha, as the hook drew it: 0.
        const mask = /\/Width 2 \/Height 2 \/ColorSpace \/DeviceGray [^\n]*\nstream\n([\s\S]{4})\nendstream/.exec(s);
        expect(mask?.[1]).toBe('\0\0\0\0');
      }
    });

    it('keeps an isolated group isolated, its clip on it', async () => {
      const iso: DrawCommand = { kind: 'group', isolate: true, clip: rect, children: [{ kind: 'group', composite: 'destination-out', children: [red] }] };
      expect((await under(iso)).cmds).toMatchObject([{ children: [iso] }]);
    });

    it('drops and reports an effects group with a number that is not finite', async () => {
      const { skipped } = await render([{ kind: 'group', alpha: NaN, effects: blur({ radius: 1 }), children: [red] }], { rasterize: clear });
      expect(skipped.map((k) => k.detail)).toEqual(['group has a non-finite coordinate']);
    });
  });

  describe('under a group scaled to nothing', () => {
    const flat = mat3.fromAffine([0, 0, 0, 0, 50, 50]);
    const half = mat3.fromAffine([0.5, 0, 0, 0.5, 0, 0]);
    const shader = () => shaderOver({ x: 10, y: 20, width: 30, height: 40 });

    it('places a shader, which covers its own screen bounds whatever the transform', async () => {
      for (const isolate of [false, true]) {
        const rasterize = vi.fn(async () => pixels());
        const inside: DrawCommand = { kind: 'group', isolate, transform: flat, children: [shader(), red] };
        const { s, skipped } = await render([{ kind: 'group', transform: half, children: [inside] }], { rasterize });
        expect(skipped).toEqual([]);
        expect((rasterize.mock.calls[0] as unknown[])[1]).toEqual({ x: 9, y: 19, width: 32, height: 42 });
        // From the last frame with an inverse: the half-size one, or a form's own copy of it.
        expect(s).toMatch(/2 0 0 2 0 0 cm\nq\n32 0 0 -42 9 61 cm\n\/Im1 Do\nQ\nQ\n/);
        // The path enters the flat frame alone.
        expect(s).toMatch(/q\n0 0 0 0 50 50 cm\nq\n\/GS\d+ gs\n1 0 0 rg\n10 20 30 40 re\nf\nQ\nQ\n/);
      }
    });

    it('draws a composite that clears the page around it', async () => {
      const rasterize = vi.fn(async () => pixels());
      const { content } = await render([red, { kind: 'group', transform: flat, children: [{ kind: 'group', composite: 'source-in', children: [red] }] }], { rasterize });
      expect((rasterize.mock.calls[0] as unknown[])[1]).toEqual({ x: 0, y: 0, width: 100, height: 100 });
      expect(content).toContain('/Im1 Do');
    });

    it('draws nothing inside its clip, which covers no area', async () => {
      const rasterize = vi.fn(async () => pixels());
      await render([{ kind: 'group', transform: flat, clip: rect, children: [shader()] }], { rasterize });
      expect(rasterize).not.toHaveBeenCalled();
    });
  });

  describe('leaves what a failed raster left out of the page out of a later composite\'s backdrop', () => {
    const under: DrawCommand = { kind: 'group', composite: 'destination-over', children: [red] };
    const kindFill = { kind: 'path', path: rect, fill: { paint: { kind: 'pdf-test-kind' } } } as unknown as DrawCommand;

    /** The backdrop `under` is handed, less itself, after `cmds` with the hook failing on its first call. */
    async function backdrop(cmds: DrawCommand[], opts: Partial<WritePdfOptions> = {}) {
      const rasterize = vi.fn(async () => pixels());
      rasterize.mockRejectedValueOnce(new Error('no gl'));
      await render([...cmds, under], { rasterize, ...opts });
      const [last] = rasterize.mock.calls.at(-1) as unknown as [DrawCommand[]];
      expect(last.at(-1)).toBe(under);
      return last.slice(0, -1);
    }

    it('for a shader, a group, and the first of one command drawn twice', async () => {
      const shader = shaderOver({ x: 10, y: 20, width: 30, height: 40 });
      expect(await backdrop([red, shader])).toEqual([red]);
      expect(await backdrop([shader, red, shader])).toEqual([red, shader]);
      expect(await backdrop([{ kind: 'group', effects: blur({ radius: 1 }), children: [red] }])).toEqual([]);
      expect(await backdrop([red, { kind: 'group', alpha: 0.5, children: [{ kind: 'group', composite: 'xor', children: [red] }] }]))
        .toEqual([red, { kind: 'group', alpha: 0.5, children: [] }]);
    });

    it('for a fill, keeping its stroke, and for a stroke, keeping its fill', async () => {
      const stroke = { paint: { color: '#0000ff' }, width: 2 };
      expect(await backdrop([{ ...kindFill, stroke } as DrawCommand])).toEqual([{ kind: 'path', path: rect, stroke }]);
      const odd = { ...red, stroke: { paint: { kind: 'pdf-test-kind' }, width: 2 } } as unknown as DrawCommand;
      expect(await backdrop([odd])).toEqual([red]);
      const unregistered = { kind: 'path', path: rect, stroke, fill: { paint: { kind: 'texture', texture: { id: 'pdf-no-such-texture' }, units: 'local' } } };
      expect(await backdrop([unregistered as unknown as DrawCommand])).toEqual([{ kind: 'path', path: rect, stroke }]);
    });

    it('for one group object, only where it was left out: past the nesting limit, and not where it was drawn', async () => {
      const stamp: DrawCommand = { kind: 'group', children: [red] };
      let deep = stamp;
      for (let i = 0; i < NESTING_LIMIT + 8; i++) deep = { kind: 'group', children: [deep] };
      const rasterize = vi.fn(async () => pixels());
      const { skipped } = await render([deep, stamp, under], { rasterize });
      expect(skipped.map((k) => k.detail)).toEqual([`groups nest more than ${NESTING_LIMIT} deep; what is deeper is not drawn`]);
      const [cmds] = rasterize.mock.calls[0] as unknown as [DrawCommand[]];
      expect(cmds.slice(1)).toEqual([stamp, under]);
      // The deep occurrence is gone from the backdrop, and only the drawn stamp's red is left.
      expect(JSON.stringify(cmds).match(/#ff0000/g)).toHaveLength(2);
    });

    it('for an image that could not be read', async () => {
      const rasterize = vi.fn(async () => pixels());
      const image = { kind: 'image', image: { width: 2, height: 2 }, x: 0, y: 0, width: 9, height: 9 } as unknown as DrawCommand;
      const readPixels = () => { throw new Error('closed'); };
      await render([image, under], { rasterize, readPixels });
      expect((rasterize.mock.calls[0] as unknown[])[0]).toEqual([under]);
    });
  });
});
