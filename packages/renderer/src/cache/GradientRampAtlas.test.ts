import { describe, it, expect, vi } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import {
  buildGradientRamp, GradientRampAtlas, RAMP_ATLAS_MAX_ROWS, RAMP_WIDTH,
} from './GradientRampAtlas';
import { colorSampler, parseColorBytes, sampleColorRamp, type ColorRamp, type GradStop } from '@weasel-js/paint';

const BLACK_WHITE: GradStop[] = [
  { offset: 0, color: '#000000' },
  { offset: 1, color: '#ffffff' },
];

const RED_BLUE: GradStop[] = [
  { offset: 0, color: '#ff0000' },
  { offset: 1, color: '#0000ff' },
];

describe('buildGradientRamp', () => {
  it('returns a Uint8ClampedArray of length 256 × 4', () => {
    const ramp = buildGradientRamp({ stops: BLACK_WHITE });
    expect(ramp).toBeInstanceOf(Uint8ClampedArray);
    expect(ramp.length).toBe(256 * 4);
  });

  it('first pixel is the first stop color', () => {
    const ramp = buildGradientRamp({ stops: BLACK_WHITE });
    expect(Array.from(ramp.slice(0, 4))).toEqual([0, 0, 0, 255]);
  });

  it('last pixel is the last stop color', () => {
    const ramp = buildGradientRamp({ stops: BLACK_WHITE });
    expect(Array.from(ramp.slice(255 * 4, 256 * 4))).toEqual([255, 255, 255, 255]);
  });

  it('midpoint pixel is a linear blend', () => {
    const ramp = buildGradientRamp({ stops: BLACK_WHITE });
    const [r, g, b, a] = ramp.slice(128 * 4, 128 * 4 + 4);
    expect(r).toBeGreaterThanOrEqual(127);
    expect(r).toBeLessThanOrEqual(129);
    expect(g).toBe(r);
    expect(b).toBe(r);
    expect(a).toBe(255);
  });

  it('multi-stop: pixel before midstop is interpolated from stop 0 to stop 1', () => {
    const stops: GradStop[] = [
      { offset: 0,   color: '#ff0000' },
      { offset: 0.5, color: '#00ff00' },
      { offset: 1,   color: '#0000ff' },
    ];
    const ramp = buildGradientRamp({ stops });
    const [r, g, b] = ramp.slice(64 * 4, 64 * 4 + 4);
    expect(r).toBeGreaterThan(100);
    expect(g).toBeGreaterThan(100);
    expect(b).toBeLessThan(20);
  });

  it('holds the hue still between two shades of one, though it goes the longer way around', () => {
    for (const interpolate of ['hsl', 'oklch'] as const) for (const [from, to] of [['#ff0000', '#800000'], ['#0000ff', '#000080']] as const) {
      expect(buildGradientRamp({ stops: [from, to], interpolate, hue: 'longer' })).toEqual(buildGradientRamp({ stops: [from, to], interpolate }));
    }
  });

  it('stores its texels premultiplied, so a transparent stop filters in no color', () => {
    const ramp = buildGradientRamp({ stops: ['rgba(0, 0, 255, 0)', 'rgba(255, 0, 0, 0.5)'] });
    expect(Array.from(ramp.slice(0, 4))).toEqual([0, 0, 0, 0]);
    expect(Array.from(ramp.slice(255 * 4, 256 * 4))).toEqual([128, 0, 0, 128]);
  });

  it('single-stop ramp fills entirely with that color', () => {
    const stops: GradStop[] = [{ offset: 0, color: '#ff0000' }];
    const ramp = buildGradientRamp({ stops });
    for (let i = 0; i < 256; i++) {
      expect(ramp[i * 4]).toBe(255);
      expect(ramp[i * 4 + 1]).toBe(0);
      expect(ramp[i * 4 + 2]).toBe(0);
      expect(ramp[i * 4 + 3]).toBe(255);
    }
  });
});

