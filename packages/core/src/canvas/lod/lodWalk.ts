/** The rung choice a scene walk makes for each node it visits. */
import { boundsOfPath, poseLinearOf } from '@weasel-js/geom';
import { createPart, getOwn } from '@weasel-js/registry';
import type { DrawCommand } from '@weasel-js/renderer';
import type { View } from 'core/viewport/view';
import { isPathLike, isRectPose } from 'core/geometry/autoPoseDescriptor';
import { isPageStructure } from 'core/scene/nodeState/nodeGates';
import { findNodeShape } from '../shapeTrait/NodeShape';
import { defaultNodeShapes, effectiveShapes, evaluationOrder, type NodeShapes } from '../shapeTrait/nodeShapeRegistry';
import { pixelScaleAt } from '../headless/pixelScale';
import { DEFAULT_HYSTERESIS, rungIndexAt, type Ladder, type LodHysteresis, type NodeLod, type Rung } from './ladder';
import { paintedLodPick, type LodFade, type LodPick, type LodState } from './lodState';

/** What a walk asks of level of detail for each node it visits. */
export interface LodWalk<TNode, TPose> {
  /** The rung `node` shows at `pose` under `view`, or null for a node that only ever draws in full. A walk made with
   *  a `pixelsPerUnitAt` of its own takes no view. */
  pick(node: TNode, pose: TPose, view: View): LodPick | null;
  /** `id` painted `commands` over its children, for the view's record. `indexed` says they are the kit's own label where
   *  the scene places it, which a pick index boxes by itself. */
  paintedOver?(id: string, commands: readonly DrawCommand[], indexed?: boolean): void;
  /** What is selected in the view walked, for a rung that keeps a selected child. */
  readonly selected?: readonly string[];
  /** The walk is over: what it chose becomes the view's last frame. */
  end(): void;
}

/** A view's level-of-detail settings. */
export interface LodOptions {
  /** Every group with no ladder of its own draws nothing below 2 device pixels, its box below this
   *  many, and its children from here up. Off when absent. A page and the page run are structure, not
   *  content, and are left out: their children are walked at every size, each at its own rung. */
  collapseBelowPx?: number;
  /** How long every change of rung takes in this view, in milliseconds, over each ladder's own `fadeMs`, and kept under
   *  `prefers-reduced-motion`. 0 changes each within a frame. Absent, each ladder says for itself.
   *  Changing a positive duration preserves the current progress and applies the new rate to the rest. */
  fadeMs?: number;
}

/** What lets a walk spread a change of rung over frames: a view that will draw another while its record is `fading`. */
export interface LodClock {
  /** This frame's time, in milliseconds. */
  now: number;
  /** Whether the reader asks for reduced motion, which stops every fade but a view's own `fadeMs`. Asked once a walk, if
   *  a rung is changing. */
  reducedMotion(): boolean;
}

/** A ladder flattened for the walk: parallel arrays, and one pick object per rung. */
interface Resolved {
  from: number[];
  picks: LodPick[];
  sizeOf: Ladder['sizeOf'] | undefined;
  h: LodHysteresis;
  fadeMs: number;
}

/** What a level-of-detail walk reads off a node. */
export type LadderNode = { id: string; kind?: string; lod?: NodeLod; pose?: unknown; page?: unknown; pageRun?: unknown };

/** Whether `collapseBelowPx` applies to `node`: a group, but not a page or the page run, which are structure. */
const collapses = (node: LadderNode): boolean => node.kind === 'group' && !isPageStructure(node);

const BUILT_IN: Record<string, Rung> = {
  full: { id: 'full', fromPx: 0 },
  box: { id: 'box', fromPx: 0, children: 'skip' },
  none: { id: 'none', fromPx: 0, children: 'skip' },
};

/** The child policy of `r`: a reserved rung's (`box`, `none`) is the built-in one, whoever declares it, since what
 *  they draw stands in for the children; any other rung says for itself. */
function childrenOf(r: Rung): Rung['children'] {
  return (r.id === 'full' ? undefined : getOwn(BUILT_IN, r.id)?.children) ?? r.children;
}

function resolve(rungs: readonly Rung[], sizeOf: Ladder['sizeOf'], h: LodHysteresis | undefined, fadeMs = 0): Resolved {
  const sorted = [...rungs].sort((a, b) => a.fromPx - b.fromPx);
  return {
    from: sorted.map((r, i) => (i === 0 ? 0 : r.fromPx)),
    picks: sorted.map((r) => ({ rung: r.id, skip: childrenOf(r) === 'skip', ...(r.keeps ? { keeps: r.keeps } : {}) })),
    sizeOf,
    h: h ?? DEFAULT_HYSTERESIS,
    fadeMs,
  };
}

