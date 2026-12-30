import { describe, it, expect, vi } from 'vitest';
import type { TextDrawCommand } from '../DrawCommand';
import type { GpuDevice } from '../gpu/types';
import { GLYPH_INSTANCE_FLOATS } from '../shaders/glyphLayer';
import type { DrawContext } from './drawContext';

/** The group the paint cache last handed out, which a real cache pools and may give to another painting. */
const handed = vi.hoisted(() => ({ group: null as null | Record<string, unknown>, generation: 0, inkCells: [] as unknown[] }));

vi.mock('@weasel-js/text', async (real) => ({
  ...(await real<typeof import('@weasel-js/text')>()),
  cachedPaintRuns: (
    laid: { family: string; decorate: boolean; quads?: Float32Array }, _runs: unknown, opts: { inkCells?: unknown },
  ) => {
    handed.inkCells.push(opts.inkCells);
    handed.group = {
      source: 'atlas', family: laid.family, weight: 400, style: 'normal', page: 0,
      fill: { paint: { kind: 'solid', color: '#000' } },
      quadData: laid.quads ?? new Float32Array([0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0]),
      synthetic: { bold: false, italic: false },
    };
    return { decorations: laid.decorate ? [{}] : [], groups: [handed.group] };
  },
}));
vi.mock('@weasel-js/font', async (real) => ({
  ...(await real<typeof import('@weasel-js/font')>()),
  glyphGeneration: () => handed.generation,
  ensureFontTexture: () => true,
  glyphFieldScale: () => [1, 1],
  outlineStatus: (family: string) => family === 'outlined' ? 'idle' : family === 'failed' ? 'failed' : null,
  textureCacheKey: (family: string) => `atlas:${family}`,
}));
vi.mock('../textLayout', () => ({
  laidOutText: (text: TextDrawCommand) => ({ laid: { lines: [], ...text.runs[0] }, dx: text.x, dy: text.y }),
}));

const { TextLayers } = await import('./textLayer');
const { noteTextRefill } = await import('../textBounds');

function countingGpu(maxBufferSize?: number) {
  const live = new Set<object>();
  const gpu = {
    limits: { maxBufferSize },
    createBuffer: (_kind: string, data: Float32Array) => { const b = { data: data.slice() }; live.add(b); return b; },
    deleteBuffer: (b: object) => live.delete(b),
    createGeometry: () => { const g = {}; live.add(g); return g; },
    deleteGeometry: (g: object) => live.delete(g),
  } as unknown as GpuDevice;
  return { gpu, live };
}

const text = (family: string, decorate = false) => ({
  kind: 'text', x: 0, y: 0, runs: [{ fontFamily: family, family, decorate }],
}) as unknown as TextDrawCommand;

describe('a text layer that falls back', () => {
  it('frees a span it uploaded before finding what its instances cannot carry', () => {
    const { gpu, live } = countingGpu();
    const layers = new TextLayers(gpu);
    // More faces than one span has atlas slots, so a span uploads before the last text.
    const texts = [...Array.from({ length: 20 }, (_, i) => text(`f${i}`)), text('last', true)];
    const layer = layers.layerFor({} as DrawContext, texts);
    expect(layer.fallback).toBe(true);
    expect(layer.spans).toHaveLength(0);
    layers.dispose();
    expect(live.size).toBe(0);
  });
});

describe('a text layer\'s texts', () => {
  it('each ink their own cells', () => {
    handed.inkCells.length = 0;
    const some = [[0, 1]] as const;
    new TextLayers(countingGpu().gpu).layerFor({} as DrawContext, [text('a'), { ...text('b'), inkCells: some }, text('c')]);
    expect(handed.inkCells).toEqual([undefined, some, undefined]);
  });
});

describe('text layers a tile bake builds', () => {
  it('are freed as the bake ends, while a layer a frame built stays', () => {
    const { gpu, live } = countingGpu();
    const layers = new TextLayers(gpu);
    const framed = [text('a')];
    layers.layerFor({} as DrawContext, framed);
    const held = live.size;
    layers.beginBake();
    layers.layerFor({} as DrawContext, framed);
    layers.layerFor({} as DrawContext, [text('b')]);
    expect(live.size).toBeGreaterThan(held);
    layers.endBake();
    expect(live.size).toBe(held);
  });
});

