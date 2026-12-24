import { describe, it, expect, vi } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import {
  buildGradientRamp, GradientRampAtlas, RAMP_ATLAS_MAX_ROWS, RAMP_WIDTH,
} from './GradientRampAtlas';
import type { GradStop } from '@weasel-js/paint';
import { sampleGradientStops } from '@weasel-js/paint';
import { parseColorBytes } from '@weasel-js/paint';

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
    const ramp = buildGradientRamp(BLACK_WHITE);
    expect(ramp).toBeInstanceOf(Uint8ClampedArray);
    expect(ramp.length).toBe(256 * 4);
  });

  it('first pixel is the first stop color', () => {
    const ramp = buildGradientRamp(BLACK_WHITE);
    expect(Array.from(ramp.slice(0, 4))).toEqual([0, 0, 0, 255]);
  });

  it('last pixel is the last stop color', () => {
    const ramp = buildGradientRamp(BLACK_WHITE);
    expect(Array.from(ramp.slice(255 * 4, 256 * 4))).toEqual([255, 255, 255, 255]);
  });

  it('midpoint pixel is a linear blend', () => {
    const ramp = buildGradientRamp(BLACK_WHITE);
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
    const ramp = buildGradientRamp(stops);
    const [r, g, b] = ramp.slice(64 * 4, 64 * 4 + 4);
    expect(r).toBeGreaterThan(100);
    expect(g).toBeGreaterThan(100);
    expect(b).toBeLessThan(20);
  });

  it('stores its texels premultiplied, so a transparent stop filters in no color', () => {
    const ramp = buildGradientRamp([{ offset: 0, color: 'rgba(0, 0, 255, 0)' }, { offset: 1, color: 'rgba(255, 0, 0, 0.5)' }]);
    expect(Array.from(ramp.slice(0, 4))).toEqual([0, 0, 0, 0]);
    expect(Array.from(ramp.slice(255 * 4, 256 * 4))).toEqual([128, 0, 0, 128]);
  });

  it('single-stop ramp fills entirely with that color', () => {
    const stops: GradStop[] = [{ offset: 0, color: '#ff0000' }];
    const ramp = buildGradientRamp(stops);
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

  /** `n` stop lists no two of which stringify the same. */
  function distinctRamps(n: number): GradStop[][] {
    return Array.from({ length: n }, (_, i) => [
      { offset: 0, color: `rgb(${i % 256}, ${(i >> 8) % 256}, 0)` },
      { offset: 1, color: '#ffffff' },
    ]);
  }

  it('upload() creates one texture and specifies it 256 wide', () => {
    const { gl, calls } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    atlas.upload(BLACK_WHITE);
    expect(calls.filter((c) => c.name === 'createTexture')).toHaveLength(1);
    expect(specifiedSize(calls)![0]).toBe(RAMP_WIDTH);
  });

  it('upload() writes the baked ramp into the row it hands back', () => {
    const { gl, calls, reset } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    reset();
    const row = atlas.upload(RED_BLUE);
    const written = writtenRows(calls);
    expect(written).toHaveLength(1);
    expect(written[0][0]).toBe(row);
    expect(Array.from(written[0][1].slice(0, 4))).toEqual([255, 0, 0, 255]);
  });

  it('upload() for identical stops reuses the row without rewriting it', () => {
    const { gl, calls, reset } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    const first = atlas.upload(BLACK_WHITE);
    reset();
    expect(atlas.upload([...BLACK_WHITE])).toBe(first);
    expect(writtenRows(calls)).toHaveLength(0);
  });

  it('upload() for different stops takes a different row', () => {
    const { gl } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    expect(atlas.upload(BLACK_WHITE)).not.toBe(atlas.upload(RED_BLUE));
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
    const of = (stops: GradStop[]) => stops.map((s) => new Stop(s.offset, s.color));
    expect(atlas.upload(of(BLACK_WHITE))).not.toBe(atlas.upload(of(RED_BLUE)));
  });

  it('every ramp in the atlas shares one texture', () => {
    const { gl, calls } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    for (const stops of distinctRamps(40)) atlas.upload(stops);
    expect(calls.filter((c) => c.name === 'createTexture')).toHaveLength(1);
  });

  // The whole point of the atlas: a gradient samples the unit its neighbours
  // sample, so a row's `v` is what tells it apart. LINEAR filtering means a
  // `v` off the row center blends the ramp beside it in.
  it('rowV() is the center of the row, in the atlas as it now stands', () => {
    const { gl } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    const row = atlas.upload(BLACK_WHITE);
    expect(atlas.rowV(row)).toBeCloseTo((row + 0.5) / atlas.height, 12);
    expect(atlas.rowV(row) * atlas.height - row).toBeCloseTo(0.5, 12);
  });

  it('growing keeps a row at the index it was handed out under', () => {
    const { gl, calls } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    const ramps = distinctRamps(40);
    const rows = ramps.map((stops) => atlas.upload(stops));
    expect(atlas.height).toBeGreaterThanOrEqual(40);
    expect(specifiedSize(calls)![1]).toBe(atlas.height);
    // Re-asking is a hit, and a hit returns the row the caller already holds.
    expect(ramps.map((stops) => atlas.upload(stops))).toEqual(rows);
    expect(new Set(rows).size).toBe(rows.length);
  });

  it('growing carries the rows already in the atlas into the new texture', () => {
    const { gl, calls } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    const row = atlas.upload(RED_BLUE);
    for (const stops of distinctRamps(40)) atlas.upload(stops);
    const spec = calls.filter((c) => c.name === 'texImage2D').at(-1)!;
    const pixels = spec.args[8] as Uint8ClampedArray;
    const at = row * RAMP_WIDTH * 4;
    expect(Array.from(pixels.slice(at, at + 4))).toEqual([255, 0, 0, 255]);
  });

  it('recycles the least recently used row once it cannot grow', () => {
    const { gl } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    const ramps = distinctRamps(RAMP_ATLAS_MAX_ROWS);
    const rows = ramps.map((stops) => atlas.upload(stops));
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
    const rows = ramps.slice(0, RAMP_ATLAS_MAX_ROWS).map((stops) => atlas.upload(stops));
    const bad: GradStop[] = [{ offset: 0, color: '#ff' }, { offset: 1, color: '#000000' }];
    expect(() => atlas.upload(bad)).toThrow();
    // The oldest row is still its own, and the next new ramp recycles it rather than a live row.
    expect(atlas.wouldReshape(ramps[0])).toBe(false);
    expect(atlas.upload(ramps.at(-1)!)).toBe(rows[0]);
  });

  describe('wouldReshape()', () => {
    it('is false on an empty atlas, whose first growth moves nothing', () => {
      const { gl } = createGLRecorder();
      expect(new GradientRampAtlas(webglDevice(gl)).wouldReshape(BLACK_WHITE)).toBe(false);
    });

    it('is false for a stop list already in a row', () => {
      const { gl } = createGLRecorder();
      const atlas = new GradientRampAtlas(webglDevice(gl));
      atlas.upload(BLACK_WHITE);
      expect(atlas.wouldReshape([...BLACK_WHITE])).toBe(false);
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
    atlas.upload(BLACK_WHITE);
    const made = calls.find((c) => c.name === 'createTexture')!.result;
    expect((atlas.atlas() as unknown as { handle: unknown }).handle).toBe(made);
    atlas.upload([{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f' }]);
    expect(calls.filter((c) => c.name === 'createTexture')).toHaveLength(1);
  });

  it('hitRate() is the share of uploads that found their ramp already there', () => {
    const { gl } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    atlas.upload(BLACK_WHITE);
    atlas.upload(BLACK_WHITE);
    atlas.upload(BLACK_WHITE);
    expect(atlas.hitRate()).toBeCloseTo(2 / 3);
  });

  it('free() deletes the atlas texture and forgets its rows', () => {
    const { gl, calls, reset } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    atlas.upload(BLACK_WHITE);
    atlas.upload(RED_BLUE);
    reset();
    atlas.free();
    expect(calls.filter((c) => c.name === 'deleteTexture')).toHaveLength(1);
    reset();
    atlas.upload(BLACK_WHITE);
    expect(calls.some((c) => c.name === 'createTexture')).toBe(true);
  });
});

// The GL ramp and the editor's stop sampler answer the same question, so a
// disagreement between them is a gradient that paints differently from the
// swatch that authored it.
describe('ramp / editor agreement', () => {
  function rampAt(stops: GradStop[], texel: number): number[] {
    const ramp = buildGradientRamp(stops);
    return Array.from(ramp.slice(texel * 4, texel * 4 + 4));
  }

  function editorAt(stops: GradStop[], texel: number): number[] {
    return parseColorBytes(sampleGradientStops(stops, texel / 255));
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

describe('the interpolation space is part of a row identity', () => {
  it('bakes different texels for the same stops under a different space', () => {
    const rgb = buildGradientRamp(RED_BLUE, 'rgb');
    const lch = buildGradientRamp(RED_BLUE, 'oklch');
    expect(Array.from(lch.slice(0, 4))).toEqual(Array.from(rgb.slice(0, 4)));
    expect(Array.from(lch.slice(512, 516))).not.toEqual(Array.from(rgb.slice(512, 516)));
  });

  it('gives the same stops under two spaces two rows, not one', () => {
    const { gl } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    const rgbRow = atlas.upload(RED_BLUE, 'rgb');
    const lchRow = atlas.upload(RED_BLUE, 'oklch');
    expect(lchRow).not.toBe(rgbRow);
    expect(atlas.upload(RED_BLUE, 'oklch')).toBe(lchRow);
  });

  it('defaults to rgb, so an unnamed space hits the row rgb already took', () => {
    const { gl } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    expect(atlas.upload(RED_BLUE)).toBe(atlas.upload(RED_BLUE, 'rgb'));
  });
});

it('keeps every row with its own ramp when a full atlas fails to write a new one', () => {
  const gpu = webglDevice(createGLRecorder().gl);
  const atlas = new GradientRampAtlas(gpu);
  const ramp = (i: number): GradStop[] => [{ offset: 0, color: `#${i.toString(16).padStart(6, '0')}` }];
  for (let i = 0; i < RAMP_ATLAS_MAX_ROWS; i++) atlas.upload(ramp(i));
  const write = vi.spyOn(gpu, 'writeSubTexture').mockImplementationOnce(() => { throw new Error('lost'); });
  expect(() => atlas.upload(ramp(RAMP_ATLAS_MAX_ROWS))).toThrow('lost');
  write.mockRestore();
  // The oldest row is the one recycled, and the newest still its own.
  expect(atlas.upload(ramp(RAMP_ATLAS_MAX_ROWS))).toBe(0);
  expect(atlas.upload(ramp(RAMP_ATLAS_MAX_ROWS - 1))).toBe(RAMP_ATLAS_MAX_ROWS - 1);
  expect(atlas.upload(ramp(1))).toBe(1);
});
