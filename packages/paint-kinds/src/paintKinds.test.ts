import { describe, it, expect, expectTypeOf, afterEach, vi } from 'vitest';
import { sampleColorRamp, type ColorRamp, type GradientPaint, type Paint } from '@weasel-js/paint';
import { getPaintDrawKind, registerPaintDrawKind, registerPaintDrawKindLoader, warmPaintKinds } from '@weasel-js/renderer';
import {
  getPaintKind, listPaintKinds, paintKindOf, paintKindRegistry, registerPaintKind, registerPaintKindLoader, seedTile,
  withPaintKind,
} from './paintKinds';
import { asPaint, type PaintEditorSlots, type PaintKindEntry, type PaintStopConversions } from './paintKindEntry';
import { _resetPaintKindsForTests } from './test-seams';

afterEach(() => _resetPaintKindsForTests());

const washEntry = (extra: Partial<PaintEditorSlots> & PaintStopConversions = {}): PaintKindEntry => ({
  id: 'test-wash',
  label: 'Wash',
  seed: (color) => ({ kind: 'test-wash', color } as unknown as Paint),
  colorOf: () => undefined,
  ...extra,
});

describe('gradient seeds', () => {
  it.each([
    '#ffffff', '#fff', '#FFF', 'white', 'rgb(255, 255, 255)', '#fffffe', '#fefefe', '#fafafa', 'whitesmoke',
    'oklch(0.99 0 0)', '#ffff00',
  ])('ramps %s to black', (white) => {
    const seeded = getPaintKind('linear-gradient')!.seed(white) as GradientPaint;
    expect(seeded.stops[1].color).toBe('#000000ff');
  });

  it.each(['#ff0000', '#808080', '#e0e0e0', '#00ffff', '#000000'])('ramps %s to white', (color) => {
    const seeded = getPaintKind('linear-gradient')!.seed(color) as GradientPaint;
    expect(seeded.stops[1].color).toBe('#ffffffff');
  });
});

describe('tile seeds', () => {
  it('lays chunks over a ground that contrasts with their color', () => {
    expect(seedTile('chunks', '#ff0000ff')).toMatchObject({ bg: '#ffffffff' });
    expect(seedTile('chunks', '#fafafaff')).toMatchObject({ bg: '#000000ff' });
  });
});

describe('image and texture seeds', () => {
  it.each(['image', 'texture'])('seed a paint of their own kind', (kind) => {
    const seeded = getPaintKind(kind)!.seed('#ff0000ff');
    expect(seeded.kind).toBe(kind);
    expect(paintKindOf(seeded)?.id).toBe(kind);
  });

  it('seeds an image of the color', () => {
    const seeded = getPaintKind('image')!.seed('#ff0000ff') as { src: string };
    expect(decodeURIComponent(seeded.src)).toContain('fill="#ff0000ff"');
  });
});

describe('a gradient kind\'s color', () => {
  it('is the color at the start, whatever order the stops are listed in', () => {
    const paint = {
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: [{ offset: 1, color: '#ff0000ff' }, { offset: 0, color: '#0000ffff' }],
    } as Paint;
    expect(getPaintKind('linear-gradient')!.colorOf(paint)).toBe('#0000ffff');
  });

  it('is the last of several stops at the start, the one the gradient paints', () => {
    const paint = {
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: [{ offset: 0, color: '#ff0000ff' }, { offset: 0, color: '#0000ffff' }, { offset: 1, color: '#00ff00ff' }],
    } as Paint;
    expect(getPaintKind('linear-gradient')!.colorOf(paint)).toBe('#0000ffff');
  });

  it('is the first of several stops past the start, the one padding the ramp before them', () => {
    const paint = {
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: [{ offset: 0.3, color: '#ff0000ff' }, { offset: 0.3, color: '#0000ffff' }, { offset: 1, color: '#ffffffff' }],
    } as Paint;
    expect(getPaintKind('linear-gradient')!.colorOf(paint)).toBe('#ff0000ff');
  });
});

describe('PaintKindEntry', () => {
  it('takes each conversion pair whole or not at all', () => {
    type Bare = Pick<PaintKindEntry, 'id' | 'label' | 'seed' | 'colorOf'>;
    type Unit = (fill: Paint, box: { x: number; y: number; width: number; height: number }) => Paint;
    type Stops = (paint: Paint) => GradientPaint['stops'];
    type Build = (ramp: ColorRamp) => Paint;
    expectTypeOf<Bare>().toExtend<PaintKindEntry>();
    expectTypeOf<Bare & { toLocalUnits: Unit; toBoundsUnits: Unit }>().toExtend<PaintKindEntry>();
    expectTypeOf<Bare & { toLocalUnits: Unit }>().not.toExtend<PaintKindEntry>();
    expectTypeOf<Bare & { toBoundsUnits: Unit }>().not.toExtend<PaintKindEntry>();
    expectTypeOf<Bare & { stopsOf: Stops; fromStops: Build }>().toExtend<PaintKindEntry>();
    expectTypeOf<Bare & { stopsOf: Stops }>().not.toExtend<PaintKindEntry>();
    expectTypeOf<Bare & { fromStops: Build }>().not.toExtend<PaintKindEntry>();
  });
});