describe('a text layer\'s atlases', () => {
  it('keep naming the face they were built from after the paint cache recycles its group', () => {
    const { gpu } = countingGpu();
    const layers = new TextLayers(gpu);
    const layer = layers.layerFor({} as DrawContext, [text('a')]);
    Object.assign(handed.group!, { family: 'b', source: 'outline' });
    expect(layer.spans[0].atlases[0].group).toMatchObject({ family: 'a', source: 'atlas' });
  });
});

describe('text layers id frames build', () => {
  it('evicts previous picks before any color frame', () => {
    const { gpu, live } = countingGpu();
    const layers = new TextLayers(gpu);
    layers.layerFor({} as DrawContext, [text('first')]);
    layers.endIdFrame();
    const held = live.size;
    layers.layerFor({} as DrawContext, [text('second')]);
    layers.endIdFrame();
    expect(live.size).toBe(held);
  });

  it('keeps color-frame membership when a pick rebuilds a layer', () => {
    const { gpu } = countingGpu();
    const layers = new TextLayers(gpu);
    const ctx = {} as DrawContext;
    const texts = [text('shown')];
    const original = layers.layerFor(ctx, texts);
    layers.endFrame();
    handed.generation++;
    const rebuilt = layers.layerFor(ctx, texts);
    expect(rebuilt).not.toBe(original);
    layers.endIdFrame();
    layers.endIdFrame();
    expect(layers.layerFor(ctx, texts)).toBe(rebuilt);
  });

  it('are freed by the next id frame that does not draw them, while the last color frame\'s stay', () => {
    const { gpu, live } = countingGpu();
    const layers = new TextLayers(gpu);
    const shownTexts = [text('shown')];
    layers.layerFor({} as DrawContext, shownTexts);
    layers.endFrame();
    const shown = live.size;
    // An id frame drawing the shown layer leaves it the canvas's.
    layers.layerFor({} as DrawContext, shownTexts);
    layers.endIdFrame();
    for (let i = 0; i < 5; i++) {
      layers.layerFor({} as DrawContext, [text(`picked${i}`)]);
      layers.endIdFrame();
    }
    // The shown layer, and the last id frame's: a buffer and a geometry more.
    expect(live.size).toBe(shown + 2);
  });
});

describe('a text layer\'s area probes', () => {
  it('ask every size one group merges, not only its first glyph\'s', () => {
    const { gpu } = countingGpu();
    const layers = new TextLayers(gpu);
    // One paint's 36 px glyph, then its 7 px one: same face, page and paint, so one group.
    const quads = new Float32Array([0, 0, 36, 36, 0, 0, 0.1, 0.1, 30, 0, 0, 40, 0, 47, 7, 0, 0, 0.1, 0.1, 6, 40, 0]);
    const mixed = { kind: 'text', x: 0, y: 0, runs: [{ fontFamily: 'a', family: 'a', decorate: false, quads }] };
    const layer = layers.layerFor({} as DrawContext, [mixed as unknown as TextDrawCommand]);
    expect(layer.probes).toHaveLength(2);
    expect(layer.probes[0].axes[0]).toBeCloseTo(360, 3);
    expect(layer.probes[1].axes[0]).toBeCloseTo(70, 3);
  });
});

describe('a text layer\'s outline size', () => {
  it('counts an idle face for promotion and skips unavailable outlines', () => {
    const { gpu } = countingGpu();
    const layers = new TextLayers(gpu);
    const placed = (run: number, family: string) => ({ run, resolved: { resolved: { family, weight: 400, style: 'normal' } } });
    // A 64 px heading in an atlas-only face, and a 12 px caption in an outlined one, painted as one group.
    const lines = [{ glyphs: [placed(0, 'atlas-only'), placed(1, 'outlined'), placed(2, 'failed')] }];
    const runs = [{ fontFamily: 'outlined', family: 'outlined', fontSize: 64, lines }, { fontSize: 12 }, { fontSize: 56 }];
    const layer = layers.layerFor({} as DrawContext, [{ kind: 'text', x: 0, y: 0, runs } as unknown as TextDrawCommand]);
    expect(layer.outlineSize).toBe(12);
  });
});

