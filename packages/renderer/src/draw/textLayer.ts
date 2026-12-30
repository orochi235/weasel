import { allocateBuffers } from '../gpu/allocateBuffers';
import {
  cachedPaintRuns, glyphTurn, QUAD_STRIDE, SYNTHETIC_ITALIC_RADIANS, textEngineGeneration,
  type LaidOutGroup, type LaidOutRuns, type PaintRunsOptions,
} from '@weasel-js/text';
import {
  dynamicPageTextureId, ensureFontTexture, glyphFieldScale, glyphGeneration, glyphNeedsArea, hasFontOutlines,
  syncDynamicPageTexture, textureCacheKey, GLYPH_MODE_MSDF, GLYPH_MODE_R8,
  type GlyphPxPerUv,
} from '@weasel-js/font';
import { isSolidPaint, parseColor } from '@weasel-js/paint';
import type { TextDrawCommand, TextLayerDrawCommand } from '../DrawCommand';
import type { GpuBuffer, GpuDevice, GpuGeometry } from '../gpu/types';
import { BATCH_TEXTURE_SLOTS, RAMP_SLOT, packSlot } from '../shaders/batchFill';
import { GLYPH_BOLD_FLAG, GLYPH_INSTANCE_FLOATS, GLYPH_LAYER_LOCATIONS as L } from '../shaders/glyphLayer';
import { glyphUvAxes, screenUvAxes } from '../glyphCorners';
import { latestTextRefillIn } from '../textBounds';
import { laidOutText } from '../textLayout';
import { deviceScaleOf, type DrawContext } from './drawContext';
import { drawText, glyphPaintKindOf, OUTLINE_MIN_SCREEN_PX } from './text';
import { flushForOwnDraw } from './clip';
import { drawTriangles } from './drawTriangles';
import { modelScale } from './modelScale';
import { clipTest } from './stencil';
import { setColorUniform, setProjAndModel } from './uniforms';
import { sameUvAxes, sameUvMapping } from './glyphArea';
import { uploadBatchMatrices } from './batchMatrices';

/** Slots a draw can give atlases: slot 0 is the white texel and the last the ramp atlas. */
const ATLAS_SLOTS = RAMP_SLOT - 1;

/** An atlas a draw samples, at slot `index + 1`. */
interface AtlasUse {
  readonly id: string;
  readonly fieldScale: readonly [number, number];
  readonly group: Pick<LaidOutGroup, 'source' | 'page' | 'family' | 'weight' | 'style'>;
}

/** One instanced draw: the glyphs between two changes of atlas set or of origin. */
interface Span {
  /** Where its instances are measured from: the first text it holds. */
  readonly origin: readonly [number, number];
  readonly buffer: GpuBuffer<'vertex'>;
  readonly geometry: GpuGeometry;
  readonly count: number;
  readonly atlases: readonly AtlasUse[];
}

/** What decides whether a group's glyphs take area coverage: `glyphNeedsArea`'s
 *  inputs, less the transform. */
interface AreaProbe {
  readonly fieldScale: readonly [number, number];
  /** Layer units a unit of texture coordinate moves, `glyphUvAxes`. */
  readonly axes: GlyphPxPerUv;
}

/** A layer as uploaded. */
interface Layer {
  generation: string;
  /** The latest in-place refill of its texts. */
  refill: number;
  /** Some glyph's texture was not ready, so the next frame builds it again. */
  complete: boolean;
  /** Something in it the instances cannot carry: every frame draws it text by text. */
  fallback: boolean;
  spans: Span[];
  probes: AreaProbe[];
  /** The largest size a run in a face with outlines is set at; `-Infinity` for none. */
  outlineSize: number;
  touched: number;
  /** The `serial` of the last color frame that drew it; -1 for none. */
}

/** No outline tier: the layer draws from atlases, and stands aside where the tier would take a glyph. */
const NO_OUTLINES: PaintRunsOptions = { outlineMinSize: undefined };

