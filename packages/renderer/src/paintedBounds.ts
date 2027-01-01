import { faceGeneration } from '@weasel-js/font';
import { textEngineGeneration } from '@weasel-js/text';
import { refreshTextForLayout } from './textLayout';
import { createPart } from '@weasel-js/registry';
import { expandedGlsl, stripComments } from './shaders/glslSource';
import { type Path, mat3, PATH_M, resolveCorners, type GlMat3, type Rect } from '@weasel-js/geom';
import { DEFAULT_MITER_LIMIT, hasMarker, resolveScreenLength, type CommandStroke, type Paint, type Stroke } from '@weasel-js/paint';
import { drawnPxAt, markerGeneration, markerOf, markerReach, widestStrokeWidth, widthHasInk } from '@weasel-js/stroke';
import {
  SPRITE_STRIDE, type DrawCommand, type ImageDrawCommand, type PathDrawCommand, type ShaderDrawCommand,
  type SpritesDrawCommand,
  type TileDrawCommand,
} from './DrawCommand';
import { isOwnComposite, leavesUncovered } from './effects/compositeOp';
import { effectsReach } from './effects/types';
import { declaresEntryPoints } from './gpu/webgpu/wgsl/customPrelude';
import { fragmentReadsPosition } from './gpu/webgpu/wgslEntries';
import { stripWgslComments } from './gpu/webgpu/wgslLexical';
import { declaredPrograms } from './shaders/kindPrograms';
import { programSourceOf, type ProgramSourceLookup } from './shaders/programSources';
import { authoredPaintWgsl, getProgramSource, programSourceRegistry, type ProgramSource, type ShaderSource } from './shaders/registerProgram';
import { latestTextRefillIn, textBox, textLayerBox } from './textBounds';
import { paintDrawKindRegistry } from './paintKinds';
import { scaleXOf, scaleYOf, type DeviceScale } from './deviceScale';

/** An axis-aligned box in screen space, CSS pixels. */
export interface ScreenBox { minX: number; minY: number; maxX: number; maxY: number }

/** Finds the source to bound a shader draw by, given its program id; `getProgramSource` unless a caller passes its own. */
export type ProgramLookup = typeof getProgramSource;

const EMPTY: ScreenBox = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
const ANYWHERE: ScreenBox = { minX: -Infinity, minY: -Infinity, maxX: Infinity, maxY: Infinity };

/** `scale` is device pixels to the unit of the space `m` maps into, which an effect's reach is measured in. */
export function listBox(cmds: readonly DrawCommand[], m: GlMat3, scale: DeviceScale, lookup: ProgramLookup = getProgramSource): ScreenBox {
  let acc = EMPTY;
  for (const cmd of cmds) {
    acc = union(acc, commandBox(cmd, m, scale, lookup));
    if (acc === ANYWHERE) break;
  }
  return acc;
}

/**
 * The box everything `cmds` can paint fits in, in the space they are drawn in, or null where they paint
 * nothing or nothing bounds them, as under a custom vertex shader. A `{ px }` length is read at scale 1. No renderer is
 * asked, so a custom shader is bounded by its registered source, even where one still draws the source before it.
 */
export function commandsBox(cmds: readonly DrawCommand[]): Rect | null {
  const b = listBox(cmds, mat3.identity(), 1);
  const box = { x: b.minX, y: b.minY, width: b.maxX - b.minX, height: b.maxY - b.minY };
  return Object.values(box).every(Number.isFinite) ? box : null;
}

export function commandBox(cmd: DrawCommand, m: GlMat3, scale: DeviceScale, lookup: ProgramLookup = getProgramSource): ScreenBox {
  switch (cmd.kind) {
    case 'group': {
      const inner = cmd.transform ? mat3.multiply(m, cmd.transform) : m;
      let box = cmd.composite !== undefined && isOwnComposite(cmd.composite) && !leavesUncovered(cmd.composite)
        ? ANYWHERE
        : listBox(cmd.children, inner, scale, lookup);
      const hasEffects = !!cmd.effects?.length;
      if (hasEffects) {
        const reach = effectsReach(cmd.effects!);
        box = grown(box, reach / scaleXOf(scale), reach / scaleYOf(scale));
      }
      if (box !== EMPTY && box !== ANYWHERE && (hasEffects || cmd.isolate || isOwnComposite(cmd.composite))) {
        const sx = scaleXOf(scale), sy = scaleYOf(scale);
        box = {
          minX: Math.floor(box.minX * sx) / sx, minY: Math.floor(box.minY * sy) / sy,
          maxX: Math.ceil(box.maxX * sx) / sx, maxY: Math.ceil(box.maxY * sy) / sy,
        };
      }
      return cmd.clip ? clipped(box, pathBox(cmd.clip, undefined, inner)) : box;
    }
    case 'path':
    case 'image':
    case 'tile':
    case 'sprites':
      return paintedBox(cmd, m) ?? ANYWHERE;
    case 'text':
      return textBox(cmd, m) ?? EMPTY;
    case 'text-layer':
      return textLayerBox(cmd, m) ?? EMPTY;
    case 'shader':
      return shaderBox(cmd, lookup) ?? ANYWHERE;
  }
}