const ladderRungs = createPart((ladder: Ladder): Resolved => {
  const first = new Map<string, Rung>();
  const rungs = ladder.rungs.map((rung) => {
    const representation = first.get(rung.id);
    if (representation) return { ...representation, fromPx: rung.fromPx };
    first.set(rung.id, rung);
    return rung;
  });
  return resolve(rungs, ladder.sizeOf, ladder.hysteresis, ladder.fadeMs);
});
/** A node's `lod`, resolved once per ladder it is read against. */
const nodeLodHeld = createPart((_lod: NodeLod) => new WeakMap<object, Resolved>());
const NO_LADDER = {};
const FULL_PICK: LodPick = { rung: 'full', skip: false };
const plainFull = (pick: LodPick): boolean => pick.rung === 'full' && !pick.skip;

/** `lod`'s thresholds over the rungs `ladder` and the built-ins name; a name neither knows draws `full`. */
function nodeLodRungs(lod: NodeLod, ladder: Ladder | undefined): Resolved {
  const held = nodeLodHeld(lod);
  const key = ladder ?? NO_LADDER;
  let r = held.get(key);
  if (r === undefined) {
    const rungs = lod.map(({ as, fromPx }) => {
      const own = ladder?.rungs.find((x) => x.id === as) as Rung | undefined;
      const known = own ?? getOwn(BUILT_IN, as);
      return { ...(known ?? BUILT_IN.full!), fromPx };
    });
    r = resolve(rungs, ladder?.sizeOf as Ladder['sizeOf'], ladder?.hysteresis, ladder?.fadeMs);
    held.set(key, r);
  }
  return r;
}

function collapseRungs(px: number): Resolved {
  return resolve([
    BUILT_IN.none!, { ...BUILT_IN.box!, fromPx: Math.min(2, px) }, { ...BUILT_IN.full!, fromPx: px },
  ], undefined, undefined);
}

/**
 * Every rung `node` can show in some view, as {@link createLodWalk} picks among them: its own `lod`'s (a name neither
 * its painter's ladder nor the built-ins know shows `full`), else its painter's ladder's, else for a group that is no
 * page or page run `full`, `box` and `none`, which a view's `collapseBelowPx` gives it. Null for a node that only ever
 * draws in full.
 */
export function rungsNodeCanShow(node: LadderNode, shapes: NodeShapes | undefined): readonly string[] | null {
  if (node.lod === undefined && !collapses(node) && !anyLadderIn(shapes)) return null;
  const ladder = anyLadderIn(shapes) ? findNodeShape(node as never, shapes)?.ladder as Ladder | undefined : undefined;
  if (node.lod !== undefined) {
    if (node.lod.length === 0) return null;
    return node.lod.map(({ as }) => (ladder?.rungs.some((r) => r.id === as) || getOwn(BUILT_IN, as) !== undefined ? as : 'full'));
  }
  if (ladder !== undefined) return ladder.rungs.length === 0 ? null : ladder.rungs.map((r) => r.id);
  return collapses(node) ? GROUP_RUNGS : null;
}

/** Whether changing zoom can change which descendants a container draws. */
export function lodChangesChildren(node: LadderNode, shapes: NodeShapes | undefined, options: LodOptions | undefined): boolean {
  const ladder = anyLadderIn(shapes) ? findNodeShape(node as never, shapes)?.ladder as Ladder | undefined : undefined;
  const rungs = node.lod !== undefined ? nodeLodRungs(node.lod, ladder)
    : ladder !== undefined ? ladderRungs(ladder) : null;
  if (rungs === null) return options?.collapseBelowPx !== undefined && collapses(node);
  const first = rungs.picks[0];
  return first !== undefined && rungs.picks.some((pick) => pick.skip !== first.skip
    || pick.keeps !== first.keeps || (pick.rung === 'none') !== (first.rung === 'none'));
}

const GROUP_RUNGS = ['full', 'box', 'none'] as const;

const fadingRungs = createPart((ladder: Ladder): readonly string[] =>
  [...new Set(['full', 'box', ...ladder.rungs.map((rung) => rung.id)])]);

/** Every rung that can paint during a fade, including rungs removed from the node's current thresholds. */
export function rungsNodeCanFadeFrom(node: LadderNode, shapes: NodeShapes | undefined): readonly string[] | null {
  const ladders = anyLadderIn(shapes);
  if (node.lod === undefined && !collapses(node) && !ladders) return null;
  const ladder = ladders ? findNodeShape(node as never, shapes)?.ladder as Ladder | undefined : undefined;
  if (node.lod !== undefined ? node.lod.length === 0 : ladder ? ladder.rungs.length === 0 : !collapses(node)) return null;
  return ladder ? fadingRungs(ladder) : GROUP_RUNGS;
}