/** How far a text may sit from its span's origin, in layer units. A glyph carries what its pen's float32 rounds off,
 *  so this bounds only how coarse the `u_origin` a draw subtracts can be, 1/128 of a unit here: the draw's own
 *  translation makes that up, and stays a few pixels at any zoom. */
const SPAN_REACH = 65536;

const generationNow = (): string => `${glyphGeneration()}:${textEngineGeneration()}`;

/**
 * The text layers a context holds, by the `texts` array each was drawn from.
 * Each holds one instance buffer a span; the corner buffer and the quad's
 * indices are shared.
 */
export class TextLayers {
  private readonly layers = new Map<readonly TextDrawCommand[], Layer>();
  private corners: GpuBuffer<'vertex'> | null = null;
  private indices: GpuBuffer<'index'> | null = null;
  private serial = 0;
  private readonly colorTexts = new Set<readonly TextDrawCommand[]>();
  /** The arrays a tile bake under way built layers for, freed as it ends; null outside a bake. */
  private bakeBuilt: Set<readonly TextDrawCommand[]> | null = null;

  constructor(private readonly gpu: GpuDevice) {}

  /** `texts` uploaded, built again if a glyph it shows has changed since, or one was refilled in place. */
  layerFor(ctx: DrawContext, texts: readonly TextDrawCommand[]): Layer {
    const generation = generationNow(), refill = latestTextRefillIn(texts);
    let layer = this.layers.get(texts);
    if (layer !== undefined && (layer.generation !== generation || layer.refill !== refill || !layer.complete)) {
      this.free(layer);
      this.layers.delete(texts);
      layer = undefined;
    }
    if (layer === undefined) {
      layer = this.build(ctx, texts, generation, refill);
      this.layers.set(texts, layer);
      this.bakeBuilt?.add(texts);
    }
    if (this.bakeBuilt === null) layer.touched = this.serial;
    return layer;
  }

  /** Free every layer no frame drew since the last call. */
  endFrame(): void {
    this.colorTexts.clear();
    for (const [texts, layer] of this.layers) {
      if (layer.touched !== this.serial) this.drop(texts, layer);
      else this.colorTexts.add(texts);
    }
    this.serial++;
  }

  /** End an id frame: free every layer neither it nor the last color frame drew. */
  endIdFrame(): void {
    for (const [texts, layer] of this.layers) {
      if (layer.touched !== this.serial && !this.colorTexts.has(texts)) this.drop(texts, layer);
    }
    this.serial++;
  }

  private drop(texts: readonly TextDrawCommand[], layer: Layer): void {
    this.free(layer);
    this.layers.delete(texts);
    this.colorTexts.delete(texts);
  }

  /** Open a tile bake: a bake draws between frames, and what it builds no frame's `endFrame` would see go unused. */
  beginBake(): void {
    this.bakeBuilt = new Set();
  }

  /** End a tile bake, freeing the layers it built. */
  endBake(): void {
    for (const texts of this.bakeBuilt ?? []) {
      const layer = this.layers.get(texts);
      if (layer) this.drop(texts, layer);
    }
    this.bakeBuilt = null;
  }

  dispose(): void {
    for (const layer of this.layers.values()) this.free(layer);
    this.layers.clear();
    this.colorTexts.clear();
    if (this.corners) this.gpu.deleteBuffer(this.corners);
    if (this.indices) this.gpu.deleteBuffer(this.indices);
    this.corners = this.indices = null;
  }

  /** Forget what a lost context took with it. */
  abandon(): void {
    this.layers.clear();
    this.colorTexts.clear();
    this.corners = this.indices = null;
  }

  private free(layer: Layer): void {
    for (const s of layer.spans) {
      this.gpu.deleteGeometry(s.geometry);
      this.gpu.deleteBuffer(s.buffer);
    }
    layer.spans = [];
  }

  /** `layer` drawn text by text, with nothing it uploaded so far kept. */
  private fallBack(layer: Layer): Layer {
    this.free(layer);
    layer.fallback = true;
    return layer;
  }

