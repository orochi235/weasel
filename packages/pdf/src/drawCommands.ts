import { type GlMat3, mat3, type Path } from '@weasel-js/geom';
import { type CommandPaint, isGradientPaint, isSolidPaint } from '@weasel-js/paint';
import type { DrawCommand, GroupDrawCommand, PathDrawCommand } from '@weasel-js/renderer';
import { solidColor } from './color';
import type { ContentStream } from './content';
import type { DocumentFonts } from './fonts/embedFont';
import { rasterFill, writeGroup, writeShader } from './groupOps';
import { forgetImagesPast, type TextureFill, texturePattern, writeImage } from './images';
import type { PdfObjects } from './objects';
import { NonFiniteNumber } from './num';
import { fillPathOps, fillsAnything } from './pathOps';
import type { PageResources } from './resources';
import { paintShading } from './shading';
import { writeStroke } from './strokeOps';
import { writeText } from './textOps';
import type { PdfSkip, WritePdfOptions } from './writePdf';

/** How deep groups may nest before what lies deeper is left undrawn, as the SVG reader caps elements. */
export const NESTING_LIMIT = 512;

export interface DrawState {
  /** The command's frame, in the page's. */
  transform: GlMat3;
  /**
   * The frame the content stream is in: `transform` itself, or where that has no inverse, the last one
   * around it that has. Nothing could get back to the page from a singular one, so only a leaf enters it.
   */
  frame: GlMat3;
  alpha: number;
  colorMatrix: number[] | null;
}

export interface PageCtx {
  objects: PdfObjects;
  resources: PageResources;
  out: ContentStream;
  opts: WritePdfOptions;
  fonts: DocumentFonts;
  skipped: PdfSkip[];
  view: GlMat3 | undefined;
  /** The page's width in points. */
  width: number;
  /** The page's height in points, which a pattern's matrix needs to undo the page flip. */
  height: number;
  /** The lists being written, outermost first, each with the index reached in it. */
  trail: TrailStep[];
  /** The language of each run the document writes as text, across every page, as first spelled, keyed by its
   *  lowercase: BCP 47 tags ignore case. Undefined for a run with none. */
  langs: Map<string | undefined, string | undefined>;
  /** The commands left out of the stream, which a raster of the page so far leaves out too. */
  dropped: Set<DrawCommand>;
}

/** One list on the way down to the command being written; `group` holds it, except for the page's own. */
export interface TrailStep {
  cmds: readonly DrawCommand[];
  at: number;
  group?: GroupDrawCommand;
}

/**
 * The page cut off after the command being written: everything before it, inside the groups it sits in,
 * less what `dropped` holds.
 */
export function pageThrough(trail: readonly TrailStep[], dropped: ReadonlySet<DrawCommand>): DrawCommand[] {
  let tail: DrawCommand[] = [];
  for (let i = trail.length - 1; i >= 0; i--) {
    const { cmds, at, group } = trail[i]!;
    const list = [...kept(cmds.slice(0, at), dropped), ...(tail.length ? tail : [cmds[at]!])];
    tail = group ? [{ ...group, children: list }] : list;
  }
  return tail;
}

/** `cmds` without the commands `dropped` holds, at any depth. */
function kept(cmds: readonly DrawCommand[], dropped: ReadonlySet<DrawCommand>): DrawCommand[] {
  if (dropped.size === 0) return [...cmds];
  const out: DrawCommand[] = [];
  for (const cmd of cmds) {
    if (dropped.has(cmd)) continue;
    if (cmd.kind === 'group') out.push({ ...cmd, children: kept(cmd.children, dropped) });
    else if (cmd.kind === 'text-layer') out.push({ ...cmd, texts: cmd.texts.filter((t) => !dropped.has(t)) });
    else out.push(cmd);
  }
  return out;
}

export function skip(ctx: PageCtx, detail: string): void {
  ctx.skipped.push({ kind: 'command', detail });
}

/** The page's default space from its y-down frame, origin top left: the matrix every content stream opens with. */
export function pageFlip(ctx: { height: number }): GlMat3 {
  return mat3.fromAffine([1, 0, 0, -1, 0, ctx.height]);
}

function setAlpha(ctx: PageCtx, fill: number, stroke: number): void {
  ctx.out.op('gs', `/${ctx.resources.extGState(fill, stroke)}`);
}

function writeShadedFill(ctx: PageCtx, cmd: PathDrawCommand, state: DrawState, paint: CommandPaint): void {
  const sh = paintShading(ctx, paint, state, cmd.path);
  if (!sh) return;
  const { out } = ctx;
  out.op('q');
  out.op(fillPathOps(out, cmd.path) ? 'W*' : 'W');
  out.op('n');
  if (sh.alpha !== 1) setAlpha(ctx, sh.alpha, sh.alpha);
  if (sh.matrix) out.op('cm', ...mat3.toAffine(sh.matrix));
  if (sh.softMask) out.op('gs', `/${sh.softMask}`);
  out.op('sh', `/${sh.shading}`);
  out.op('Q');
}

function writeTextureFill(ctx: PageCtx, cmd: PathDrawCommand, state: DrawState, paint: TextureFill): void {
  const pattern = texturePattern(ctx, paint, state);
  if (!pattern) {
    skip(ctx, `texture ${paint.texture.id} cannot be drawn`);
    return;
  }
  const alpha = (paint.opacity ?? 1) * state.alpha;
  const { out } = ctx;
  out.op('q');
  setAlpha(ctx, alpha, alpha);
  out.op('cs', '/Pattern');
  out.op('scn', `/${pattern}`);
  out.op(fillPathOps(out, cmd.path) ? 'f*' : 'f');
  out.op('Q');
}