/**
 * A custom shader's `bounds`, which the kit's vertex shader draws its quad
 * over in CSS pixels whatever the transform. `null` for a program with its own
 * vertex shader in either language, which can put geometry anywhere, and for
 * one reading the fragment's position without the frag origin: it would read
 * the wrong pixel in a surface that does not start at the drawing buffer's
 * corner. Both languages answer, since either backend may draw it.
 */
function shaderBox(cmd: ShaderDrawCommand, lookup: ProgramLookup): ScreenBox | null {
  const src = lookup(cmd.program.id);
  if (!src || programHasOwnVertex(src) || programReadsRawPosition(src)) return null;
  const { x, y, width: w, height: h } = cmd.bounds;
  return { minX: Math.min(x, x + w), minY: Math.min(y, y + h), maxX: Math.max(x, x + w), maxY: Math.max(y, y + h) };
}

/** Asked of every shader command each frame, and reading the source is a parse. */
const isWholeModule = createPart((wgsl: ShaderSource) => declaresEntryPoints(wgsl.frag));

export function programHasOwnVertex(src: ProgramSource): boolean {
  return src.glsl?.vert !== undefined || src.wgsl?.vert !== undefined
    || (src.wgsl !== undefined && isWholeModule(src.wgsl));
}

/** An unrecognized read must stay in the original buffer's coordinate system. */
function readsRawPosition(code: string, position: RegExp, correction: RegExp, anyPosition: boolean): boolean {
  const member = /^\s*\.\s*([a-zA-Z_][\w]*)/;
  for (const read of code.matchAll(position)) {
    if (/^[)\]]/.test(read[0])) return true;
    const tail = code.slice(read.index + read[0].length);
    const swizzle = member.exec(tail);
    const axes = swizzle?.[1] ?? '';
    if (/^(?:[zw]+|[ba]+|[pq]+)$/.test(axes)) continue;
    if (anyPosition || !/^(?:xy|x|y)$/.test(axes)) return true;
    const offset = correction.exec(tail.slice(swizzle![0].length));
    if (!offset || (axes === 'xy' ? offset[3] !== undefined : offset[3] !== axes)) return true;
    const before = code.slice(0, read.index).trimEnd();
    if (!plainPositionOperand(before, offset[1])) return true;
    const opened = parenCount(offset[2]);
    if (opened > parenCount(offset[4])) return true;
    const rest = tail.slice(swizzle![0].length + offset[0].length);
    if (opened === parenCount(offset[4]) && /^\s*[.\[*/%]/.test(rest)) return true;
  }
  return false;
}

function parenCount(text: string): number {
  return text.replace(/\s/g, '').length;
}

function plainPositionOperand(before: string, closing: string): boolean {
  let prefix = before;
  for (let i = parenCount(closing); i > 0; i--) {
    if (!prefix.endsWith('(')) return false;
    prefix = prefix.slice(0, -1).trimEnd();
    if (/[\w\u0080-\uffff.)\]]$/.test(prefix) && !/\breturn$/.test(prefix)) return false;
  }
  return !/[*/%+!~.\-]$/.test(prefix);
}

const glslCorrection = /^\s*((?:\)\s*)*)-\s*((?:\(\s*)*)u_fragOrigin\b(?:\s*\.\s*([xy])\b)?\s*((?:\)\s*)*)/;
const wgslCorrection = /^\s*((?:\)\s*)*)-\s*((?:\(\s*)*)kit\s*\.\s*fragOrigin\b(?:\s*\.\s*([xy])\b)?\s*((?:\)\s*)*)/;

/** Judged on what the compiler sees, after the preprocessor: a macro can hide a scale or an operator beside a read,
 *  or stand for `u_fragOrigin` itself. A source whose expansion is not exact for the position reads it raw. */