  private build(ctx: DrawContext, texts: readonly TextDrawCommand[], generation: string, refill: number): Layer {
    const layer: Layer = {
      generation, refill, complete: true, fallback: false,
      spans: [], probes: [], outlineSize: -Infinity, touched: -1,
    };
    try {
      return this.buildSpans(ctx, texts, layer);
    } catch (error) {
      this.free(layer);
      throw error;
    }
  }

  private buildSpans(ctx: DrawContext, texts: readonly TextDrawCommand[], layer: Layer): Layer {
    const maxInstances = Math.floor((this.gpu.limits.maxBufferSize ?? Infinity) / (GLYPH_INSTANCE_FLOATS * 4));
    if (maxInstances < 1) return this.fallBack(layer);
    const out = new InstanceWriter();
    let atlases: AtlasUse[] = [];
    let origin: readonly [number, number] | null = null;
    const close = () => {
      if (out.count > 0) layer.spans.push(this.upload(out, atlases, origin!));
      out.count = 0;
      atlases = [];
    };
    for (const text of texts) {
      if (text.runs.some((r) => r.stroke !== undefined)) return this.fallBack(layer);
      if (origin === null || Math.abs(text.x - origin[0]) > SPAN_REACH || Math.abs(text.y - origin[1]) > SPAN_REACH) {
        close();
        origin = [text.x, text.y];
      }
      const { laid, dx, dy } = laidOutText(text);
      layer.outlineSize = Math.max(layer.outlineSize, outlineSizeOf(laid, text.runs));
      const { groups, decorations } = cachedPaintRuns(
        laid, text.runs, text.inkCells ? { ...NO_OUTLINES, inkCells: text.inkCells } : NO_OUTLINES, 'read',
      );
      if (decorations.length > 0) return this.fallBack(layer);
      for (const group of groups) {
        if (group.source === 'outline' || group.source === 'color') return this.fallBack(layer);
        const fill = group.fill?.paint;
        if (fill === undefined) continue;
        if (glyphPaintKindOf(fill) !== null) return this.fallBack(layer);
        if (!textureReady(ctx, group)) {
          layer.complete = false;
          continue;
        }
        if (group.quadData.length === 0) continue;
        const canvas = group.source === 'canvas';
        const fieldScale = glyphFieldScale(canvas ? 'canvas' : 'atlas', group.family, group.weight, group.style);
        if (!fieldScale) continue;
        const id = canvas ? dynamicPageTextureId(group.page) : textureCacheKey(group.family, group.weight, group.style);
        let slot = atlases.findIndex((a) => a.id === id);
        if (slot < 0 && atlases.length === ATLAS_SLOTS) close();
        const { source, page, family, weight, style } = group;
        const atlas = slot < 0 ? { id, fieldScale, group: { source, page, family, weight, style } } : atlases[slot];
        if (slot < 0) slot = atlases.push(atlas) - 1;
        const tanItalic = group.synthetic.italic ? Math.tan(SYNTHETIC_ITALIC_RADIANS) : 0;
        addProbes(layer.probes, fieldScale, group.quadData, tanItalic);
        const color = parseColor(isSolidPaint(fill) ? fill.color : '#000');
        const opacity = isSolidPaint(fill) ? fill.opacity ?? 1 : 1;
        const quads = group.quadData;
        for (let start = 0; start < quads.length;) {
          if (out.count === maxInstances) {
            close();
            slot = atlases.push(atlas) - 1;
          }
          const end = Math.min(quads.length, start + (maxInstances - out.count) * QUAD_STRIDE);
          out.group(
            quads, start, end, dx - origin[0], dy - origin[1],
            color[0], color[1], color[2], color[3] * opacity,
            packSlot(slot + 1, canvas ? GLYPH_MODE_R8 : GLYPH_MODE_MSDF) + (group.synthetic.bold ? GLYPH_BOLD_FLAG : 0),
            tanItalic,
          );
          start = end;
        }
      }
    }
    close();
    return layer;
  }