/** The longest untransformed side of `pose`'s box in world units, or `Infinity` for a pose with none. */
export function poseSizeOf(pose: unknown): number {
  if (isRectPose(pose)) return Math.max(Math.abs(pose.width), Math.abs(pose.height));
  if (isPathLike(pose)) {
    const b = boundsOfPath(pose);
    return Math.max(b.width, b.height);
  }
  return Infinity;
}

/** Device-pixel length of the longer projected edge of a 2D pose box. */
function projectedPoseSize(pose: unknown, view: View, dpr: number): number {
  const box = isRectPose(pose) ? pose : isPathLike(pose) ? boundsOfPath(pose) : null;
  if (box === null) return Infinity;
  const { x: sx, y: sy } = view.scale;
  const rotation = (pose as { rotation?: number }).rotation ?? 0;
  const linear = poseLinearOf(pose);
  if (linear === null && rotation === 0) return Math.max(Math.abs(box.width * sx), Math.abs(box.height * sy)) * dpr;
  const cos = Math.cos(rotation), sin = Math.sin(rotation);
  const a = linear?.[0] ?? 1, b = linear?.[1] ?? 0;
  const c = linear?.[2] ?? 0, d = linear?.[3] ?? 1;
  const width = Math.abs(box.width) * Math.hypot((a * cos - b * sin) * sx, (a * sin + b * cos) * sy);
  const height = Math.abs(box.height) * Math.hypot((c * cos - d * sin) * sx, (c * sin + d * cos) * sy);
  return Math.max(width, height) * dpr;
}

function prevIndexIn(r: Resolved, before: LodPick, size: number): number {
  const index = r.picks.indexOf(before);
  if (index >= 0) return index;
  let first = -1;
  for (let i = 0; i < r.picks.length; i++) {
    if (r.picks[i]!.rung !== before.rung) continue;
    if (first < 0) first = i;
    const down = Math.min(r.h.down, r.h.up);
    if ((i === 0 || !(size < r.from[i]! * down))
      && (i === r.from.length - 1 || !(size >= r.from[i + 1]! * r.h.up))) return i;
  }
  return first;
}

/** Whether two picks draw a node the same way. */
const samePick = (a: LodPick, b: LodPick): boolean => a === b || (a.rung === b.rung && a.skip === b.skip);

/** The change of rung a node that showed `before` and now shows `pick` is in the middle of, or null for none. A change
 *  back to the rung it came from turns round where it stands: the same two alphas, and the same drawing on top. */
function fadeNow(held: LodFade | undefined, before: LodPick | undefined, pick: LodPick, ms: number, now: number): LodFade | null {
  let fade = held;
  if (before !== undefined && !samePick(before, pick)) {
    const turning = fade !== undefined && samePick(fade.from, pick);
    const back = turning ? Math.max(0, ms - (now - fade!.since)) : 0;
    // What was on top stays there: the old drawing is now the one the change came from.
    fade = { from: before, since: now - back, duration: ms, ...(turning && !fade!.oldOnTop ? { oldOnTop: true } : {}) };
  }
  return fade !== undefined && now - fade.since < ms ? fade : null;
}

const ladderIn = createPart((order: ReturnType<typeof evaluationOrder>) => order.some((r) => r.entry.ladder !== undefined));

/** Whether any painter `shapes` resolves declares a ladder, memoized on its evaluation order. */
function anyLadderIn(shapes: NodeShapes = defaultNodeShapes): boolean {
  return ladderIn(evaluationOrder(effectiveShapes(shapes)));
}

/** What {@link createLodWalk} takes. */
export interface LodWalkArgs<TNode, TPose> {
  shapes?: NodeShapes;
  dpr: number;
  state?: LodState;
  key?: string;
  options?: LodOptions;
  selected?: readonly string[];
  /** The world length of a node whose ladder says none, for a pose that is no 2D one. Default {@link poseSizeOf}. */
  sizeOf?: (node: TNode, pose: TPose) => number;
  /** Device pixels per world unit where a node is drawn, for a view in which that depends on where it is, as it does
   *  under perspective. Default the 2D view's, the same everywhere. */
  pixelsPerUnitAt?: (node: TNode, pose: TPose) => number;
  /** With `state`: lets a change of rung take `fadeMs`. Absent, each is made within the walk. */
  clock?: LodClock;
}

/** A walk given its own scale at each node (`pixelsPerUnitAt`), so its `pick` takes no view. */
export type ViewlessLodWalk<TNode, TPose> = Omit<LodWalk<TNode, TPose>, 'pick'> & {
  pick(node: TNode, pose: TPose): LodPick | null;
};

