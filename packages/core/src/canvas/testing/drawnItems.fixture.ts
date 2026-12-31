/**
 * What a drawn scene puts on screen, two ways: read off the painter's commands ({@link paintedItems}), and worked
 * out from a small model of the rules ({@link modelItems}), which keeps a rule every reader gets wrong alike from
 * passing. Both answer in the camera's world. Test-only.
 */
import { multiply, transformPoint, type Affine, type Rect } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { planeMap } from 'core/viewport/parallax';
import type { View } from 'core/viewport/view';
import type { LodOptions } from '../lod/lodWalk';
import type { LodState } from '../lod/lodState';
import { LAYERS, clipBox, type LayerId } from './boxScene.fixture';
import { buildSceneViewCommands } from '../sceneView/sceneViewRender';
import { GRID_SHIFT, copyAt, drawMarked, hiddenNow, nodeOfColor, type DrawnNodeSpec, type DrawnScene, type DrawnSpec, type Part } from './drawnScene.fixture';

/** One paint: which node's, where it lands and what cuts it. */
export interface DrawnItem {
  i: number;
  part: Part;
  /** Painted from the data an override shows. */
  shown: boolean;
  box: Rect;
  /** Outermost first. */
  clips: Rect[];
  alpha: number;
  /** Under at least one copy. */
  copied: boolean;
}

const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];

/** The box `b` covers through `m`, a quarter turn or none. */
export function carried(b: Rect, m: Affine): Rect {
  const [x0, y0] = transformPoint(m, b.x, b.y);
  const [x1, y1] = transformPoint(m, b.x + b.width, b.y + b.height);
  return { x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0) };
}

type Cmd = { kind: string; children?: DrawCommand[]; transform?: ArrayLike<number>; clip?: Rect & { kind: string }; alpha?: number; path?: Rect & { kind: string }; fill?: { paint: { color: string } } };

/** Every box `commands` fill, in paint order. Copy membership assumes one top-level group per layer,
 *  as returned by `buildSceneTree`. */
export function paintedItems(commands: readonly DrawCommand[]): DrawnItem[] {
  const out: DrawnItem[] = [];
  const visit = (cmd: DrawCommand, m: Affine, clips: Rect[], alpha: number, copied: boolean, depth: number): void => {
    const c = cmd as unknown as Cmd;
    if (c.kind === 'group') {
      const t = c.transform;
      const at = t ? multiply(m, [t[0]!, t[1]!, t[3]!, t[4]!, t[6]!, t[7]!]) : m;
      const cut = c.clip ? [...clips, carried(c.clip, at)] : clips;
      for (const k of c.children!) visit(k, at, cut, alpha * (c.alpha ?? 1), copied || (t !== undefined && depth > 0), depth + 1);
      return;
    }
    const who = c.kind === 'path' ? nodeOfColor(c.fill?.paint.color) : null;
    if (who === null) throw new Error(`a drawn scene painted something its nodes do not: ${JSON.stringify(cmd)}`);
    out.push({ ...who, box: carried(c.path!, m), clips, alpha, copied });
  };
  for (const c of commands) visit(c, IDENTITY, [], 1, false, 0);
  return out;
}

export interface PaintOptions {
  /** Where parallax layers are placed from. Default the spec's view; null draws no planes. */
  camera?: View | null;
  lod?: { options?: LodOptions; state?: LodState };
}

/** The commands the painter draws `scene` with, uncut and before the view's transform. */
export function paintCommands(scene: DrawnScene, spec: Pick<DrawnSpec, 'view'>, opts: PaintOptions = {}): DrawCommand[] {
  const camera = opts.camera === undefined ? spec.view : opts.camera;
  const [top] = buildSceneViewCommands(scene, spec.view, drawMarked as never, undefined, undefined, undefined, undefined, undefined, 1, camera, opts.lod);
  return (top as { children: DrawCommand[] }).children;
}

/** {@link paintedItems} of `scene`. */
export const itemsOf = (scene: DrawnScene, spec: Pick<DrawnSpec, 'view'>, opts?: PaintOptions): DrawnItem[] =>
  paintedItems(paintCommands(scene, spec, opts));

/** Node `i`'s own pose in world, as shown or as the document holds it. */
export function worldOf(spec: DrawnSpec, i: number, shown = true): Rect {
  const n = spec.nodes[i]!;
  const own = shown && n.poseOverride ? n.poseOverride : n.pose;
  if (!spec.composes || n.parent === null) return own;
  const p = worldOf(spec, n.parent, shown);
  return { ...own, x: own.x + p.x, y: own.y + p.y };
}

type Rung = 'none' | 'box' | 'full';

const rungAt = (n: DrawnNodeSpec, pose: Rect, scale: number): Rung => {
  if (n.lod === null) return 'full';
  const px = Math.max(pose.width, pose.height) * scale;
  return px >= n.lod.box ? 'full' : px >= n.lod.none ? 'box' : 'none';
};

/**
 * What of node `n` is drawn: its own paint, what is under it, and whether its paint stands in for what is under it
 * and so is drawn in each copy. The table of `docs/superpowers/specs/2026-12-15-drawn-walk-design.md`, written apart
 * from the code it checks.
 */
export function modelParts(n: Pick<DrawnNodeSpec, 'hidden' | 'hiddenOverride' | 'consumes'>, layerDraws: boolean, rung: Rung = 'full'): { self: boolean; children: boolean; standIn: boolean } {
  if (hiddenNow(n)) return { self: false, children: false, standIn: false };
  if (!layerDraws) return { self: false, children: !n.consumes, standIn: false };
  if (rung === 'none') return { self: false, children: false, standIn: false };
  if (n.consumes) return { self: true, children: false, standIn: false };
  return rung === 'box' ? { self: true, children: false, standIn: true } : { self: true, children: true, standIn: false };
}

