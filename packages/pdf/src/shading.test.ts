import { type GlMat3, PATH_L, PATH_M, PATH_Z, type Path } from '@weasel-js/geom';
import { colorSampler, type CommandPaint, type GradStop } from '@weasel-js/paint';
import type { DrawCommand } from '@weasel-js/renderer';
import { describe, expect, it } from 'vitest';
import { latin1 } from './latin1';
import { NO_FONTS } from './testing/noFonts';
import { writePdf } from './writePdf';

const rect: Path = { kind: 'rect', x: 0, y: 0, width: 10, height: 20 };
const redBlue: GradStop[] = [
  { offset: 0, color: '#ff0000' },
  { offset: 1, color: '#0000ff' },
];

async function render(commands: DrawCommand[], view?: GlMat3) {
  const { bytes, skipped } = await writePdf([{ width: 100, height: 100, commands, view }], {
    fonts: NO_FONTS,
    compress: false,
  });
  const s = latin1(bytes);
  // The page's content stream is allocated before any shading, so it is the first stream.
  const content = s.slice(s.indexOf('stream\n') + 7, s.indexOf('\nendstream'));
  return { s, content, skipped };
}

const filled = (paint: CommandPaint, path: Path = rect): DrawCommand => ({ kind: 'path', path, fill: { paint } });

/** The bytes of the first type 4 shading stream in `s`. */
function meshData(s: string): Uint8Array {
  const at = s.indexOf('/ShadingType 4');
  const start = s.indexOf('stream\n', at) + 7;
  const end = s.indexOf('\nendstream', start);
  const out = new Uint8Array(new ArrayBuffer(end - start));
  for (let i = 0; i < out.length; i++) out[i] = s.charCodeAt(start + i);
  return out;
}

function meshVertex(s: string, data: Uint8Array, i: number): { x: number; y: number; t: number } {
  const decode = /\/ShadingType 4[\s\S]*?\/Decode \[([^\]]*)\]/.exec(s)?.[1].split(' ').map(Number) ?? [];
  const [x0, x1, y0, y1] = decode as [number, number, number, number];
  const v = new DataView(data.buffer, data.byteOffset + i * 11, 11);
  const max = 2 ** 32 - 1;
  return {
    x: x0 + (v.getUint32(1) / max) * (x1 - x0),
    y: y0 + (v.getUint32(5) / max) * (y1 - y0),
    t: v.getUint16(9) / 65535,
  };
}

