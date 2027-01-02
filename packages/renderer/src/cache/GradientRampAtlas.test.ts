import { paintBindContext } from '../draw/paintBind';
import { createRecorderCtx } from '../testing/recorderCtx';
import { describe, it, expect, vi } from 'vitest';
import { createGLRecorder } from '../testing/glRecorder';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import { GradientRampAtlas, RAMP_ATLAS_MAX_ROWS } from './GradientRampAtlas';
import { encodeRampRow, RAMP_WIDTH } from './rampRow';
import type { ColorRamp, GradStop } from '@weasel-js/paint';

const BLACK_WHITE: GradStop[] = [
  { offset: 0, color: '#000000' },
  { offset: 1, color: '#ffffff' },
];

const RED_BLUE: GradStop[] = [
  { offset: 0, color: '#ff0000' },
  { offset: 1, color: '#0000ff' },
];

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

  it('upload() creates one texture and specifies it a row wide', () => {
    const { gl, calls } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    atlas.upload({ stops: BLACK_WHITE });
    expect(calls.filter((c) => c.name === 'createTexture')).toHaveLength(1);
    expect(specifiedSize(calls)![0]).toBe(RAMP_WIDTH);
  });

  it('upload() writes the ramp into the row it hands back', () => {
    const { gl, calls, reset } = createGLRecorder();
    const atlas = new GradientRampAtlas(webglDevice(gl));
    reset();
    const row = atlas.upload({ stops: RED_BLUE });
    const written = writtenRows(calls);
    expect(written).toHaveLength(1);
    expect(written[0][0]).toBe(row);
    expect([...written[0][1]]).toEqual([...encodeRampRow({ stops: RED_BLUE })]);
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

  it('keeps every row valid across multiple lookups in one paint binding', () => {
    const { ctx, calls } = createRecorderCtx();
    const bind = paintBindContext(ctx);
    const ramps = distinctRamps(40);
    const lookups = ramps.map((ramp) => bind.ramp(ramp));
    const size = specifiedSize(calls);
    expect(size).toEqual([RAMP_WIDTH, RAMP_ATLAS_MAX_ROWS]);
    expect(writtenRows(calls).map(([row]) => row)).toEqual(lookups.map(({ row }) => row));
    expect(new Set(lookups.map(({ texture }) => texture)).size).toBe(1);
  });

  it('recycles the least recently used row once the atlas is full', () => {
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
    it('is false on an empty atlas, before any row is occupied', () => {
      const { gl } = createGLRecorder();
      expect(new GradientRampAtlas(webglDevice(gl)).wouldReshape({ stops: BLACK_WHITE })).toBe(false);
    });

    it('is false for a stop list already in a row', () => {
      const { gl } = createGLRecorder();
      const atlas = new GradientRampAtlas(webglDevice(gl));
      atlas.upload({ stops: BLACK_WHITE });
      expect(atlas.wouldReshape({ stops: [...BLACK_WHITE] })).toBe(false);
    });

    it('is false while there are rows left, and true for a ramp that recycles a row', () => {
      const { gl } = createGLRecorder();
      const atlas = new GradientRampAtlas(webglDevice(gl));
      const ramps = distinctRamps(RAMP_ATLAS_MAX_ROWS + 1);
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
      const row = atlas.upload(ramp), texels = encodeRampRow(ramp);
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

  it('asks before recycling a row for a ramp that differs only in its hue or an easing', () => {
    const atlas = newAtlas();
    const ramp = { stops: RED_BLUE, interpolate: 'oklch' } as const;
    atlas.upload(ramp);
    for (let i = 1; i < atlas.height; i++) atlas.upload({ stops: [`rgb(${i % 256}, ${i >> 8}, 0)`] });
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
