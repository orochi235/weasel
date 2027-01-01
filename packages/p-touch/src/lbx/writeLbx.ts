/**
 * A label's draw commands as a P-touch `.lbx` file.
 */
import type { CommandRasterizer, RasterImage } from '@weasel-js/core';
import { mat3, type GlMat3, type Path, type Rect } from '@weasel-js/geom';
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';
import {
  AUTO_LENGTH_MAX_PT,
  backgroundFor,
  buildLbx,
  encodeBmp32,
  type ImageObject,
  type LabelConfig,
  type LabelObject,
} from 'bil-lbx';
import type { Tape } from '../tape';
import { carriedObjects, placeCarried } from './carried';
import { inkBox, lineObject, rectObject, textObject } from './shapes';
import { keepsAxes, type DrawState } from './style';

/** One label: its size and the commands painted on it, in points with the origin at its top left. */
export interface LbxPage {
  /** Length along the tape, in points. */
  length: number;
  tape: Tape;
  commands: readonly DrawCommand[];
  /** What a `world`-unit paint in `commands` resolves through, as `PdfPage.view`. */
  view?: GlMat3;
  /** Let P-touch size the label to what is on it. `length` is still written as the fitted length, and is at most `AUTO_LENGTH_MAX_PT` (1000mm). */
  autoLength?: boolean;
  /** Where the printer cuts, in points along the label: a strip of labels in one file. */
  cuts?: readonly number[];
}

/** Settings and the host callback for {@link writeLbx}. */
export interface WriteLbxOptions {
  /** Draws what an `.lbx` object cannot state; `commandRasterizer` from `@weasel-js/core` is one. Without it those commands are skipped. */
  rasterize?: CommandRasterizer;
  /** Pixels per inch for rasterized content, a positive finite number. Default 180, the PT-P710BT's. */
  rasterDpi?: number;
}

/** A command the writer left out of the file, with the reason. */
export interface LbxSkip {
  kind: DrawCommand['kind'];
  detail: string;
}

/** The finished file, the label it describes, and what it had to leave out. */
export interface LbxResult {
  bytes: Uint8Array;
  config: LabelConfig;
  skipped: readonly LbxSkip[];
}

/**
 * `source` is the command as the caller wrote it, `raster` that command placed in the page's frame. A mapped object
 * keeps both, so a group composite after it can draw it into its run instead; a carried object has neither, having
 * no paint to draw.
 */
type Item = { object: LabelObject; raster?: undefined; source?: DrawCommand; draw?: DrawCommand } | { raster: DrawCommand; source: DrawCommand };

/** What one walk of a page's commands shares: where the label ends under auto length (undefined at a fixed length),
 *  whether a rasterizer can draw objects back into a composite's run, and what it gathers. */
interface Walk {
  end: number | undefined;
  rasterizes: boolean;
  out: Item[];
  skipped: LbxSkip[];
}

/** A clip above the commands being walked, with the transform it is drawn under. */
interface Clip {
  path: Path;
  transform: GlMat3;
}

/** A group whose children cannot be drawn one at a time: an effect, isolate, color matrix or blend. */
function rasterWhole(g: GroupDrawCommand): boolean {
  return !!g.effects?.length || !!g.isolate || !!g.colorMatrix || (g.composite ?? 'source-over') !== 'source-over';
}

/** Whether drawing `cmd` reads what is already drawn under it: a group composite other than `source-over`, not
 *  inside a group that composites its children into a buffer of their own. */
function readsBackdrop(cmd: DrawCommand): boolean {
  if (cmd.kind !== 'group') return false;
  if ((cmd.composite ?? 'source-over') !== 'source-over') return true;
  if (cmd.isolate || cmd.effects?.length) return false;
  return cmd.children.some(readsBackdrop);
}

/** Whether `cmd`, under `alpha`, paints nothing: no opacity is left, and no composite reading the backdrop (some clear
 *  it) or color matrix (whose bias can add alpha) can still change the label. A carrier there carries nothing, as
 *  `placeCarried` drops its objects at alpha 0. */
function drawsNothing(cmd: DrawCommand, alpha: number): boolean {
  if (cmd.kind !== 'group') return alpha <= 0;
  return alpha * (cmd.alpha ?? 1) <= 0 && !readsBackdrop(cmd) && !cmd.colorMatrix;
}

/** Whether any of `commands`, or anything under them, is a carrier. */
function hasCarrier(commands: readonly DrawCommand[]): boolean {
  return commands.some((c) => carriedObjects(c) !== undefined || (c.kind === 'group' && hasCarrier(c.children)));
}