/**
 * The rung choice for one walk of a view drawn at `dpr` device pixels per CSS pixel, through
 * `shapes`. With `state` it reads the rung each node showed in the view's last walk under `key` for
 * hysteresis and records this walk's; without it, each node takes the rung its size reaches, which
 * is what a render with no previous frame (an export, a tile bake) wants. Undefined when no node can
 * have more than one rung and none declares its own.
 */
export function createLodWalk<TNode extends LadderNode, TPose>(
  args: LodWalkArgs<TNode, TPose> & { pixelsPerUnitAt: (node: TNode, pose: TPose) => number },
): ViewlessLodWalk<TNode, TPose>;
export function createLodWalk<TNode extends LadderNode, TPose>(args: LodWalkArgs<TNode, TPose>): LodWalk<TNode, TPose>;
export function createLodWalk<TNode extends LadderNode, TPose>(
  args: LodWalkArgs<TNode, TPose>,
): LodWalk<TNode, TPose> & ViewlessLodWalk<TNode, TPose> {
  const { shapes, dpr, state, options } = args;
  const collapse = options?.collapseBelowPx;
  const collapsed = collapse === undefined ? null : collapseRungs(collapse);
  const ladders = anyLadderIn(shapes);
  const rec = state?.begin(args.key ?? 'scene');
  const { clock } = args;
  let still: boolean | undefined;
  const msOf = (duration: number): number => options?.fadeMs ?? (duration > 0 && !(still ??= clock!.reducedMotion()) ? duration : 0);
  let lastView: View | undefined;
  let pxPerUnit = 0;
  return {
    ...(args.selected ? { selected: args.selected } : {}),
    pick(node: TNode, pose: TPose, view?: View) {
      const before = rec?.prev(node.id);
      if (rec?.replay && before !== undefined) return paintedLodPick(before, rec.fadeOf?.(node.id));
      const own = node.lod;
      const group = collapse !== undefined && collapses(node);
      if (before === undefined && own === undefined && !ladders && !group) return null;
      const ladder = ladders ? findNodeShape(node as never, shapes)?.ladder as Ladder | undefined : undefined;
      const r = own !== undefined ? nodeLodRungs(own, ladder)
        : ladder !== undefined ? ladderRungs(ladder)
        : group ? collapsed : null;
      const implicit = r === null || r.picks.length === 0 || (r.picks.length === 1 && plainFull(r.picks[0]!));
      if (implicit && before === undefined) return null;
      let wanted = FULL_PICK;
      if (!implicit) {
        let size: number;
        if (view && !r.sizeOf && !args.sizeOf && !args.pixelsPerUnitAt) {
          size = projectedPoseSize(pose, view, dpr);
        } else {
          const world = r.sizeOf ? r.sizeOf(node as never, pose) : args.sizeOf ? args.sizeOf(node, pose) : poseSizeOf(pose);
          if (world === Infinity || Number.isNaN(world)) size = Infinity;
          else {
            if (args.pixelsPerUnitAt) pxPerUnit = args.pixelsPerUnitAt(node, pose);
            else if (view && view !== lastView) { lastView = view; pxPerUnit = pixelScaleAt(view, dpr); }
            size = world * pxPerUnit;
          }
        }
        if (size === Infinity || Number.isNaN(size)) wanted = r.picks[r.picks.length - 1]!;
        else {
          const prev = before === undefined ? -1 : prevIndexIn(r, before, size);
          wanted = r.picks[rungIndexAt(r.from, size, prev, r.h)]!;
        }
      }
      const ms = clock && rec?.recordFade ? msOf(r?.fadeMs ?? ladder?.fadeMs ?? 0) : 0;
      let held = ms > 0 ? rec?.fadeOf?.(node.id) : undefined;
      if (held?.duration !== undefined && held.duration !== ms) {
        const now = clock!.now;
        const elapsed = Math.max(0, now - held.since);
        held = { ...held, since: now - elapsed / held.duration * ms, duration: ms };
      }
      const active = held && clock!.now - held.since < ms ? held : undefined;
      // A third rung waits its turn so the visible pair never jumps.
      const pick = active && before && !samePick(active.from, wanted) ? before : wanted;
      const fade = ms > 0 ? fadeNow(active, before, pick, ms, clock!.now) : null;
      if (implicit && fade === null) return null;
      rec?.record(node.id, pick);
      if (fade === null) return pick;
      const t = Math.max(0, clock!.now - fade.since) / ms;
      rec!.recordFade!(node.id, fade.t === t ? fade : { ...fade, t });
      return { ...pick, fade: { from: fade.from, t, ...(fade.oldOnTop ? { oldOnTop: true } : {}) } };
    },
    paintedOver(id, commands, indexed) { rec?.recordOver?.(id, commands, indexed); },
    end() { rec?.end(); },
  };
}