function glslRawFragPosition(glsl: ShaderSource, anyPosition: boolean): boolean {
  if (!/\bgl_FragCoord\b/.test(stripComments(glsl.frag))) return false;
  const frag = expandedGlsl(glsl.frag);
  if (frag === null) return true;
  const code = frag.replace(/\buniform\b[^;]*;/g, ' ');
  return readsRawPosition(code, /\bgl_FragCoord\b/g, glslCorrection, anyPosition);
}

/** A fragment reads its position as `.position` of the `Varyings` it is handed. */
const wgslRaw = createPart((wgsl: ShaderSource) => readsWgslPosition(wgsl, false));
const wgslAny = createPart((wgsl: ShaderSource) => readsWgslPosition(wgsl, true));

function wgslRawFragPosition(wgsl: ShaderSource, anyPosition: boolean): boolean {
  return anyPosition ? wgslAny(wgsl) : wgslRaw(wgsl);
}

function readsWgslPosition(wgsl: ShaderSource, anyPosition: boolean): boolean {
  const source = authoredPaintWgsl.get(wgsl) ?? wgsl;
  if (!source.frag.includes('position')) return false;
  if (declaresEntryPoints(source.frag)) return fragmentReadsPosition(source.frag);
  return readsRawPosition(stripWgslComments(source.frag), /(?:(?<![\w\u0080-\uffff])[\w\u0080-\uffff]+|[)\]])\s*\.\s*position\b/g, wgslCorrection, anyPosition);
}

function programReadsRawPosition(src: ProgramSource | null, language?: 'glsl' | 'wgsl', anyPosition = false): boolean {
  return !!src && ((language !== 'wgsl' && !!src.glsl && glslRawFragPosition(src.glsl, anyPosition))
    || (language !== 'glsl' && !!src.wgsl && wgslRawFragPosition(src.wgsl, anyPosition)));
}

/**
 * Whether a paint of a registered kind reads its fragment position raw, judged from what the kind declares: each of its
 * `programs` and each id its `registeredPrograms` lists, read through `lookup` so a replacement still on trial is judged
 * by the program actually drawn. A listed id with no source reads raw.
 */
export function paintReadsRawPosition(
  paint: Paint | undefined, language?: 'glsl' | 'wgsl', lookup: ProgramSourceLookup = programSourceOf, anyPosition = false,
): boolean {
  if (!paint?.kind) return false;
  const kind = paintDrawKindRegistry.get(paint.kind);
  if (!kind) return false;
  for (const { key, source } of declaredPrograms(kind).values()) {
    if (programReadsRawPosition(lookup(key) ?? source, language, anyPosition)) return true;
  }
  return (kind.registeredPrograms ?? []).some((id) => {
    const src = lookup(id);
    return !src || programReadsRawPosition(src, language, anyPosition);
  });
}

function markerReadsRawPosition(stroke: CommandStroke | undefined, lookup: ProgramSourceLookup, anyPosition: boolean): boolean {
  const raw = (paint: Paint | string | undefined): boolean =>
    typeof paint !== 'string' && paintReadsRawPosition(paint, undefined, lookup, anyPosition);
  return [stroke?.markerStart, stroke?.markerMid, stroke?.markerEnd].some((ref) => {
    const marker = markerOf(ref);
    return raw(marker?.fill) || (!!marker?.outline && raw(marker.outline.paint));
  });
}

function commandPaintReadsRawPosition(cmd: DrawCommand, lookup: ProgramSourceLookup, anyPosition: boolean): boolean {
  const raw = (paint: Paint | undefined) => paintReadsRawPosition(paint, undefined, lookup, anyPosition);
  switch (cmd.kind) {
    case 'path':
      return raw(cmd.fill?.paint) || raw(cmd.stroke?.paint) || markerReadsRawPosition(cmd.stroke, lookup, anyPosition);
    case 'text':
      refreshTextForLayout(cmd);
      return cmd.runs.some((run) => raw(run.fill?.paint) || raw(run.stroke?.paint));
    case 'text-layer':
      return cmd.texts.some((text) => commandPaintReadsRawPosition(text, lookup, anyPosition));
    default:
      return false;
  }
}

/** Program sources' verdicts, by children array, with the registry version they were reached under. */
interface FragmentMemo {
  holds: boolean; version: number; epoch: number; kinds: number; markers: number; refill: number;
  faces: number; engine: number;
}

type FragmentMemos = WeakMap<readonly DrawCommand[], FragmentMemo>;

/** A lookup's verdicts, kept apart by which reads of the position count. */
const fragMemosOf = createPart((_lookup: ProgramSourceLookup): { raw: FragmentMemos; any: FragmentMemos } =>
  ({ raw: new WeakMap(), any: new WeakMap() }));