/** How many of `commands`, and of what is under them, are carriers. */
function countCarriers(commands: readonly DrawCommand[]): number {
  let n = 0;
  for (const c of commands) n += (carriedObjects(c) ? 1 : 0) + (c.kind === 'group' ? countCarriers(c.children) : 0);
  return n;
}

/** `cmd` under `state` and `clips`, as a command drawn in the page's frame; undefined when a collapsed clip hides it. */
function placed(cmd: DrawCommand, state: DrawState, clips: readonly Clip[]): DrawCommand | undefined {
  const { transform, paintFrame, alpha } = state;
  let out: GroupDrawCommand = { kind: 'group', transform, alpha, children: [cmd] };
  if (paintFrame) {
    const inverse = mat3.invert(paintFrame);
    if (inverse) {
      const geometry: GroupDrawCommand = {
        kind: 'group', transform: mat3.multiply(inverse, transform), keepPaintFrame: true, children: [cmd],
      };
      out = { kind: 'group', transform: paintFrame, alpha, children: [geometry] };
    }
  }
  for (let i = clips.length - 1; i >= 0; i--) {
    const { path, transform } = clips[i]!;
    const inverse = mat3.invert(transform);
    if (!inverse) return undefined;
    out = { kind: 'group', transform, clip: path, children: [{ ...out, transform: mat3.multiply(inverse, out.transform!) }] };
  }
  return out;
}

const CLIP_EPS = 1e-6;

/** Whether `object`, in the page's frame, lies inside every clip, each an axis-aligned rect. */
function insideClips(object: LabelObject, clips: readonly Clip[]): boolean {
  if (clips.length === 0) return true;
  const ink = inkBox(object);
  return clips.every(({ path, transform }) => {
    if (path.kind !== 'rect' || !keepsAxes(transform)) return false;
    const [ax, ay] = mat3.transformPoint(transform, path.x, path.y);
    const [bx, by] = mat3.transformPoint(transform, path.x + path.width, path.y + path.height);
    const x0 = Math.min(ax, bx), y0 = Math.min(ay, by), x1 = Math.max(ax, bx), y1 = Math.max(ay, by);
    return ink.x0 >= x0 - CLIP_EPS && ink.y0 >= y0 - CLIP_EPS && ink.x1 <= x1 + CLIP_EPS && ink.y1 <= y1 + CLIP_EPS;
  });
}

/** Whether every number an object holds is finite: what a file can say and P-touch can place. */
function finiteObject(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (v === null || typeof v !== 'object' || ArrayBuffer.isView(v)) return true;
  return Object.values(v).every(finiteObject);
}

/** Whether an object lies along the tape within `[0, end]`, the stretch the rasterizer draws; always, at a fixed length. */
function withinLength(object: LabelObject, end: number | undefined): boolean {
  if (end === undefined) return true;
  const { x0, x1 } = inkBox(object);
  return x0 >= -CLIP_EPS && x1 <= end + CLIP_EPS;
}

/** Why a carried object, placed in the page's frame, cannot go in the file, or undefined when it can. */
function carriedSkip(object: LabelObject, end: number | undefined, clips: readonly Clip[]): string | undefined {
  if (!finiteObject(object)) return 'lbxObjectsCommand placed at a position no number can say';
  if (!withinLength(object, end)) return 'lbxObjectsCommand reaching past the end of an auto-length label';
  if (!insideClips(object, clips)) return 'lbxObjectsCommand not wholly inside an axis-aligned rect clip';
  return undefined;
}

/** A carrier's objects under `state`, in paint order, each one that cannot go in the file reported on its own. */
function placeCarriedItems(carried: readonly LabelObject[], state: DrawState, clips: readonly Clip[], walk: Walk): void {
  const { end, out, skipped } = walk;
  // A transform collapsed to a line hides them, as it hides the paint under a clip `placed` drops.
  if (!mat3.invert(state.transform)) return;
  const placed = placeCarried(carried, state);
  if (typeof placed === 'string') {
    skipped.push({ kind: 'group', detail: placed });
    return;
  }
  // One that cannot be written takes none of the others with it.
  for (const object of placed) {
    const unwritable = carriedSkip(object, end, clips);
    if (unwritable) skipped.push({ kind: 'group', detail: unwritable });
    else out.push({ object });
  }
}