describe('a text layer\'s spans', () => {
  it('measure a text far from the one before it from an origin of its own', () => {
    const { gpu } = countingGpu();
    const layers = new TextLayers(gpu);
    const at = (x: number) => ({ ...text('a'), x }) as TextDrawCommand;
    const layer = layers.layerFor({} as DrawContext, [at(1e9), at(1e9 + 50), at(0)]);
    expect(layer.spans.map((s) => s.origin)).toEqual([[1e9, 0], [0, 0]]);
  });

  it('hold each glyph\'s pen past what a float32 keeps so far from the origin', () => {
    const { gpu } = countingGpu();
    const layers = new TextLayers(gpu);
    const quads = new Float32Array([1, 2, 9, 14, 0, 0, 1, 1, 12, 0.5, 0]);
    const at = (y: number) => ({ kind: 'text', x: 0, y, runs: [{ fontFamily: 'a', family: 'a', decorate: false, quads }] }) as unknown as TextDrawCommand;
    const y = 60000.0123;
    const [span] = layers.layerFor({} as DrawContext, [at(0), at(y)]).spans;
    const glyph = Array.from((span.buffer as unknown as { data: Float32Array }).data.subarray(GLYPH_INSTANCE_FLOATS));
    expect(glyph.slice(0, 4)).toEqual([0.5, -10, 8.5, 2]);
    expect(glyph[9]).not.toBe(y + 12);
    expect(glyph[9] + glyph[19]).toBeCloseTo(y + 12, 8);
  });

describe('a text layer whose text is refilled in place', () => {
  it('uploads the new text, and falls back or stops as the new text needs', () => {
    const layers = new TextLayers(countingGpu().gpu);
    const texts = [text('a'), text('b')];
    const layer = () => layers.layerFor({} as DrawContext, texts);
    const refill = (family: string, decorate: boolean) => {
      Object.assign(texts[1].runs[0], { fontFamily: family, family, decorate });
      noteTextRefill(texts[1]);
    };
    const first = layer();
    expect(layer()).toBe(first);
    refill('c', false);
    expect(layer().spans[0].atlases.map((a) => a.id)).toEqual(['atlas:a', 'atlas:c']);
    refill('c', true);
    expect(layer().fallback).toBe(true);
    refill('c', false);
    expect(layer().fallback).toBe(false);
  });
});
});

it('evicts a text layer omitted by the next color frame even if a bake reused it', () => {
  const { gpu, live } = countingGpu();
  const layers = new TextLayers(gpu);
  const texts = [text('a')];
  const ctx = {} as DrawContext;
  layers.layerFor(ctx, texts);
  layers.endFrame();
  layers.beginBake();
  layers.layerFor(ctx, texts);
  layers.endBake();
  layers.endFrame();
  expect(live.size).toBe(2);
  layers.dispose();
  expect(live.size).toBe(0);
});

it('releases partial uploads when a later text span fails and can retry', () => {
  const { gpu, live } = countingGpu();
  const create = gpu.createGeometry;
  const make = vi.spyOn(gpu, 'createGeometry').mockImplementationOnce(create).mockImplementationOnce(() => {
    throw new Error('geometry allocation failed');
  });
  const layers = new TextLayers(gpu);
  const texts = Array.from({ length: 20 }, (_, i) => text(`f${i}`));
  expect(() => layers.layerFor({} as DrawContext, texts)).toThrow('geometry allocation failed');
  expect(live.size).toBe(2);
  make.mockRestore();
  expect(layers.layerFor({} as DrawContext, texts).spans.length).toBeGreaterThan(1);
  layers.dispose();
  expect(live.size).toBe(0);
});

it('splits a single glyph group at the device buffer limit', () => {
  const instanceBytes = GLYPH_INSTANCE_FLOATS * Float32Array.BYTES_PER_ELEMENT;
  const { gpu, live } = countingGpu(2 * instanceBytes);
  const layers = new TextLayers(gpu);
  try {
    const glyph = [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0];
    const quads = new Float32Array(Array.from({ length: 5 }, () => glyph).flat());
    const cmd = { ...text('a'), runs: [{ ...text('a').runs[0], family: 'a', quads }] };
    const layer = layers.layerFor({} as DrawContext, [cmd]);
    expect(layer.spans.map(({ count }) => count)).toEqual([2, 2, 1]);
    for (const { buffer, count } of layer.spans) {
      expect(buffer).toMatchObject({ data: { byteLength: count * instanceBytes } });
    }
  } finally {
    layers.dispose();
  }
  expect(live.size).toBe(0);
});

it('keeps a layer instanced when a run has a zero-width stroke', () => {
  const layers = new TextLayers(countingGpu().gpu);
  const cmd = text('a');
  const runs = [{ ...cmd.runs[0], stroke: { width: 0, paint: { color: '#fff' } } }];
  try {
    expect(layers.layerFor({} as DrawContext, [{ ...cmd, runs }]).spans).toHaveLength(1);
  } finally {
    layers.dispose();
  }
});