describe('paintShading', () => {
  it('drops and reports a gradient fill with a NaN opacity', async () => {
    const { content, skipped } = await render([
      filled({ kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 10, y: 0 }, stops: redBlue, units: 'local', opacity: NaN }),
    ]);
    expect(content).not.toContain(' sh');
    expect(skipped.map((s) => s.detail)).toEqual(['path has a non-finite coordinate']);
  });

  it('writes a linear gradient as an axial shading over its from/to', async () => {
    const { s, content, skipped } = await render([
      filled({ kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 10, y: 0 }, stops: redBlue, units: 'local' }),
    ]);
    expect(skipped).toEqual([]);
    expect(s).toContain('/ShadingType 2');
    expect(s).toContain('/ColorSpace /DeviceRGB');
    expect(s).toContain('/Coords [0 0 10 0]');
    expect(s).toContain('/Extend [true true]');
    expect(s).toContain('/FunctionType 2 /Domain [0 1] /C0 [1 0 0] /C1 [0 0 1] /N 1');
    expect(s).toMatch(/\/Shading <<\/Sh1 \d+ 0 R>>/);
    expect(content).toContain('q\n0 0 10 20 re\nW\nn\n/Sh1 sh\nQ\n');
    expect(s).not.toContain('/SMask');
  });

  it('clips an even-odd path with W*', async () => {
    const { content } = await render([
      filled(
        { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 10, y: 0 }, stops: redBlue, units: 'local' },
        {
          kind: 'polygon',
          commands: Uint8Array.from([PATH_M, PATH_L, PATH_L, PATH_Z]),
          coords: Float32Array.from([0, 0, 10, 0, 10, 10]),
          fillRule: 'evenodd',
        },
      ),
    ]);
    expect(content).toContain('W*\nn\n/Sh1 sh\n');
  });

  it('writes a radial gradient as a type 3 shading from the center', async () => {
    const { s } = await render([
      filled({ kind: 'radial-gradient', center: { x: 5, y: 5 }, radius: 4, stops: redBlue, units: 'local' }),
    ]);
    expect(s).toContain('/ShadingType 3');
    expect(s).toContain('/Coords [5 5 0 5 5 4]');
    expect(s).toContain('/Extend [true true]');
  });

  it('writes a conic gradient as a free-form triangle mesh', async () => {
    const { s } = await render([
      filled({ kind: 'conic-gradient', center: { x: 5, y: 10 }, angle: Math.PI / 2, stops: redBlue, units: 'local' }),
    ]);
    expect(s).toContain('/ShadingType 4');
    expect(s).toContain('/BitsPerCoordinate 32 /BitsPerComponent 16 /BitsPerFlag 8');
    const data = meshData(s);
    expect(data.length).toBe(360 * 3 * 11);
    const center = meshVertex(s, data, 0);
    const first = meshVertex(s, data, 1);
    const last = meshVertex(s, data, 360 * 3 - 1);
    expect(center.x).toBeCloseTo(5, 3);
    expect(center.y).toBeCloseTo(10, 3);
    expect(center.t).toBeCloseTo(0.5 / 360, 4);
    // The wedges start at `angle`: straight down in a y-down frame.
    expect(first.x).toBeCloseTo(5, 3);
    expect(first.y).toBeGreaterThan(10 + Math.hypot(5, 10));
    expect(first.t).toBe(0);
    expect(last.x).toBeCloseTo(first.x, 3);
    expect(last.y).toBeCloseTo(first.y, 3);
    expect(last.t).toBe(1);
  });

  it('stitches multi-stop gradients from type 2 functions', async () => {
    const { s } = await render([
      filled({
        kind: 'linear-gradient',
        from: { x: 0, y: 0 },
        to: { x: 10, y: 0 },
        units: 'local',
        stops: [
          { offset: 0.2, color: '#ff0000' },
          { offset: 0.5, color: '#00ff00' },
          { offset: 0.8, color: '#0000ff' },
        ],
      }),
    ]);
    expect(s).toContain('/FunctionType 3');
    expect(s).toContain('/Bounds [0.2 0.5 0.8]');
    expect(s).toContain('/Encode [0 1 0 1 0 1 0 1]');
    // Flat extension before the first stop and after the last.
    expect(s).toContain('/C0 [1 0 0] /C1 [1 0 0]');
    expect(s).toContain('/C0 [0 0 1] /C1 [0 0 1]');
  });

  it('samples a non-rgb interpolation into enough stops to follow it', async () => {
    const { s } = await render([
      filled({
        kind: 'linear-gradient',
        from: { x: 0, y: 0 },
        to: { x: 10, y: 0 },
        units: 'local',
        interpolate: 'oklch',
        stops: redBlue,
      }),
    ]);
    const bounds = /\/Bounds \[([^\]]*)\]/.exec(s)?.[1].split(' ') ?? [];
    // As many as it takes, which `gradientRamp.test.ts` holds to the ramp.
    expect(bounds.length).toBeGreaterThan(20);
    expect(s.match(/\/FunctionType 2/g)).toHaveLength(bounds.length + 1);
  });

  it('paints nothing for a radial gradient its transform flattens', async () => {
    const { s } = await render([filled({ kind: 'radial-gradient', center: { x: 5, y: 5 }, radius: 5, transform: [1, 0, 1, 0], units: 'local', stops: redBlue })]);
    expect(s).not.toContain('/ShadingType');
  });

  it('masks a gradient whose stops are not all opaque', async () => {
    const { s, content } = await render([
      filled({
        kind: 'linear-gradient',
        from: { x: 0, y: 0 },
        to: { x: 10, y: 0 },
        units: 'local',
        stops: [
          { offset: 0, color: 'rgba(255, 0, 0, 0)' },
          { offset: 1, color: '#0000ff' },
        ],
      }),
    ]);
    expect(s).toMatch(/\/SMask <<\/Type \/Mask \/S \/Luminosity \/G \d+ 0 R>>/);
    expect(s).toContain('/Group <</Type /Group /S /Transparency /CS /DeviceGray /I true>>');
    expect(s).toContain('/ColorSpace /DeviceGray');
    expect(s).toContain('/C0 [0] /C1 [1]');
    expect(content).toMatch(/W\nn\n\/GS\d+ gs\n\/Sh1 sh\n/);
  });

  it('keeps a fade to transparent its neighbor color, so the midpoint is half-transparent red', async () => {
    const { s } = await render([
      filled({
        kind: 'linear-gradient',
        from: { x: 0, y: 0 },
        to: { x: 10, y: 0 },
        units: 'local',
        stops: [
          { offset: 0, color: '#ff0000' },
          { offset: 1, color: 'transparent' },
        ],
      }),
    ]);
    expect(s).toContain('/C0 [1 0 0] /C1 [1 0 0]');
    expect(s).toContain('/C0 [1] /C1 [0]');
    expect(s).not.toContain('/C1 [0 0 0]');
  });

  it('splits a transparent stop between two colors into each neighbor color', async () => {
    const { s } = await render([
      filled({
        kind: 'linear-gradient',
        from: { x: 0, y: 0 },
        to: { x: 10, y: 0 },
        units: 'local',
        stops: [
          { offset: 0, color: '#ff0000' },
          { offset: 0.5, color: 'transparent' },
          { offset: 1, color: '#0000ff' },
        ],
      }),
    ]);
    expect(s).toContain('/C0 [1 0 0] /C1 [1 0 0]');
    expect(s).toContain('/C0 [0 0 1] /C1 [0 0 1]');
    expect(s).toContain('/Bounds [0.5]');
  });

  it('samples a span between two partial alphas along the premultiplied blend', async () => {
    const stops: GradStop[] = [
      { offset: 0, color: 'rgba(255, 0, 0, 1)' },
      { offset: 1, color: 'rgba(0, 0, 255, 0.25)' },
    ];
    const { s } = await render([
      filled({ kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 10, y: 0 }, units: 'local', stops }),
    ]);
    const colors = [...s.matchAll(/\/C0 \[([\d.]+) ([\d.]+) ([\d.]+)\]/g)].map((m) => m.slice(1).map(Number));
    expect(colors).toHaveLength(16);
    const mid = colorSampler({ stops })(0.5);
    for (const [i, c] of colors[8].entries()) expect(c).toBeCloseTo(mid[i], 2);
  });

  it('folds a uniform stop alpha into ca instead of a mask', async () => {
    const { s } = await render([
      filled({
        kind: 'linear-gradient',
        from: { x: 0, y: 0 },
        to: { x: 10, y: 0 },
        units: 'local',
        opacity: 0.5,
        stops: [
          { offset: 0, color: 'rgba(255, 0, 0, 0.5)' },
          { offset: 1, color: 'rgba(0, 0, 255, 0.5)' },
        ],
      }),
    ]);
    expect(s).not.toContain('/SMask');
    expect(s).toContain('/ca 0.25');
  });

  it('places screen-unit paint in page space and world-unit paint through the view', async () => {
    const t = Float64Array.from([2, 0, 0, 0, 2, 0, 10, 20, 1]);
    const grad = (units: 'screen' | 'world' | 'local'): CommandPaint => ({
      kind: 'linear-gradient',
      from: { x: 0, y: 0 },
      to: { x: 10, y: 0 },
      stops: redBlue,
      units,
    });
    const group = (units: 'screen' | 'world' | 'local'): DrawCommand[] => [
      { kind: 'group', transform: t, children: [filled(grad(units))] },
    ];
    const inverse = '0.5 0 0 0.5 -5 -10 cm\n/Sh1 sh';

    expect((await render(group('screen'))).content).toContain(`W\nn\n${inverse}`);
    expect((await render(group('local'))).content).toContain('W\nn\n/Sh1 sh');
    // No view: world falls back to screen.
    expect((await render(group('world'))).content).toContain(`W\nn\n${inverse}`);
    // The view is the group's own transform, so world space is the group's frame.
    expect((await render(group('world'), t)).content).toContain('W\nn\n/Sh1 sh');
    const view = Float64Array.from([3, 0, 0, 0, 3, 0, 0, 0, 1]);
    expect((await render(group('world'), view)).content).toContain('W\nn\n1.5 0 0 1.5 -5 -10 cm\n/Sh1 sh');
  });

  it.each([
    { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 10, y: 0 } },
    { kind: 'radial-gradient', center: { x: 5, y: 5 }, radius: 8 },
  ] as const)('keeps a local $kind in the enclosing frame', async (paint) => {
    const parent = Float64Array.from([2, 0, 0, 0, 2, 0, 15, 20, 1]);
    const placement = Float64Array.from([2, 0, 0, 0, 4, 0, 10, 20, 1]);
    const { content, skipped } = await render([{
      kind: 'group',
      transform: parent,
      children: [{
        kind: 'group',
        transform: placement,
        keepPaintFrame: true,
        children: [filled({ ...paint, units: 'local' as const, stops: redBlue })],
      }],
    }]);
    expect(skipped).toEqual([]);
    expect(content).toContain('2 0 0 4 10 20 cm');
    expect(content).toContain('W\nn\n0.5 0 0 0.25 -5 -5 cm\n/Sh1 sh');
  });

  /** The type 2 functions of an RGB shading in order, with the bounds between them. */
  const ramp = (s: string) => {
    const color = /<<\/ShadingType[^\n]*\/DeviceRGB[^\n]*/.exec(s)![0];
    const three = (v: string) => v.split(' ').map(Number);
    return {
      bounds: (/\/Bounds \[([^\]]*)\]/.exec(color)?.[1] ?? '').split(' ').filter(Boolean).map(Number),
      pieces: [...color.matchAll(/\/C0 \[([^\]]*)\] \/C1 \[([^\]]*)\]/g)].map((m) => ({ c0: three(m[1]), c1: three(m[2]) })),
    };
  };
  const linear = (stops: GradStop[], over: object = {}): CommandPaint =>
    ({ kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 10, y: 0 }, units: 'local', stops, ...over });

  it.each(['oklab', 'oklch'] as const)('keeps a hard stop hard in %s, at its own offset', async (interpolate) => {
    const { s } = await render([filled(linear([
      { offset: 0, color: '#ff0000' }, { offset: 0.337, color: '#00ff00' }, { offset: 0.337, color: '#0000ff' }, { offset: 1, color: '#ffffff' },
    ], { interpolate }))]);
    const { bounds, pieces } = ramp(s);
    const at = bounds.indexOf(0.337);
    expect(at).toBeGreaterThan(0);
    expect(pieces[at].c1).toEqual([0, 1, 0]);
    expect(pieces[at + 1].c0).toEqual([0, 0, 1]);
  });

  it('blends in rgb throughout where untyped data left the space null', async () => {
    const stops = [{ offset: -1, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];
    const [given, left] = await Promise.all([{ interpolate: null }, {}].map((over) => render([filled(linear(stops, over))])));
    expect(ramp(given.s)).toEqual(ramp(left.s));
  });

  it('clamps a color matrix after blending the stops, as the renderer does', async () => {
    const doubleRed = [2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
    const fill = filled(linear([{ offset: 0, color: '#000000' }, { offset: 1, color: '#ff0000' }]));
    const { s } = await render([{ kind: 'group', colorMatrix: doubleRed, children: [fill] }]);
    expect(ramp(s)).toEqual({
      bounds: [0.5],
      pieces: [{ c0: [0, 0, 0], c1: [1, 0, 0] }, { c0: [1, 0, 0], c1: [1, 0, 0] }],
    });
  });

  it('lends a transparent stop its neighbor color before a matrix that biases alpha', async () => {
    const bias = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0.5, 0.5];
    const fill = filled(linear([{ offset: 0, color: '#ff0000' }, { offset: 1, color: 'transparent' }]));
    const { s } = await render([{ kind: 'group', colorMatrix: bias, children: [fill] }]);
    expect(ramp(s).pieces[0]).toEqual({ c0: [1, 0, 0], c1: [1, 0, 0] });
    expect(s).toContain('/C0 [1] /C1 [0.5]');
  });

  const cliff: GradStop[] = [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];
  const radial = (stops: GradStop[], radius = 4): CommandPaint =>
    ({ kind: 'radial-gradient', center: { x: 5, y: 5 }, radius, units: 'local', stops });

  it('carries the last of several stops at offset 1 past the end of the ramp', async () => {
    for (const [paint, coords] of [[linear(cliff), '[0 0 20 0]'], [radial(cliff), '[5 5 0 5 5 8]']] as const) {
      const { s } = await render([filled(paint)]);
      expect(s).toContain(`/Coords ${coords} /Domain [0 2]`);
      expect(s).toContain('/FunctionType 3 /Domain [0 2]');
      expect(ramp(s)).toEqual({
        bounds: [1],
        pieces: [{ c0: [1, 0, 0], c1: [1, 0, 0] }, { c0: [0, 0, 1], c1: [0, 0, 1] }],
      });
    }
  });

  it('clears past a ramp that ends in a hard transparent stop, in the mask on the same geometry', async () => {
    const stops: GradStop[] = [...cliff.slice(0, 2), { offset: 1, color: 'transparent' }];
    for (const [paint, coords] of [[linear(stops), '[0 0 20 0]'], [radial(stops), '[5 5 0 5 5 8]']] as const) {
      const { s } = await render([filled(paint)]);
      expect(s.split(`/Coords ${coords} /Domain [0 2]`)).toHaveLength(3);
      expect(s).toMatch(/\/C0 \[1\] \/C1 \[1\] [^\n]*\/C0 \[0\] \/C1 \[0\]/);
    }
  });

  it('carries what a color matrix makes of a transparent first stop before the start of a linear ramp', async () => {
    const bias = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0.5, 0.5];
    const fill = filled(linear([{ offset: 0, color: 'transparent' }, { offset: 1, color: '#ff0000' }]));
    const { s } = await render([{ kind: 'group', colorMatrix: bias, children: [fill] }]);
    expect(s).toContain('/Coords [-10 0 10 0] /Domain [-1 1]');
    expect(ramp(s).pieces[0]).toEqual({ c0: [0, 0, 0], c1: [0, 0, 0] });
  });

  it('writes the bounds of nearby stops finely enough to stay apart, and of stops too near as a hard break', async () => {
    const between = (offset: number) => linear([
      { offset: 0, color: '#ff0000' }, { offset: 0.5, color: '#00ff00' }, { offset, color: '#0000ff' }, { offset: 1, color: '#ffffff' },
    ]);
    expect(ramp((await render([filled(between(0.50001))])).s).bounds).toEqual([0.5, 0.50001]);
    const { bounds, pieces } = ramp((await render([filled(between(0.5 + 1e-12))])).s);
    expect(bounds).toEqual([0.5]);
    expect(pieces).toEqual([{ c0: [1, 0, 0], c1: [0, 1, 0] }, { c0: [0, 0, 1], c1: [1, 1, 1] }]);
    const fine = linear([{ offset: 0, color: '#ff0000' }, { offset: 1e-6, color: '#00ff00' }, { offset: 1, color: '#0000ff' }]);
    expect(ramp((await render([filled(fine)])).s).bounds).toEqual([1e-6]);
  });

  it('draws a radial gradient at any positive radius, and at 0.0001 for one that is not', async () => {
    const written = async (radius: number, scale = 1) => {
      const { s } = await render([{ kind: 'group', transform: Float64Array.from([scale, 0, 0, 0, scale, 0, 0, 0, 1]), children: [filled(radial(redBlue, radius))] }]);
      return Number(/\/ShadingType 3 \/Coords \[[^\]]* ([^ \]]+)\]/.exec(s)![1]);
    };
    expect(await written(0.00005, 100_000)).toBe(0.00005);
    expect(await written(0.00001)).toBe(0.00001);
    expect(await written(0)).toBe(0.0001);
    expect(await written(-3)).toBe(0.0001);
  });

  it('keeps the two ends of a very short linear gradient apart', async () => {
    const { s } = await render([filled(linear(redBlue, { to: { x: 0.00001, y: 0 } }))]);
    expect(s).toContain('/Coords [0 0 0.00001 0]');
  });
});