describe('GradientRampAtlas', () => {
  /** Every row written since the recorder was last reset, as [row, texels]. */
  function writtenRows(calls: readonly { name: string; args: readonly unknown[] }[]) {
    return calls
      .filter((c) => c.name === 'texSubImage2D')
      .map((c) => [c.args[3] as number, c.args[8] as Uint8ClampedArray] as const);
  }

  /** The size the atlas texture was last specified at, as [width, height]. */
  function specifiedSize(calls: readonly { name: string; args: readonly unknown[] }[]) {
    const spec = calls.filter((c) => c.name === 'texImage2D').at(-1);
    return spec ? [spec.args[3] as number, spec.args[4] as number] : undefined;
  }

  /** `n` ramps no two of which are alike. */
  function distinctRamps(n: number): ColorRamp[] {
    return Array.from({ length: n }, (_, i) => ({ stops: [`rgb(${i % 256}, ${(i >> 8) % 256}, 0)`, '#ffffff'] }));
  }

  it('upload() creates one texture and specifies it 256 wide', () => {
    const { gl, calls } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    atlas.upload({ stops: BLACK_WHITE });
    expect(calls.filter((c) => c.name === 'createTexture')).toHaveLength(1);
    expect(specifiedSize(calls)![0]).toBe(RAMP_WIDTH);
  });

  it('upload() writes the baked ramp into the row it hands back', () => {
    const { gl, calls, reset } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    reset();
    const row = atlas.upload({ stops: RED_BLUE });
    const written = writtenRows(calls);
    expect(written).toHaveLength(1);
    expect(written[0][0]).toBe(row);
    expect(Array.from(written[0][1].slice(0, 4))).toEqual([255, 0, 0, 255]);
  });

  it('upload() for identical stops reuses the row without rewriting it', () => {
    const { gl, calls, reset } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    const first = atlas.upload({ stops: BLACK_WHITE });
    reset();
    expect(atlas.upload({ stops: [...BLACK_WHITE] })).toBe(first);
    expect(writtenRows(calls)).toHaveLength(0);
  });

  it('upload() for different stops takes a different row', () => {
    const { gl } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    expect(atlas.upload({ stops: BLACK_WHITE })).not.toBe(atlas.upload({ stops: RED_BLUE }));
  });

  it('upload() tells apart stops whose fields are getters', () => {
    class Stop implements GradStop {
      readonly #offset: number;
      readonly #color: string;
      constructor(offset: number, color: string) { this.#offset = offset; this.#color = color; }
      get offset() { return this.#offset; }
      get color() { return this.#color; }
    }
    const { gl } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    const of = (stops: GradStop[]): ColorRamp => ({ stops: stops.map((s) => new Stop(s.offset, s.color)) });
    expect(atlas.upload(of(BLACK_WHITE))).not.toBe(atlas.upload(of(RED_BLUE)));
  });

  it('every ramp in the atlas shares one texture', () => {
    const { gl, calls } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    for (const ramp of distinctRamps(40)) atlas.upload(ramp);
    expect(calls.filter((c) => c.name === 'createTexture')).toHaveLength(1);
  });

  // The whole point of the atlas: a gradient samples the unit its neighbours
  // sample, so a row's `v` is what tells it apart. LINEAR filtering means a
  // `v` off the row center blends the ramp beside it in.
  it('rowV() is the center of the row, in the atlas as it now stands', () => {
    const { gl } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    const row = atlas.upload({ stops: BLACK_WHITE });
    expect(atlas.rowV(row)).toBeCloseTo((row + 0.5) / atlas.height, 12);
    expect(atlas.rowV(row) * atlas.height - row).toBeCloseTo(0.5, 12);
  });

  it('growing keeps a row at the index it was handed out under', () => {
    const { gl, calls } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    const ramps = distinctRamps(40);
    const rows = ramps.map((ramp) => atlas.upload(ramp));
    expect(atlas.height).toBeGreaterThanOrEqual(40);
    expect(specifiedSize(calls)![1]).toBe(atlas.height);
    // Re-asking is a hit, and a hit returns the row the caller already holds.
    expect(ramps.map((ramp) => atlas.upload(ramp))).toEqual(rows);
    expect(new Set(rows).size).toBe(rows.length);
  });

  it('growing carries the rows already in the atlas into the new texture', () => {
    const { gl, calls } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    const row = atlas.upload({ stops: RED_BLUE });
    for (const ramp of distinctRamps(40)) atlas.upload(ramp);
    const spec = calls.filter((c) => c.name === 'texImage2D').at(-1)!;
    const pixels = spec.args[8] as Uint8ClampedArray;
    const at = row * RAMP_WIDTH * 4;
    expect(Array.from(pixels.slice(at, at + 4))).toEqual([255, 0, 0, 255]);
  });

  it('recycles the least recently used row once it cannot grow', () => {
    const { gl } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    const ramps = distinctRamps(RAMP_ATLAS_MAX_ROWS);
    const rows = ramps.map((ramp) => atlas.upload(ramp));
    expect(atlas.height).toBe(RAMP_ATLAS_MAX_ROWS);

    // Touching the oldest makes the second-oldest the one to go.
    atlas.upload(ramps[0]);
    const recycled = atlas.upload(distinctRamps(RAMP_ATLAS_MAX_ROWS + 1).at(-1)!);
    expect(recycled).toBe(rows[1]);
    expect(atlas.height).toBe(RAMP_ATLAS_MAX_ROWS);
  });

  it('leaves every row where it was when a ramp on a full atlas fails to bake', () => {
    const { gl } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    const ramps = distinctRamps(RAMP_ATLAS_MAX_ROWS + 1);
    const rows = ramps.slice(0, RAMP_ATLAS_MAX_ROWS).map((ramp) => atlas.upload(ramp));
    expect(() => atlas.upload({ stops: ['var(--a)', '#000000'] })).toThrow(/var\(--a\)/);
    // The oldest row is still its own, and the next new ramp recycles it rather than a live row.
    expect(atlas.wouldReshape(ramps[0])).toBe(false);
    expect(atlas.upload(ramps.at(-1)!)).toBe(rows[0]);
  });

  describe('wouldReshape()', () => {
    it('is false on an empty atlas, whose first growth moves nothing', () => {
      const { gl } = createGLRecorder();
      expect(new GradientRampAtlas(webglDevice(gl)).wouldReshape({ stops: BLACK_WHITE })).toBe(false);
    });

    it('is false for a stop list already in a row', () => {
      const { gl } = createGLRecorder();
      const atlas = new GradientRampAtlas(webglDevice(gl));
      atlas.upload({ stops: BLACK_WHITE });
      expect(atlas.wouldReshape({ stops: [...BLACK_WHITE] })).toBe(false);
    });

    it('is false while there are rows left, and true for the one that grows it', () => {
      const { gl } = createGLRecorder();
      const atlas = new GradientRampAtlas(webglDevice(gl));
      const ramps = distinctRamps(RAMP_ATLAS_MAX_ROWS);
      atlas.upload(ramps[0]);
      const rows = atlas.height;
      for (let i = 1; i < rows; i++) {
        expect(atlas.wouldReshape(ramps[i]), `row ${i} of ${rows}`).toBe(false);
        atlas.upload(ramps[i]);
      }
      expect(atlas.wouldReshape(ramps[rows])).toBe(true);
    });
  });

  it('atlas() is null until a ramp is uploaded, then the one texture every ramp shares', () => {
    const { gl, calls } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    expect(atlas.atlas()).toBeNull();
    atlas.upload({ stops: BLACK_WHITE });
    const made = calls.find((c) => c.name === 'createTexture')!.result;
    expect((atlas.atlas() as unknown as { handle: unknown }).handle).toBe(made);
    atlas.upload({ stops: ['#f00', '#00f'] });
    expect(calls.filter((c) => c.name === 'createTexture')).toHaveLength(1);
  });

  it('hitRate() is the share of uploads that found their ramp already there', () => {
    const { gl } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    atlas.upload({ stops: BLACK_WHITE });
    atlas.upload({ stops: BLACK_WHITE });
    atlas.upload({ stops: BLACK_WHITE });
    expect(atlas.hitRate()).toBeCloseTo(2 / 3);
  });

  it('free() deletes the atlas texture and forgets its rows', () => {
    const { gl, calls, reset } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    atlas.upload({ stops: BLACK_WHITE });
    atlas.upload({ stops: RED_BLUE });
    reset();
    atlas.free();
    expect(calls.filter((c) => c.name === 'deleteTexture')).toHaveLength(1);
    reset();
    atlas.upload({ stops: BLACK_WHITE });
    expect(calls.some((c) => c.name === 'createTexture')).toBe(true);
  });
});

// The GL ramp and the editor's stop sampler answer the same question, so a
// disagreement between them is a gradient that paints differently from the
// swatch that authored it.
describe('ramp / editor agreement', () => {
  function rampAt(stops: GradStop[], texel: number): number[] {
    const ramp = buildGradientRamp({ stops });
    return Array.from(ramp.slice(texel * 4, texel * 4 + 4));
  }

  function editorAt(stops: GradStop[], texel: number): number[] {
    return parseColorBytes(sampleColorRamp({ stops }, texel / 255));
  }

  function expectAgreement(stops: GradStop[], texels: number[]): void {
    for (const texel of texels) {
      const ramp = rampAt(stops, texel);
      const editor = editorAt(stops, texel);
      for (let c = 0; c < 4; c++) {
        expect(
          Math.abs(ramp[c] - editor[c]),
          `texel ${texel} channel ${c}: ramp ${ramp} vs editor ${editor}`,
        ).toBeLessThanOrEqual(1);
      }
    }
  }

  it('agrees below the first stop', () => {
    expectAgreement(
      [{ offset: 0.5, color: '#808080' }, { offset: 1, color: '#a0b0c0' }],
      [0, 32, 64, 128, 192, 255],
    );
  });

  it('agrees above the last stop', () => {
    expectAgreement(
      [{ offset: 0, color: '#a0b0c0' }, { offset: 0.5, color: '#808080' }],
      [0, 64, 128, 192, 255],
    );
  });

  it('agrees on the tie-break at a coincident pair', () => {
    const c = 128 / 255;
    expectAgreement(
      [
        { offset: 0, color: '#ff0000' },
        { offset: c, color: '#00ff00' },
        { offset: c, color: '#0000ff' },
        { offset: 1, color: '#0000ff' },
      ],
      [0, 64, 128, 192, 255],
    );
  });

  it('agrees on a stop written as a CSS named color', () => {
    expectAgreement(
      [{ offset: 0, color: 'red' }, { offset: 1, color: 'blue' }],
      [0, 128, 255],
    );
  });
});

describe('a ramp\'s blend', () => {
  it('bakes what colorSampler reads, hue direction and easings included', () => {
    const ramps: ColorRamp[] = [
      { stops: RED_BLUE, interpolate: 'oklch' },
      { stops: RED_BLUE, interpolate: 'hsl', hue: 'longer' },
      { stops: ['#000', { offset: 0.3, color: '#f00', ease: { steps: 3 } }, { offset: 1, color: '#fff', ease: 'ease-in-out' }] },
    ];
    for (const ramp of ramps) {
      const at = colorSampler(ramp);
      const want = Array.from({ length: RAMP_WIDTH }, (_, i) => at(i / (RAMP_WIDTH - 1)))
        .flatMap(([r, g, b, a]) => [r * a, g * a, b * a, a].map((v) => v * 255));
      expect(buildGradientRamp(ramp)).toEqual(new Uint8ClampedArray(want));
    }
  });

  it('keeps a break between two stops at one offset hard', () => {
    const ramp = buildGradientRamp({ stops: ['#f00', { offset: 0.5, color: '#f00' }, { offset: 0.5, color: '#00f' }, '#00f'] });
    expect(Array.from(ramp.slice(127 * 4, 129 * 4))).toEqual([255, 0, 0, 255, 0, 0, 255, 255]);
  });

  it('bakes a missing interpolate as rgb', () =>
    expect(buildGradientRamp({ stops: RED_BLUE })).toEqual(buildGradientRamp({ stops: RED_BLUE, interpolate: 'rgb' })));
});

describe('a row\'s identity', () => {
  const newAtlas = () => new GradientRampAtlas(webglDevice(createGLRecorder().gl));

  it('gives ramps differing in hue or ease rows of their own', () => {
    const atlas = newAtlas();
    const base = { stops: RED_BLUE, interpolate: 'oklch' } as const;
    const eased = [RED_BLUE[0]!, { ...RED_BLUE[1]!, ease: 'ease-in' as const }];
    const rows = [base, { ...base, hue: 'longer' as const }, { ...base, stops: eased }].map((r) => atlas.upload(r));
    expect(new Set(rows).size).toBe(3);
  });

  it('hits the row a ramp took when its defaults are left out, or its easing is built anew', () => {
    const atlas = newAtlas();
    expect(atlas.upload({ stops: RED_BLUE })).toBe(atlas.upload({ stops: RED_BLUE, interpolate: 'rgb', hue: 'shorter' }));
    const eased = (): ColorRamp => ({ stops: ['#000', { offset: 1, color: '#fff', ease: { bezier: [0.1, 0, 0.9, 1] } }] });
    expect(atlas.upload(eased())).toBe(atlas.upload(eased()));
  });

  // Every pair of these ramps, so a field the key leaves out, or runs into its neighbor, shows as two bakes on one row.
  it('puts two ramps on one row only where they bake alike', () => {
    const colors = ['#f00', '#00f'];
    const looped: Record<string, unknown> = { steps: 0 };
    looped.self = looped;
    const eases = [undefined, 'ease-in', { steps: 2 }, { steps: 2, jump: 'start' }, 'none such', { steps: 2n }, looped] as GradStop['ease'][];
    const seconds = colors.flatMap((color) => [color, ...[1, 0.5, Number.NaN, '0.5' as unknown as number].flatMap((offset) => eases.map((ease) => ({ offset, color, ease })))]);
    const ramps: ColorRamp[] = (['rgb', 'hsl', 'none such', null] as ColorRamp['interpolate'][]).flatMap((interpolate) => (['shorter', 'longer', 'none such', null] as ColorRamp['hue'][]).flatMap((hue) =>
      seconds.flatMap((second) => [{ stops: ['#f00', second], interpolate, hue }, { stops: ['#f00', second, '#0f0'], interpolate, hue }])));
    const atlas = newAtlas();
    const baked = new Map<number, Uint8ClampedArray>();
    for (const [i, ramp] of ramps.entries()) {
      const row = atlas.upload(ramp), texels = buildGradientRamp(ramp);
      if (!baked.has(row)) baked.set(row, texels);
      expect(baked.get(row), `ramp ${i} at row ${row}`).toEqual(texels);
      expect(atlas.wouldReshape(ramp)).toBe(false);
    }
    // Past this many a row is recycled, and holds two ramps in turn.
    expect(baked.size).toBeLessThan(RAMP_ATLAS_MAX_ROWS);
  });

  it('is the plain ramp\'s where an easing cannot be built, and a field untyped data left null is its default', () => {
    const atlas = newAtlas();
    const row = atlas.upload({ stops: RED_BLUE });
    const looped: Record<string, unknown> = { bezier: [0, 0, 1] };
    looped.self = looped;
    for (const ease of ['none such', { steps: 2n }, looped, null, () => 1]) {
      const ramp = { stops: [RED_BLUE[0]!, { ...RED_BLUE[1]!, ease: ease as GradStop['ease'] }] };
      expect(atlas.wouldReshape(ramp)).toBe(false);
      expect(atlas.upload(ramp)).toBe(row);
    }
    expect(atlas.upload({ stops: RED_BLUE, interpolate: null, hue: null } as unknown as ColorRamp)).toBe(row);
  });

  it('asks before growing for a ramp that differs only in its hue or an easing', () => {
    const atlas = newAtlas();
    const ramp = { stops: RED_BLUE, interpolate: 'oklch' } as const;
    atlas.upload(ramp);
    for (let i = 1; i < atlas.height; i++) atlas.upload({ stops: [`rgb(${i}, 0, 0)`] });
    expect(atlas.wouldReshape(ramp)).toBe(false);
    expect(atlas.wouldReshape({ ...ramp, hue: 'longer' })).toBe(true);
    expect(atlas.wouldReshape({ ...ramp, stops: [RED_BLUE[0]!, { ...RED_BLUE[1]!, ease: 'ease-in' }] })).toBe(true);
  });
});

it('keeps every row with its own ramp when a full atlas fails to write a new one', () => {
  const gpu = webglDevice(createGLRecorder().gl);
  const atlas = new GradientRampAtlas(gpu);
  const ramp = (i: number): ColorRamp => ({ stops: [`#${i.toString(16).padStart(6, '0')}`] });
  for (let i = 0; i < RAMP_ATLAS_MAX_ROWS; i++) atlas.upload(ramp(i));
  const write = vi.spyOn(gpu, 'writeSubTexture').mockImplementationOnce(() => { throw new Error('lost'); });
  expect(() => atlas.upload(ramp(RAMP_ATLAS_MAX_ROWS))).toThrow('lost');
  write.mockRestore();
  // The oldest row is the one recycled, and the newest still its own.
  expect(atlas.upload(ramp(RAMP_ATLAS_MAX_ROWS))).toBe(0);
  expect(atlas.upload(ramp(RAMP_ATLAS_MAX_ROWS - 1))).toBe(RAMP_ATLAS_MAX_ROWS - 1);
  expect(atlas.upload(ramp(1))).toBe(1);
});