async function writeFill(ctx: PageCtx, cmd: PathDrawCommand, state: DrawState): Promise<void> {
  const paint = cmd.fill?.paint;
  if (!paint || !fillsAnything(cmd.path)) return;
  const approximated = (by: string) => {
    if (cmd.vertexColors?.length) skip(ctx, `fill vertexColors approximated by ${by}`);
  };
  if (isGradientPaint(paint)) {
    approximated('the gradient');
    return writeShadedFill(ctx, cmd, state, paint);
  }
  if (paint.kind === 'texture') {
    approximated('the texture');
    return writeTextureFill(ctx, cmd, state, paint);
  }
  // A registered paint kind, which the paint union does not name, is rasterized vertex colors and all.
  if (!isSolidPaint(paint)) return rasterFill(ctx, cmd, state, (paint as { kind: string }).kind);
  approximated('the solid fill');
  const { rgb, alpha } = solidColor(paint, state);
  const { out } = ctx;
  out.op('q');
  setAlpha(ctx, alpha, alpha);
  out.op('rg', ...rgb);
  out.op(fillPathOps(out, cmd.path) ? 'f*' : 'f');
  out.op('Q');
}

async function writePath(ctx: PageCtx, cmd: PathDrawCommand, state: DrawState): Promise<void> {
  await writeFill(ctx, cmd, state);
  if (cmd.stroke) await writeStroke(ctx, cmd.path, cmd.stroke, state);
}

type Leaf = Extract<DrawCommand, { kind: 'path' | 'image' | 'sprites' | 'text' }>;

async function writeLeaf(ctx: PageCtx, cmd: Leaf, state: DrawState): Promise<void> {
  if (cmd.kind === 'path') await writePath(ctx, cmd, state);
  else if (cmd.kind === 'text') await writeText(ctx, cmd, state);
  else writeImage(ctx, cmd, state);
}

async function writeCommand(ctx: PageCtx, cmd: DrawCommand, state: DrawState): Promise<void> {
  if (cmd.kind === 'group') return writeGroup(ctx, cmd, state);
  if (cmd.kind === 'text-layer') return writeCommands(ctx, cmd.texts, state);
  // A baked tile lives in one renderer's textures: an export draws its layer live instead.
  if (cmd.kind === 'tile') return;
  if (cmd.kind === 'shader') return writeShader(ctx, cmd, state);
  if (state.frame === state.transform) return writeLeaf(ctx, cmd, state);
  const { out } = ctx;
  out.op('q');
  out.op('cm', ...mat3.toAffine(fromFrame(state, state.transform)));
  await writeLeaf(ctx, cmd, { ...state, frame: state.transform });
  out.op('Q');
}

/** `transform`, in the page's frame, from the frame the stream is in. */
export function fromFrame(state: DrawState, transform: GlMat3): GlMat3 {
  return mat3.multiply(mat3.invert(state.frame) ?? mat3.identity(), transform);
}

/**
 * Writes each command; one holding a number PDF cannot write is dropped whole and reported. `group` is
 * the group `cmds` are the children of.
 */
export async function writeCommands(
  ctx: PageCtx, cmds: readonly DrawCommand[], state: DrawState, group?: GroupDrawCommand,
): Promise<void> {
  const step: TrailStep = { cmds, at: 0, group };
  ctx.trail.push(step);
  try {
    for (; step.at < cmds.length; step.at++) await writeOne(ctx, cmds[step.at]!, state);
  } finally {
    ctx.trail.pop();
  }
}

/** Whether every number of `path` is finite; geometry run on one that is not can throw before `num` sees it. */
function finitePath(path: Path): boolean {
  if (path.kind === 'rect') return [path.x, path.y, path.width, path.height].every(Number.isFinite);
  if (path.origin && !(Number.isFinite(path.origin.x) && Number.isFinite(path.origin.y))) return false;
  return path.coords.every(Number.isFinite);
}

async function writeOne(ctx: PageCtx, cmd: DrawCommand, state: DrawState): Promise<void> {
  const line = ctx.out.mark();
  const object = ctx.objects.mark();
  const names = ctx.resources.mark();
  const faces = ctx.fonts.mark();
  const skips = ctx.skipped.length;
  const langs = ctx.langs.size;
  if (cmd.kind === 'group' && ctx.trail.length > NESTING_LIMIT) {
    ctx.dropped.add(cmd);
    return skip(ctx, `groups nest more than ${NESTING_LIMIT} deep; what is deeper is not drawn`);
  }
  try {
    const geometry = cmd.kind === 'path' ? cmd.path : cmd.kind === 'group' ? cmd.clip : undefined;
    if (geometry && !finitePath(geometry)) throw new NonFiniteNumber('pdf: non-finite path');
    await writeCommand(ctx, cmd, state);
  } catch (err) {
    if (!(err instanceof NonFiniteNumber)) throw err;
    // Everything the command made goes, finished or not, and so does every ref to it something kept.
    ctx.out.rollback(line);
    ctx.objects.rollback(object);
    ctx.resources.rollback(names);
    forgetImagesPast(ctx, object);
    ctx.fonts.rollback(faces);
    ctx.dropped.add(cmd);
    // The languages only this command's text had leave with it.
    for (const key of [...ctx.langs.keys()].slice(langs)) ctx.langs.delete(key);
    // A face that failed to embed is the document's skip, not this command's: the face is never loaded again.
    for (const s of ctx.skipped.splice(skips)) if (s.kind === 'font') ctx.skipped.push(s);
    skip(ctx, `${cmd.kind} has a non-finite coordinate`);
  }
}
