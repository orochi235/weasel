/**
 * Reorder: dragging one item of a drawn sequence — boxes in a row, rows in a
 * column, the members of a cluster — to another place in it. The item follows
 * the pointer along the sequence's axis and lands in the gap nearest its
 * middle. A `'bar'` drag marks that gap with an insertion bar; a `'slide'`
 * drag slides the other items into the places they would take. Either way
 * the release hands the move to a commit, and nothing is written to the scene.
 */
import { worldToLocal, type Contribution, type FeaturePreset } from '@weasel-js/core';
import {
  ActionDisabledReason, type Action, type ActionDeps, type GestureBinding, type InvocationCtx, type NodeId,
  type OngoingHandle, type OngoingOverlay,
} from '@weasel-js/routing';
import { bodyPredicate, type TargetPredicate } from '@weasel-js/gestures';
import { localToWorld } from '@weasel-js/core/engine';
import { rectContainsPoint, maxOf, minOf, type Rect, type Point as Vec2 } from '@weasel-js/geom';
import { isNoopDrop, moveItems, nearestGap } from '@weasel-js/ui-input';
import { captureCarried, carriedBy, slideOthers } from './reorderSlide';
import { REORDER_FRAME, type FramedReorderSlots } from './reorderFrame';

/** The action that drags an item of a sequence to another place in it. */
export const REORDER_ACTION_ID = 'diagram.reorder';

/** One item of a sequence, in the slots' coordinate frame. */
export interface ReorderItem {
  /** The scene node drawn for it. */
  id: string;
  bounds: Rect;
  /** Where a press picks it up. Default `bounds`; `null` never picks it up, though it keeps its gaps. */
  grip?: Rect | null;
  /** The scene nodes that move with it, in either `show` mode. Default `[id]`. */
  carries?: readonly string[];
}

/** A place an item can land: before `items[index]`, or after the last at `items.length`. */
export interface ReorderGap {
  index: number;
  /** The insertion bar's two ends. */
  a: Vec2;
  b: Vec2;
}

/** A drawn sequence: its items in order along `axis`, and the gaps between them. */
export interface ReorderSlots {
  axis: 'x' | 'y';
  items: readonly ReorderItem[];
  gaps: readonly ReorderGap[];
  /** The id of the item the press picks up, where whoever built the slots knows it. It wins over every `grip` and
   *  `bounds`. Default: the first item whose grip holds the press. */
  picked?: string;
  /** The id of what the sequence belongs to, handed back in {@link ReorderMove.sequence}. */
  sequence?: string;
}

/** The item at index `from` dropped in gap `to`, and every item's id in the order that leaves. */
export interface ReorderMove {
  id: string;
  from: number;
  to: number;
  order: readonly string[];
  /** The `sequence` of the slots the drag picked from. */
  sequence?: string;
}

/** Options for {@link createReorderAction}. */
export interface ReorderOptions {
  /** Default {@link REORDER_ACTION_ID}. */
  id?: string;
  /** Default 'Reorder'. */
  label?: string;
  /** The sequence a press at `at` picks from, as drawn now, or `null` when there is none. */
  slots: (deps: ActionDeps, at: Vec2) => ReorderSlots | null;
  /** Deps `slots` reads beyond `scene`. */
  requires?: Action['requires'];
  /**
   * `'bar'` (default) carries the item and draws an insertion bar at its
   * gap. `'slide'` carries everything each item `carries` as pose overrides,
   * so what derives from them follows, and slides the others into place; the
   * overrides stay after a commit until the scene next changes.
   */
  show?: 'bar' | 'slide';
  /** Where a drag of `item` stays a reorder, in the slots' coordinate frame. A move outside it hands the drag off (`'pass'` from
   *  `OngoingHandle.onMove`) to whatever else would have taken the press, a move for one, and drops this
   *  drag's preview. `null`, or the default, keeps every move a reorder. */
  region?: (deps: ActionDeps, item: ReorderItem, slots: ReorderSlots) => Rect | null;
  /** Asked on release: whether the sequence picked from still holds the same items. Where not, the drop changes
   *  nothing and its preview goes. Default: it does. */
  stands?: (deps: ActionDeps, item: ReorderItem, slots: ReorderSlots) => boolean;
  /** Whether a drop may land. The bar draws refused, or nothing slides, where not. Default: every drop. */
  canDrop?: (move: ReorderMove) => boolean;
  /** Called once, on release over a gap that is not the item's own and that `canDrop` allows. */
  commit: (move: ReorderMove, ctx: InvocationCtx) => void;
}

const END_GAP = 24;

/**
 * The slots of items laid out in order along `axis`: a gap halfway between
 * each pair, its bar spanning both across the axis, and one beyond each end,
 * as far out as the nearest interior gap's half, or `END_GAP / 2` with none.
 */