  private upload(out: InstanceWriter, atlases: AtlasUse[], origin: readonly [number, number]): Span {
    const gpu = this.gpu;
    this.corners ??= gpu.createBuffer('vertex', new Float32Array([0, 1, 2, 3]), 'static');
    this.indices ??= gpu.createBuffer('index', new Uint16Array([0, 1, 2, 0, 2, 3]), 'static');
    const { corners, indices } = this;
    return allocateBuffers(gpu, (allocate) => {
      const buffer = allocate('vertex', out.data.subarray(0, out.count * GLYPH_INSTANCE_FLOATS), 'static');
      const vec4 = (location: number, at: number) => ({ location, components: 4 as const, offset: at * 16 });
      const geometry = gpu.createGeometry({
        vertexBuffers: [
          { buffer: corners, stride: 4, attributes: [{ location: L.a_corner, components: 1, offset: 0 }] },
          {
            buffer, stride: GLYPH_INSTANCE_FLOATS * 4, step: 'instance',
            attributes: [vec4(L.a_rect, 0), vec4(L.a_uvRect, 1), vec4(L.a_pen, 2), vec4(L.a_color, 3), vec4(L.a_glyph, 4)],
          },
        ],
        indexBuffer: indices, indexFormat: 'uint16',
      });
      return { origin, buffer, geometry, count: out.count, atlases };
    });
  }
}

/** The largest size of a run with a glyph placed in a face with outlines, which `drawText` would promote at that size;
 *  `-Infinity` for none. */
function outlineSizeOf(laid: LaidOutRuns, runs: TextDrawCommand['runs']): number {
  let size = -Infinity;
  for (const line of laid.lines) {
    for (const g of line.glyphs) {
      const fontSize = runs[g.run]?.fontSize;
      if (fontSize === undefined || fontSize <= size) continue;
      const { family, weight, style } = g.resolved.resolved;
      if (hasFontOutlines(family, weight, style)) size = fontSize;
    }
  }
  return size;
}

function textureReady(ctx: DrawContext, group: AtlasUse['group']): boolean {
  return group.source === 'canvas'
    ? syncDynamicPageTexture(ctx.textureCache, group.page)
    : ensureFontTexture(group.family, group.weight, group.style, ctx.textureCache);
}

/** Record how a group's glyphs map texture to layer, once a mapping: a group merges runs of one paint whatever their
 *  sizes, so each quad mapped otherwise than the one before it is asked. */
function addProbes(probes: AreaProbe[], fieldScale: readonly [number, number], quads: ArrayLike<number>, tanItalic: number): void {
  for (let at = 0; at < quads.length; at += QUAD_STRIDE) {
    if (at > 0 && sameUvMapping(quads, at, at - QUAD_STRIDE)) continue;
    const axes = glyphUvAxes(quads, at, tanItalic);
    const known = probes.some((p) => p.fieldScale[0] === fieldScale[0] && p.fieldScale[1] === fieldScale[1] && sameUvAxes(p.axes, axes));
    if (!known) probes.push({ fieldScale, axes });
  }
}

/** A growing buffer of glyph instances (`shaders/glyphLayer.ts`). */
class InstanceWriter {
  data = new Float32Array(GLYPH_INSTANCE_FLOATS * 256);
  count = 0;

  group(
    quads: ArrayLike<number>, start: number, end: number, ox: number, oy: number, r: number, g: number, b: number, a: number,
    packed: number, tanItalic: number,
  ): void {
    const n = (end - start) / QUAD_STRIDE;
    this.reserve(this.count + n);
    let i = this.count * GLYPH_INSTANCE_FLOATS;
    const d = this.data;
    for (let at = start; at < end; at += QUAD_STRIDE) {
      const [cos, sin] = glyphTurn(quads[at + 10]);
      const baseline = quads[at + 8], pen = quads[at + 9];
      const x = pen + ox, y = baseline + oy;
      const nearX = Math.fround(x), nearY = Math.fround(y);
      d[i] = quads[at] - pen; d[i + 1] = quads[at + 1] - baseline; d[i + 2] = quads[at + 2] - pen; d[i + 3] = quads[at + 3] - baseline;
      d[i + 4] = quads[at + 4]; d[i + 5] = quads[at + 5]; d[i + 6] = quads[at + 6]; d[i + 7] = quads[at + 7];
      d[i + 8] = nearX; d[i + 9] = nearY; d[i + 10] = cos; d[i + 11] = sin;
      d[i + 12] = r; d[i + 13] = g; d[i + 14] = b; d[i + 15] = a;
      d[i + 16] = packed; d[i + 17] = tanItalic; d[i + 18] = x - nearX; d[i + 19] = y - nearY;
      i += GLYPH_INSTANCE_FLOATS;
    }
    this.count += n;
  }