describe('withPaintKind', () => {
  it('builds through an override of a built-in gradient kind', () => {
    const radial = getPaintKind('radial-gradient')!;
    const fromStops = vi.fn(radial.fromStops!);
    registerPaintKind({ ...radial, stopsOf: radial.stopsOf!, fromStops });
    const linear = getPaintKind('linear-gradient')!.seed('#ff0000ff');
    withPaintKind(linear, 'radial-gradient');
    expect(fromStops).toHaveBeenCalled();
  });

  it('hands the kind it builds the whole ramp, its hue direction and easings included', () => {
    const stops = [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f', ease: 'ease-in' as const }];
    const fromStops = vi.fn((ramp: ColorRamp) => asPaint({ kind: 'test-wash', stops: ramp.stops }));
    registerPaintKind(washEntry({ stopsOf: () => stops, fromStops }));
    const linear = { ...getPaintKind('linear-gradient')!.fromStops!({ stops, interpolate: 'hsl', hue: 'longer' }), opacity: 0.5 } as Paint;
    expect(withPaintKind(linear, 'test-wash')).toMatchObject({ interpolate: 'hsl', hue: 'longer', opacity: 0.5 });
    expect(fromStops).toHaveBeenCalledWith({ stops, interpolate: 'hsl', hue: 'longer' });
  });
});

describe('a built-in gradient kind', () => {
  it.each(['linear-gradient', 'radial-gradient', 'conic-gradient'])('%s builds a paint that reads as the ramp it was given', (kind) => {
    const ramp: ColorRamp = { stops: ['#f00', { offset: 0.2, color: '#ff0', ease: { steps: 2 } }, '#0f0', '#00f'], interpolate: 'oklch', hue: 'longer' };
    const paint = getPaintKind(kind)!.fromStops!(ramp) as GradientPaint;
    expect(paint.stops.every((stop) => Number.isFinite(stop.offset))).toBe(true);
    for (const t of [0, 0.05, 0.15, 0.4, 0.7, 1]) expect(sampleColorRamp(paint, t)).toBe(sampleColorRamp(ramp, t));
  });

  it('leaves out what the ramp does', () => {
    expect(Object.keys(getPaintKind('linear-gradient')!.fromStops!({ stops: ['#f00'] }))).not.toContain('hue');
  });
});

describe('a paint kind loaded on demand', () => {
  it('logs an entry that fails registration', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    // @ts-expect-error half a pair
    registerPaintKindLoader('test-wash', async () => washEntry({ stopsOf: () => [] }));
    await expect(warmPaintKinds(['test-wash'])).rejects.toThrow(/missing fromStops/);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('test-wash'), expect.any(Error));
    error.mockRestore();
  });

  it('warms once the kind is registered directly while its loader still hangs', async () => {
    registerPaintKindLoader('test-wash', () => new Promise<never>(() => {}));
    const warming = warmPaintKinds(['test-wash']);
    await Promise.resolve();
    registerPaintKind(washEntry());
    await warming;
    expect(getPaintKind('test-wash')?.label).toBe('Wash');
  }, 500);

  it('loads its editor half when only its draw half was registered elsewhere', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerPaintDrawKind({ id: 'test-wash' });
    const load = vi.fn(async () => washEntry());
    registerPaintKindLoader('test-wash', load);
    expect(getPaintKind('test-wash')).toBeUndefined();
    expect(load).toHaveBeenCalledTimes(1);
    await warmPaintKinds(['test-wash']);
    expect(getPaintKind('test-wash')?.label).toBe('Wash');
    warn.mockRestore();
  });

  it('starts no load on a lookup of a kind only the renderer loads', () => {
    const load = vi.fn(() => new Promise<never>(() => {}));
    registerPaintDrawKindLoader('test-wash', load);
    expect(getPaintKind('test-wash')).toBeUndefined();
    expect(load).not.toHaveBeenCalled();
  });

  it('registers once an override that held its id while it loaded is disposed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => { finish = resolve; });
    registerPaintKindLoader('test-wash', async () => { await gate; return washEntry(); });
    const warming = warmPaintKinds(['test-wash']);
    const dropOverride = registerPaintKind(washEntry({ label: 'Override' }));
    finish();
    await warming;
    dropOverride();
    expect(getPaintKind('test-wash')).toBeUndefined();
    await warmPaintKinds(['test-wash']);
    expect(getPaintKind('test-wash')?.label).toBe('Wash');
    warn.mockRestore();
  });
});

describe('registerPaintKind', () => {
  it('has removed the draw half too by the time subscribers hear of a removal', () => {
    const drop = registerPaintKind(washEntry());
    const seen: [boolean, boolean][] = [];
    const unsubscribe = paintKindRegistry.subscribe(() => {
      seen.push([getPaintKind('test-wash') !== undefined, getPaintDrawKind('test-wash') !== undefined]);
    });
    drop();
    unsubscribe();
    expect(seen).toEqual([[false, false]]);
  });
});

describe('a loader disposer held across a reset', () => {
  it('leaves the built-in loader the reset declared starting its load', async () => {
    const drop = registerPaintKindLoader('mesh-gradient', () => new Promise<never>(() => {}));
    _resetPaintKindsForTests();
    drop();
    getPaintKind('mesh-gradient');
    await vi.waitFor(() => { expect(getPaintKind('mesh-gradient')).toBeDefined(); });
  });
});

describe('the kind order', () => {
  it('keeps a lazy built-in among the built-ins when it lands after a consumer kind', async () => {
    registerPaintKind(washEntry());
    await warmPaintKinds(['mesh-gradient']);
    const ids = listPaintKinds().map((entry) => entry.id);
    expect(ids.indexOf('mesh-gradient')).toBeLessThan(ids.indexOf('test-wash'));
  });

  it('starts loading a kind declared with a loader when the kinds are listed', async () => {
    expect(listPaintKinds().map((entry) => entry.id)).not.toContain('mesh-gradient');
    await vi.waitFor(() => { expect(listPaintKinds().map((entry) => entry.id)).toContain('mesh-gradient'); });
  });
});