export function slotsAlong(axis: 'x' | 'y', items: readonly ReorderItem[]): ReorderSlots {
  const [along, across, size, depth] = axis === 'x' ? ['x', 'y', 'width', 'height'] as const : ['y', 'x', 'height', 'width'] as const;
  const lo = (b: Rect) => b[along];
  const hi = (b: Rect) => b[along] + b[size];
  const bar = (at: number, boxes: readonly Rect[]): Pick<ReorderGap, 'a' | 'b'> => {
    const from = minOf(boxes, (b) => b[across]);
    const to = maxOf(boxes, (b) => b[across] + b[depth]);
    const point = (c: number) => (axis === 'x' ? { x: at, y: c } : { x: c, y: at });
    return { a: point(from), b: point(to) };
  };
  const boxes = items.map((i) => i.bounds);
  const halves = boxes.slice(1).map((b, k) => (lo(b) - hi(boxes[k]!)) / 2);
  const gaps: ReorderGap[] = [];
  if (boxes.length === 0) return { axis, items, gaps };
  gaps.push({ index: 0, ...bar(lo(boxes[0]!) - (halves[0] ?? END_GAP / 2), [boxes[0]!]) });
  for (let k = 1; k < boxes.length; k++) gaps.push({ index: k, ...bar(hi(boxes[k - 1]!) + halves[k - 1]!, [boxes[k - 1]!, boxes[k]!]) });
  const last = boxes[boxes.length - 1]!;
  gaps.push({ index: boxes.length, ...bar(hi(last) + (halves[halves.length - 1] ?? END_GAP / 2), [last]) });
  return { axis, items, gaps };
}

/** What a drag holds once it has picked an item. */
interface Held {
  slots: ReorderSlots;
  from: number;
  item: ReorderItem;
}

function pickAt(slots: ReorderSlots | null, at: Vec2): { from: number; item: ReorderItem } | null {
  if (slots === null) return null;
  const { items, picked, [REORDER_FRAME]: transform } = slots as FramedReorderSlots;
  const point = transform === undefined ? at : worldToLocal(transform, at.x, at.y);
  const from = items.findIndex((i) => (picked !== undefined
    ? i.id === picked
    : point !== null && i.grip !== null && rectContainsPoint(i.grip ?? i.bounds, point.x, point.y)));
  return from < 0 ? null : { from, item: items[from]! };
}

/** The gap nearest the carried item's middle, moved `by` along the axis, or
 *  `null` for one beside the item, where a drop changes nothing. */
function gapAt(held: Held, by: number): ReorderGap | null {
  const { axis, gaps } = held.slots;
  const size = axis === 'x' ? 'width' : 'height';
  const mid = held.item.bounds[axis] + held.item.bounds[size] / 2 + by;
  const best = gaps[nearestGap(gaps.map((g) => g.a[axis]), mid)];
  return best === undefined || isNoopDrop([held.from], best.index, held.slots.items.length) ? null : best;
}

function moveOf(held: Held, gap: ReorderGap): ReorderMove {
  const order = moveItems(held.slots.items.map((i) => i.id), [held.from], gap.index);
  const { sequence } = held.slots;
  return { id: held.item.id, from: held.from, to: gap.index, order, ...(sequence !== undefined ? { sequence } : {}) };
}