  private reserve(instances: number): void {
    if (instances * GLYPH_INSTANCE_FLOATS <= this.data.length) return;
    let size = this.data.length;
    while (size < instances * GLYPH_INSTANCE_FLOATS) size *= 2;
    const grown = new Float32Array(size);
    grown.set(this.data.subarray(0, this.count * GLYPH_INSTANCE_FLOATS));
    this.data = grown;
  }
}

/** `u_fieldScale` for a span; slots it gives no atlas keep whatever a previous draw wrote, which nothing reads. */
const FIELD_SCALES = new Float32Array(2 * BATCH_TEXTURE_SLOTS);
const MODEL = new Float64Array(9);

export function drawTextLayer(ctx: DrawContext, cmd: TextLayerDrawCommand): void {
  const layers = ctx.textLayers;
  if (layers === undefined || ctx.glyphLayerProgram === undefined || !drawLayer(ctx, layers.layerFor(ctx, cmd.texts))) {
    for (const text of cmd.texts) drawText(ctx, text);
  }
}

/** Draw `layer`, or say it cannot be drawn this frame. */
function drawLayer(ctx: DrawContext, layer: Layer): boolean {
  if (layer.fallback) return false;
  const m = ctx.state.transform;
  const minScreen = ctx.textOutlineMinScreenSize ?? OUTLINE_MIN_SCREEN_PX;
  if (Number.isFinite(minScreen) && layer.outlineSize >= minScreen / modelScale(m)) return false;
  for (const span of layer.spans) {
    for (const a of span.atlases) if (!textureReady(ctx, a.group)) return false;
  }
  if (layer.spans.length === 0) return true;

  const scale = deviceScaleOf(ctx);
  const area = layer.probes.some((p) => glyphNeedsArea(p.fieldScale, screenUvAxes(m, scale, p.axes)));
  flushForOwnDraw(ctx);
  const prog = ctx.glyphLayerProgram!(area);
  MODEL.set(m);
  setColorUniform(ctx, prog, 1, 1, 1, 1);
  uploadBatchMatrices(ctx, prog, [{ colorMatrix: ctx.state.colorMatrix, alpha: ctx.state.alpha }]);
  prog.set2f('u_devicePx', scale.x, scale.y);
  const stencil = clipTest(ctx.clipDepth);
  for (const span of layer.spans) {
    const [ox, oy] = span.origin;
    MODEL[6] = m[0] * ox + m[3] * oy + m[6];
    MODEL[7] = m[1] * ox + m[4] * oy + m[7];
    setProjAndModel(ctx, prog, MODEL);
    prog.setTexture('u_samplers', ctx.whiteTexture, 0);
    for (let s = 1; s < BATCH_TEXTURE_SLOTS; s++) {
      const a = span.atlases[s - 1];
      prog.setTexture('u_samplers', a ? ctx.textureCache.texture(a.id) : null, s);
      if (a) { FIELD_SCALES[2 * s] = a.fieldScale[0]; FIELD_SCALES[2 * s + 1] = a.fieldScale[1]; }
    }
    prog.set('u_fieldScale', 'vec2', FIELD_SCALES);
    drawTriangles(ctx, prog, span.geometry, 6, { stencil, instances: span.count });
  }
  return true;
}