/**
 * Draw the mapped objects since the last carried one as the commands they came from, so a group composite pushed
 * next shares their raster run and composites onto them. A carried object has no paint, so it stays an object and
 * ends the run.
 */
function demoteSinceCarrier(out: Item[]): void {
  let from = out.length;
  while (from > 0 && !isCarried(out[from - 1]!)) from--;
  const tail: Item[] = [];
  for (const item of out.splice(from)) {
    if (item.raster !== undefined) tail.push(item);
    // One command can map to several objects; it is drawn once.
    else if (item.draw && tail.at(-1)?.raster !== item.draw) tail.push({ raster: item.draw, source: item.source! });
  }
  out.push(...tail);
}

const isCarried = (item: Item): boolean => item.raster === undefined && item.draw === undefined;

/** Push `cmd`, placed under `state` and `clips`, to be rasterized; nothing when a collapsed clip hides it. */
function pushRaster(cmd: DrawCommand, state: DrawState, clips: readonly Clip[], walk: Walk): void {
  const at = placed(cmd, state, clips);
  if (!at) return;
  const { out, skipped } = walk;
  if (readsBackdrop(cmd)) {
    // A run of raster commands is drawn onto a clear image, so what it composites onto must be in it.
    if (walk.rasterizes) demoteSinceCarrier(out);
    if (out.some((item) => item.raster === undefined)) {
      skipped.push({ kind: cmd.kind, detail: 'group composite over .lbx objects drawn before it, which an image cannot composite onto' });
    }
  }
  out.push({ raster: at, source: cmd });
}

function collect(commands: readonly DrawCommand[], state: DrawState, clips: readonly Clip[], walk: Walk): void {
  const { end, out, skipped } = walk;
  const raster = (cmd: DrawCommand) => pushRaster(cmd, state, clips, walk);
  for (const cmd of commands) {
    if (drawsNothing(cmd, state.alpha)) continue;
    if (cmd.kind === 'group' && rasterWhole(cmd)) {
      raster(cmd);
      for (let n = countCarriers([cmd]); n > 0; n--) {
        skipped.push({ kind: 'group', detail: 'lbxObjectsCommand under a group effect, isolate, color matrix or blend' });
      }
      continue;
    }
    // Under a clip only the carriers can be objects, so a subtree without one stays whole.
    const clipped = clips.length > 0 || (cmd.kind === 'group' && !!cmd.clip);
    if (clipped && !hasCarrier([cmd])) {
      raster(cmd);
      continue;
    }
    if (cmd.kind === 'group') {
      // Without an isolate, a clipped group's children paint one by one, so each carries the clip on its own.
      const transform = cmd.transform ? mat3.multiply(state.transform, cmd.transform) : state.transform;
      const inner = cmd.clip ? [...clips, { path: cmd.clip, transform }] : clips;
      const paintFrame = cmd.keepPaintFrame ? state.paintFrame ?? state.transform
        : cmd.transform ? undefined : state.paintFrame;
      const innerState = { transform, paintFrame, alpha: state.alpha * (cmd.alpha ?? 1) };
      // A carrier is a group, so its own transform, opacity and clip reach its objects as a wrapping group's would.
      const carried = carriedObjects(cmd);
      if (carried) placeCarriedItems(carried, innerState, inner, walk);
      collect(cmd.children, innerState, inner, walk);
      continue;
    }
    const mapped =
      cmd.kind === 'path' ? (rectObject(cmd, state) ?? lineObject(cmd, state)) :
      cmd.kind === 'text' ? textObject(cmd, state) :
      undefined;
    // A position past the double range, under a scale or a stroke that overflows it, is the rasterizer's to draw.
    const objects = mapped === undefined ? undefined : Array.isArray(mapped) ? mapped : [mapped];
    if (!objects || !objects.every((o) => finiteObject(o) && withinLength(o, end))) raster(cmd);
    else if (objects.length > 0) {
      const draw = placed(cmd, state, clips)!;
      for (const object of objects) out.push({ object, draw, source: cmd });
    }
  }
}