/** The items the rules say `spec` draws, in paint order. */
export function modelItems(spec: DrawnSpec, camera: View | null = spec.view): DrawnItem[] {
  const layerOf = (id: LayerId) => spec.layers.find((l) => l.id === id)!;
  /** From a layer's world to the camera's, and back. */
  const planes = new Map(spec.layers.map((l) => {
    const m = camera && l.parallax ? planeMap(camera, l.parallax) : null;
    return [l.id, m ? {
      out: [1 / m.scale.x, 0, 0, 1 / m.scale.y, -m.offset.x / m.scale.x, -m.offset.y / m.scale.y] as Affine,
      back: [m.scale.x, 0, 0, m.scale.y, m.offset.x, m.offset.y] as Affine,
    } : { out: IDENTITY, back: IDENTITY }];
  }));
  const byLayer = new Map<LayerId, DrawnItem[]>(LAYERS.map((l) => [l, []]));
  const visit = (i: number, m: Affine, clips: Rect[], copied: boolean): void => {
    const n = spec.nodes[i]!;
    const layer = layerOf(n.layer);
    const world = worldOf(spec, i);
    const at = spec.grid ? { ...world, x: world.x + GRID_SHIFT, y: world.y + GRID_SHIFT } : world;
    const rung = rungAt(n, at, spec.view.scale.x);
    const parts = modelParts(n, layer.visible, rung);
    const { out, back } = planes.get(n.layer)!;
    const put = (part: Part, through: Affine, inCopy: boolean) => byLayer.get(n.layer)!.push({
      i, part, shown: n.dataOverride, box: carried(at, multiply(through, out)), clips, alpha: n.faded ? 0 : 1, copied: inCopy,
    });
    const copies = n.copies.map((c) => multiply(m, multiply(out, multiply(copyAt(c, at), back))));
    const full = parts.self && rung === 'full';
    if (parts.self && !(full && n.bare)) put('self', m, copied);
    if (full && n.bare) put('frame', m, copied);
    if (parts.standIn) for (const c of copies) put('self', c, true);
    if (parts.children) {
      const kids = spec.nodes.flatMap((k, j) => (k.parent === i ? [j] : []));
      const cut = (through: Affine) => (n.group && n.clip ? [...clips, carried(clipBox(at), multiply(through, out))] : clips);
      for (const k of kids) visit(k, m, cut(m), copied);
      for (const c of copies) for (const k of kids) visit(k, c, cut(c), true);
    }
    if (full && n.badge) put('over', m, copied);
  };
  spec.nodes.forEach((n, i) => { if (n.parent === null) visit(i, IDENTITY, [], false); });
  return LAYERS.flatMap((l) => byLayer.get(l)!);
}

/** What of `item` its clips leave, or null for nothing. */
export function visibleBox(item: Pick<DrawnItem, 'box' | 'clips'>): Rect | null {
  let { x, y } = item.box;
  let r = x + item.box.width, b = y + item.box.height;
  for (const c of item.clips) {
    x = Math.max(x, c.x); y = Math.max(y, c.y);
    r = Math.min(r, c.x + c.width); b = Math.min(b, c.y + c.height);
  }
  return r > x && b > y ? { x, y, width: r - x, height: b - y } : null;
}

export const meets = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The union of the items' boxes, whole, or null for none. */
export function unionOfItems(items: readonly Pick<DrawnItem, 'box'>[]): Rect | null {
  if (items.length === 0) return null;
  const x = Math.min(...items.map((t) => t.box.x)), y = Math.min(...items.map((t) => t.box.y));
  return {
    x, y,
    width: Math.max(...items.map((t) => t.box.x + t.box.width)) - x,
    height: Math.max(...items.map((t) => t.box.y + t.box.height)) - y,
  };
}

/** `items` cut to the clips above them, less the box of a group that clips and paints nothing: what a reader of content
 *  bounds counts. A box the clips leave nothing of is dropped. */
export const seenItems = (spec: Pick<DrawnSpec, 'nodes'>, items: readonly DrawnItem[]): DrawnItem[] => items.flatMap((t) => {
  const n = spec.nodes[t.i]!;
  const box = t.part === 'frame' && n.clip ? null : visibleBox(t);
  return box === null ? [] : [{ ...t, box }];
});

/** `i` and everything above it. */
export function selfAndAbove(spec: Pick<DrawnSpec, 'nodes'>, i: number): number[] {
  const out: number[] = [];
  for (let at: number | null = i; at !== null; at = spec.nodes[at]!.parent) out.push(at);
  return out;
}

/** Whether node `i` is an operand of a node that draws itself in place of it. */
export const isOperand = (spec: Pick<DrawnSpec, 'nodes'>, i: number): boolean =>
  selfAndAbove(spec, i).slice(1).some((k) => spec.nodes[k]!.consumes);

/** A box as whole `1 / per`ths, so two ways of computing it compare equal. At 4, the finest a scene off the
 *  output grid has, a node compares equal to itself drawn on it. */
export const rounded = (b: Rect | null, per = 1024): string =>
  (b === null ? 'none' : [b.x, b.y, b.width, b.height].map((v) => Math.round(v * per) / per + 0).join(' '));

/** `t` as a line of text: what two lists of items are compared by. */
export const lineOf = (t: DrawnItem, per?: number): string =>
  `n${t.i} ${t.part} ${t.shown ? 'shown' : 'stored'} ${t.copied ? 'copied' : 'authored'} ${rounded(t.box, per)} [${t.clips.map((c) => rounded(c, per)).join(' | ')}] @${t.alpha}`;