/** The `diagram.reorder` action: an ongoing drag carrying one item of a sequence. */
export function createReorderAction(opts: ReorderOptions): Action {
  const { canDrop = () => true, show = 'bar' } = opts;
  return {
    id: opts.id ?? REORDER_ACTION_ID,
    label: opts.label ?? 'Reorder',
    group: 'diagram',
    requires: ['scene', ...(opts.requires ?? [])],
    cursor: 'grab',
    activeCursor: 'grabbing',
    enabled: (deps, at) => (deps === undefined || at === undefined || pickAt(opts.slots(deps, at), at) !== null
      ? true
      : ActionDisabledReason.NotApplicable),
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx): OngoingHandle {
        const start = { x: (ctx.drag?.start ?? ctx.world).x, y: (ctx.drag?.start ?? ctx.world).y };
        const slots = opts.slots(ctx.deps, start);
        const picked = pickAt(slots, start);
        if (slots === null || picked === null) return {};
        const held: Held = { slots, ...picked };
        const { axis, [REORDER_FRAME]: transform } = slots as FramedReorderSlots;
        const inFrame = (at: Vec2) => transform === undefined ? at : worldToLocal(transform, at.x, at.y) ?? at;
        const toWorld = (p: Vec2) => transform === undefined ? p : localToWorld(transform, p.x, p.y);
        const alongStart = inFrame(start)[axis];
        const offset = (at: Vec2) => inFrame(at)[axis] - alongStart;
        const region = opts.region?.(ctx.deps, held.item, slots) ?? null;
        const leaves = (at: Vec2) => {
          if (region === null) return false;
          const point = inFrame(at);
          return !rectContainsPoint(region, point.x, point.y);
        };
        let by = offset(ctx.world);
        let open = true;
        const landing = (gap: ReorderGap | null): ReorderMove | null => {
          if (gap === null) return null;
          const move = moveOf(held, gap);
          return canDrop(move) ? move : null;
        };
        let gap = gapAt(held, by);
        let move = landing(gap);
        const track = (at: Vec2) => {
          by = offset(at);
          gap = gapAt(held, by);
          move = landing(gap);
        };
        const finish = (endCtx: InvocationCtx, reason: 'commit' | 'cancel'): ReorderMove | null => {
          open = false;
          return reason === 'commit' && !leaves(endCtx.world) && (opts.stands?.(ctx.deps, held.item, slots) ?? true)
            ? landing(gapAt(held, offset(endCtx.world)))
            : null;
        };

        if (show === 'slide') {
          const slide = ctx.deps.scene === undefined ? null : slideOthers(ctx.deps.scene, held.slots, held.item.id);
          return {
            kind: 'diagram-reorder',
            onMove(moveCtx: InvocationCtx): void | 'pass' {
              if (leaves(moveCtx.world)) return 'pass';
              track(moveCtx.world);
              slide?.show(move?.order ?? null, by);
            },
            onEnd(endCtx, reason): void {
              const move = finish(endCtx, reason);
              if (move === null) {
                slide?.drop();
                return;
              }
              slide?.show(move.order, offset(endCtx.world));
              const release = slide?.keep();
              try {
                opts.commit(move, { ...endCtx, deps: ctx.deps });
              } catch (error) {
                release?.();
                throw error;
              }
            },
          };
        }

        const carried = carriedBy(held.item);
        const poses = ctx.deps.scene === undefined ? null : captureCarried(ctx.deps.scene, held.item, axis, transform);
        return {
          kind: 'diagram-reorder',
          onMove(moveCtx: InvocationCtx): void | 'pass' {
            if (leaves(moveCtx.world)) return 'pass';
            track(moveCtx.world);
          },
          previewIds: () => (open && poses !== null && poses.size > 0 ? [...poses.keys()] : null),
          previewPose: (id) => (open ? poses?.get(id as NodeId)?.(by) ?? null : null),
          previewOpaqueIds: () => [...carried],
          overlay(): OngoingOverlay | null {
            if (!open || gap === null) return null;
            return { kind: 'polyline', points: [toWorld(gap.a), toWorld(gap.b)], role: move !== null ? 'insert' : 'refused' };
          },
          onEnd(endCtx, reason): void {
            const move = finish(endCtx, reason);
            if (move !== null) opts.commit(move, { ...endCtx, deps: ctx.deps });
          },
        };
      },
    },
  };
}

// Matches every press, as a bare drag does, but ranks a step above one, so it
// is asked before an ambient pan; the action declines off an item's grip.
export const ANYWHERE = bodyPredicate(() => true);

/** The binding that starts a reorder: a drag pressed on `on`, by default anywhere; the action declines off an item's grip. */
export function reorderBinding(actionId: string = REORDER_ACTION_ID, on: TargetPredicate = ANYWHERE): GestureBinding {
  return { spec: { kind: 'drag', target: { kindOf: on } }, actionId, opts: { id: on === ANYWHERE ? `${actionId}.drag` : `${actionId}.bodyDrag` } };
}

/** The reorder action and its binding, to pass as `ambient`. */
export function createReorderContribution(opts: ReorderOptions & { on?: TargetPredicate }): Contribution {
  const actionId = opts.id ?? REORDER_ACTION_ID;
  return {
    id: `weasel-diagram-reorder:${actionId}`,
    eligibility: { always: true },
    actions: [createReorderAction({ ...opts, id: actionId })],
    bindings: [reorderBinding(actionId, opts.on)],
  };
}

/**
 * The reorder as a preset, to pass in `features` beside `move`: its drag is
 * tried ahead of the move's on the same press, so a press on an item reorders
 * and one anywhere else moves, and a drag carried out of `region` hands off
 * to the move. Passed as `ambient` instead, the move takes every press first.
 */
export function createReorderPreset(opts: ReorderOptions & { on?: TargetPredicate }): FeaturePreset {
  const { actions = [], ...entry } = createReorderContribution(opts);
  return {
    id: entry.id,
    label: opts.label ?? 'Reorder',
    refines: ['move'],
    // The move's own rule: an action with one is ranked ahead of one without, whatever order they register in.
    actions: actions.map((a) => (a.id === (opts.id ?? REORDER_ACTION_ID) ? { ...a, eligible: { capability: 'selection.transform' } } : a)),
    ambient: () => entry,
  };
}