/** The smallest box holding every pixel with any alpha, or undefined when none has. */
function inkBounds(img: RasterImage): Rect | undefined {
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (img.data[(y * img.width + x) * 4 + 3] === 0) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? undefined : { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

function crop(img: RasterImage, box: Rect): Uint8ClampedArray {
  const out = new Uint8ClampedArray(box.width * box.height * 4);
  for (let y = 0; y < box.height; y++) {
    const from = ((box.y + y) * img.width + box.x) * 4;
    out.set(img.data.subarray(from, from + box.width * 4), y * box.width * 4);
  }
  return out;
}

async function rasterObject(
  commands: DrawCommand[],
  page: LbxPage,
  rasterize: CommandRasterizer,
  dpi: number,
): Promise<ImageObject | undefined> {
  const scale = dpi / 72;
  const img = await rasterize(commands, { x: 0, y: 0, width: page.length, height: page.tape.widthPt }, scale, page.view);
  const box = inkBounds(img);
  if (!box) return undefined;
  // A rasterizer rounds the label's size to whole pixels, so the last column or row can reach past the label; the
  // image ends where the label does, or P-touch would grow an auto-length label for it.
  const x = box.x / scale, y = box.y / scale;
  return {
    type: 'image',
    position: {
      x, y,
      width: Math.min(box.width / scale, page.length - x),
      height: Math.min(box.height / scale, page.tape.widthPt - y),
    },
    imageData: encodeBmp32(crop(img, box), box.width, box.height),
  };
}

/** Each run of commands an object cannot state, drawn as one image, in paint order with the objects around it. */
async function settle(items: Item[], page: LbxPage, opts: WriteLbxOptions, skipped: LbxSkip[]): Promise<LabelObject[]> {
  const objects: LabelObject[] = [];
  let run: Extract<Item, { raster: DrawCommand }>[] = [];
  const flush = async () => {
    if (run.length === 0) return;
    if (opts.rasterize) {
      const image = await rasterObject(run.map((item) => item.raster), page, opts.rasterize, opts.rasterDpi ?? 180);
      if (image) objects.push(image);
    } else {
      for (const { source } of run) skipped.push({ kind: source.kind, detail: 'no rasterize hook for what .lbx cannot draw' });
    }
    run = [];
  };
  for (const item of items) {
    if (item.raster !== undefined) run.push(item);
    else {
      await flush();
      objects.push(item.object);
    }
  }
  await flush();
  return objects;
}

/** The `.lbx` label `page` describes, without the file: its paper, cuts and objects. */
export async function lbxConfig(page: LbxPage, opts: WriteLbxOptions = {}): Promise<{ config: LabelConfig; skipped: LbxSkip[] }> {
  if (!Number.isFinite(page.length) || page.length <= 0) {
    throw new RangeError(`writeLbx: a label's length must be a positive finite number of points, got ${page.length}`);
  }
  if (opts.rasterDpi !== undefined && !(Number.isFinite(opts.rasterDpi) && opts.rasterDpi > 0)) {
    throw new RangeError(`writeLbx: rasterDpi must be a positive finite number, got ${opts.rasterDpi}`);
  }
  if (page.autoLength && page.length > AUTO_LENGTH_MAX_PT) {
    throw new RangeError(
      `writeLbx: an auto-length label can be at most ${AUTO_LENGTH_MAX_PT}pt (1000mm) long, got ${page.length}; write it at a fixed length instead`,
    );
  }
  const items: Item[] = [];
  const skipped: LbxSkip[] = [];
  const walk: Walk = { end: page.autoLength ? page.length : undefined, rasterizes: !!opts.rasterize, out: items, skipped };
  collect(page.commands, { transform: mat3.identity(), alpha: 1 }, [], walk);
  const objects = await settle(items, page, opts, skipped);
  const paper = {
    width: page.tape.widthPt,
    format: page.tape.format,
    autoLength: page.autoLength ?? false,
    // Under auto length P-touch parks its 1000mm ceiling here; the length lives in the background band.
    height: page.autoLength ? AUTO_LENGTH_MAX_PT : page.length,
  };
  const cuts = page.cuts?.filter((x) => x > 0 && x < page.length) ?? [];
  const config: LabelConfig = {
    paper,
    background: backgroundFor(paper, page.length),
    objects,
    ...(cuts.length > 0 ? { cut: { freeCut: [...new Set(cuts)].sort((a, b) => a - b) } } : {}),
  };
  return { config, skipped };
}

/**
 * Write `page` as an `.lbx` file. Axis-aligned rects, open polylines and plain text boxes become
 * objects P-touch Editor can edit; everything else is drawn through `rasterize` and placed as an
 * image at `rasterDpi`. Objects keep the commands' paint order.
 */
export async function writeLbx(page: LbxPage, opts: WriteLbxOptions = {}): Promise<LbxResult> {
  const { config, skipped } = await lbxConfig(page, opts);
  return { bytes: await buildLbx(config), config, skipped };
}