/**
 * Whether a custom shader in `cmds`, at any depth, reads its fragment's position without the frag origin, in either
 * language: it counts from the corner of the buffer it lands in, so it draws right only in a buffer that starts at the
 * drawing buffer's corner and holds it whole.
 */
export function holdsRawFragShader(
  cmds: readonly DrawCommand[], lookup: ProgramSourceLookup = programSourceOf, epoch = 0, anyPosition = false,
): boolean {
  const memo = fragMemosOf(lookup)[anyPosition ? 'any' : 'raw'];
  const version = programSourceRegistry.getVersion();
  const kinds = paintDrawKindRegistry.getVersion();
  const markers = markerGeneration();
  const refill = latestTextRefillIn(cmds);
  const faces = faceGeneration(), engine = textEngineGeneration();
  const known = memo.get(cmds);
  if (known?.version === version && known.epoch === epoch && known.kinds === kinds
      && known.markers === markers && known.refill === refill && known.faces === faces && known.engine === engine) return known.holds;
  const holds = cmds.some((cmd) => {
    if (cmd.kind === 'group') return holdsRawFragShader(cmd.children, lookup, epoch, anyPosition);
    if (cmd.kind === 'shader') return programReadsRawPosition(lookup(cmd.program.id), undefined, anyPosition);
    return commandPaintReadsRawPosition(cmd, lookup, anyPosition);
  });
  memo.set(cmds, { holds, version, epoch, kinds, markers, refill, faces, engine });
  return holds;
}

/** An effect of unknown reach paints the whole buffer, so even a group that draws nothing is bounded by its clips alone. */
function grown(box: ScreenBox, byX: number, byY: number): ScreenBox {
  if (!Number.isFinite(byX) || !Number.isFinite(byY)) return ANYWHERE;
  if (box === EMPTY || box === ANYWHERE || (byX === 0 && byY === 0)) return box;
  return { minX: box.minX - byX, minY: box.minY - byY, maxX: box.maxX + byX, maxY: box.maxY + byY };
}

function union(a: ScreenBox, b: ScreenBox): ScreenBox {
  if (a === EMPTY || b === ANYWHERE) return b;
  if (b === EMPTY || a === ANYWHERE) return a;
  return {
    minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY),
  };
}

export function clipped(a: ScreenBox, clip: ScreenBox | null): ScreenBox {
  if (!clip || a === EMPTY) return a;
  const box = {
    minX: Math.max(a.minX, clip.minX), minY: Math.max(a.minY, clip.minY),
    maxX: Math.min(a.maxX, clip.maxX), maxY: Math.min(a.maxY, clip.maxY),
  };
  return box.minX > box.maxX || box.minY > box.maxY ? EMPTY : box;
}

/**
 * A screen-space box enclosing every pixel a path, image or sprites command
 * can paint under `m`, slack left out: the bound culling tests. Empty
 * (infinite edges, min past max) for geometry with no points. `null` where
 * there is nothing to bound by, which a caller must read as anywhere.
 */
export function paintedBox(
  cmd: PathDrawCommand | ImageDrawCommand | TileDrawCommand | SpritesDrawCommand, m: GlMat3,
): ScreenBox | null {
  switch (cmd.kind) {
    case 'path': {
      const stroke = cmd.stroke && (cmd.stroke.paint || hasMarker(cmd.stroke)) &&
        widthHasInk(resolveScreenLength(cmd.stroke.width ?? 1, 1)) ? cmd.stroke : undefined;
      return cmd.fill?.paint || stroke ? pathBox(cmd.path, stroke, m) : EMPTY;
    }
    case 'tile':
    case 'image': return screenBox(cmd.x, cmd.y, cmd.x + cmd.width, cmd.y + cmd.height, m);
    case 'sprites': return spritesBox(cmd.sprites, m);
  }
}

/** The screen-space box of `path` under `m`, grown by how far `stroke` can
 *  reach past it. */
export function pathBox(path: Path, stroke: Stroke | undefined, m: GlMat3): ScreenBox | null {
  let minX: number, minY: number, maxX: number, maxY: number;
  if (path.kind === 'rect') {
    minX = Math.min(path.x, path.x + path.width);
    maxX = Math.max(path.x, path.x + path.width);
    minY = Math.min(path.y, path.y + path.height);
    maxY = Math.max(path.y, path.y + path.height);
  } else if (path.kind === 'polygon') {
    const resolved = resolveCorners(path);
    const c = resolved.coords;
    if (c.length < 2) return EMPTY;
    const explicitStart = resolved.commands[0] === PATH_M;
    minX = maxX = explicitStart ? c[0] : 0;
    minY = maxY = explicitStart ? c[1] : 0;
    for (let i = explicitStart ? 2 : 0; i + 1 < c.length; i += 2) {
      const x = c[i], y = c[i + 1];
      if (x < minX) minX = x; else if (x > maxX) maxX = x;
      if (y < minY) minY = y; else if (y > maxY) maxY = y;
    }
    const o = resolved.origin;
    if (o) {
      minX += o.x; maxX += o.x;
      minY += o.y; maxY += o.y;
    }
  } else {
    return null;
  }
  const reach = stroke ? strokeReach(stroke, m) : 0;
  return screenBox(minX - reach, minY - reach, maxX + reach, maxY + reach, m);
}

/** How far outside the geometry a stroke can paint, in the path's own units.
 *  A full width rather than half covers `'outer'` alignment, which the
 *  renderer draws as a doubled ribbon; the miter limit covers every join. A
 *  marker head sits on a vertex, so its reach is measured from the hull too. */
function strokeReach(stroke: Stroke, m: GlMat3): number {
  return strokeReachAt(stroke, mat3.meanScaleOf(m), mat3.minScaleOf(m));
}

/**
 * How far a stroke reaches past its geometry at a known world-to-screen scale — what a painter
 * bounding its own output before it paints can know. `least` is the scale
 * along the axis the transform shrinks most, where it differs from `scale`.
 *
 * A `{ px }` ribbon or head is built to its screen size in every direction,
 * so in world it reaches farthest along that axis. A head with a world size is
 * built in world, whatever the line's width is in. The canvas draws a `{ px }`
 * length at a snapped scale, up to an eighth of a pixel off, which a miter or a
 * long head multiplies: it is measured as drawn.
 */
export function strokeReachAt(stroke: Stroke, scale: number, least = scale): number {
  return strokeReachDrawn(stroke, scale, least, (px) => drawnPxAt(px, scale));
}

/** `strokeReachAt` for a `{ px }` width drawn at the most `drawnPx` screen pixels. */
export function strokeReachDrawn(stroke: Stroke, scale: number, least: number, drawnPx: (px: number) => number): number {
  const at = least > 0 ? least : scale;
  const px = typeof stroke.width === 'object';
  const base = typeof stroke.width === 'object' ? resolveScreenLength({ px: drawnPx(stroke.width.px) }, at) : stroke.width ?? 1;
  // A `{ px }` ribbon is built in the transform's stretch, where the miter of a world per-vertex width is limited
  // across its edge and can reach (scale / least)² as far in world along the axis the transform shrinks most.
  const stretch = px && least > 0 ? (scale / least) ** 2 : 1;
  const width = Math.max(Math.abs(base), widestStrokeWidth(0, stroke.vertexWidths) * stretch);
  const spike = Math.max(stroke.miterLimit ?? DEFAULT_MITER_LIMIT, Math.SQRT2);
  const heads = markerReach(stroke, scale);
  return Math.max(Math.abs(width) * spike, heads.world, resolveScreenLength({ px: heads.px }, at));
}

function spritesBox(sprites: Float32Array, m: GlMat3): ScreenBox {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i + SPRITE_STRIDE <= sprites.length; i += SPRITE_STRIDE) {
    const x0 = sprites[i], y0 = sprites[i + 1];
    const x1 = x0 + sprites[i + 2], y1 = y0 + sprites[i + 3];
    minX = Math.min(minX, x0, x1); maxX = Math.max(maxX, x0, x1);
    minY = Math.min(minY, y0, y1); maxY = Math.max(maxY, y0, y1);
  }
  if (minX === Infinity) return EMPTY;
  return screenBox(minX, minY, maxX, maxY, m);
}

/** The AABB of the local rect's corners taken through `m`. */
export function screenBox(x0: number, y0: number, x1: number, y1: number, m: GlMat3): ScreenBox {
  const [ax, ay] = mat3.transformPoint(m, x0, y0);
  const [bx, by] = mat3.transformPoint(m, x1, y0);
  const [cx, cy] = mat3.transformPoint(m, x1, y1);
  const [dx, dy] = mat3.transformPoint(m, x0, y1);
  return {
    minX: Math.min(ax, bx, cx, dx), minY: Math.min(ay, by, cy, dy),
    maxX: Math.max(ax, bx, cx, dx), maxY: Math.max(ay, by, cy, dy),
  };
}
