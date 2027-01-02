import { useCallback, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type Ref, type RefObject } from 'react';
import type { EventModifiers } from '@weasel-js/gestures';
import { useKitSetting, useLatest } from '@weasel-js/react';
import { after } from '@weasel-js/registry';
import { swallowNextClick, type ControlDrag, type ModifierState } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import { sameMark, type DropMark, type ResolvedDrop, type TreeDropTarget } from '../../dropTarget';
import type { ReorderGhost } from '../../useReorderDragList';
import { draggedIdsFor, isNoopMove, landsInside, nodeById, stillCarried, staysPut } from './treeMoves';
import type { TreeNode } from './Tree';
import { holdPointer } from '../../holdPointer';
import { modsOf } from '../../useReorderDragList';
import { useOutsideDrop, type TreeDropHandle } from './useOutsideDrop';
import { isContextPress, isInControlWithin, modHeld } from '@weasel-js/gestures';
import { dropAt, type TreeDragRow } from './treeDropAt';
import { pressBoundary } from './TreeRowLead';
import type {} from '../../kitSettings';
import { clippedAt } from '../../clippedAt';
import { onScrollAround } from '../../onScrollAround';
import { edgeScrollBoxes } from '../../edgeScrollBoxes';
import { useEdgeAutoScroll, type EdgeAutoScrollRun } from '../../useEdgeAutoScroll';

export type { TreeDragRow } from './treeDropAt';

export const HOVER_EXPAND_MS = 600;
/** How far the ghost's corner sits from the pointer, so what is under the pointer stays visible. */
const GHOST_OFFSET = 10;

/**
 * What a drag would do with its rows where it lands. `copy`, with Alt held in a tree that takes copies, and
 * `link`, with Alt and Cmd (Ctrl off Apple platforms) held in one that takes links, both leave the rows where they are.
 */
export type TreeDragEffect = 'move' | 'copy' | 'link';

export interface UseTreeDragOptions {
  /** Rows move by drag: the tree has an `onMove`, and is not held. False ends a drag in flight, which lands nowhere. */
  enabled: boolean;
  nodes: readonly TreeNode[];
  visible: readonly TreeDragRow[];
  expanded: ReadonlySet<string>;
  selected: ReadonlySet<string>;
  container: RefObject<HTMLElement | null>;
  rowEl(id: string): HTMLElement | undefined;
  canDrop?(ids: readonly string[], target: TreeDropTarget, effect: TreeDragEffect): boolean;
  onMove?(ids: string[], target: TreeDropTarget): void;
  onCopy?(ids: string[], target: TreeDropTarget): void;
  onLink?(ids: string[], target: TreeDropTarget): void;
  onDragOutside?(ids: readonly string[], point: { x: number; y: number } | null, effect: TreeDragEffect): boolean;
  onDropOutside?(ids: string[], point: { x: number; y: number }, effect: TreeDragEffect): void;
  externalDrag?: { x: number; y: number } | null;
  /** The tree is disabled or read-only, and takes no drop from outside it either. */
  held: boolean;
  dropRef?: Ref<TreeDropHandle>;
  /** A press released without dragging — the row's activation. */
  onPress(id: string, mods: EventModifiers): void;
  expand(id: string): void;
}

export interface TreeDragState {
  dragging: readonly string[] | null;
  /** What the drag in flight would do. */
  effect: TreeDragEffect;
  mark: DropMark | null;
  ghost: ReorderGhost | null;
  /** The pointer, in client space, and whether it is off the tree's box. */
  pointer: { x: number; y: number; outside: boolean } | null;
}

const IDLE: TreeDragState = { dragging: null, effect: 'move', mark: null, ghost: null, pointer: null };

/** Whether two states draw the same; the ghost follows from the rest. */
const sameDrag = (a: TreeDragState, b: TreeDragState): boolean => a === b ||
  a.effect === b.effect && sameMark(a.mark, b.mark)
  && a.pointer?.x === b.pointer?.x && a.pointer?.y === b.pointer?.y && a.pointer?.outside === b.pointer?.outside
  && a.dragging?.length === b.dragging?.length && !!a.dragging?.every((id, i) => id === b.dragging![i]);

interface Point { x: number; y: number }

/** What a drag does with these modifiers held, in a tree taking what `takes` has handlers for. */
function effectFor(mods: ModifierState, takes: Pick<UseTreeDragOptions, 'onCopy' | 'onLink'>): TreeDragEffect {
  if (!mods.alt) return 'move';
  if (modHeld({ metaKey: mods.meta, ctrlKey: mods.ctrl }) && takes.onLink) return 'link';
  return takes.onCopy ? 'copy' : 'move';
}

/** Whether a client point is off `box` as it shows: outside it, or where something it scrolls in clips it away. */
const outsideOf = (box: HTMLElement, x: number, y: number): boolean => {
  const r = box.getBoundingClientRect();
  return x < r.left || x > r.right || y < r.top || y > r.bottom || clippedAt(box, x, y);
};

/** Opens a closed row once a drag has rested over it: `aim` at the row a drop would go into, or at null. */
function useHoverExpand() {
  const hover = useRef<{ id: string; cancel: () => void } | null>(null);
  const clear = useCallback(() => {
    hover.current?.cancel();
    hover.current = null;
  }, []);
  const aim = useCallback((into: string | null, delayMs: number, expand: (id: string) => void) => {
    if (into === null) { clear(); return; }
    if (hover.current?.id === into) return;
    clear();
    hover.current = { id: into, cancel: after(delayMs, () => expand(into)) };
  }, [clear]);
  return useMemo(() => ({ aim, clear }), [aim, clear]);
}

/** Whether a drag resting on row `id` can open it: a closed branch, and not a disabled one. */
function opensAt({ visible, expanded }: UseTreeDragOptions, id: string): boolean {
  const node = visible.find((v) => v.node.id === id)?.node;
  return !!node?.children && !node.disabled && !expanded.has(id);
}

/** The rows a drag from a press on row `id` picks up as it starts, which the tree may have changed since the press. */
function pickedUp({ enabled, nodes, selected }: UseTreeDragOptions, id: string): readonly string[] {
  const source = nodeById(nodes, id);
  return enabled && source && !staysPut(source) ? draggedIdsFor(nodes, selected, id) : [];
}

/** The tree hears no press itself: each row's handler starts its drag, so what a row holds can keep a press from it. */
const NO_DRAGS: readonly ControlDrag[] = [];

/** Where a drop on the tree lands, and what one of a drag's rows would do, inside the tree or outside it. */
function useDropJudge(o: { readonly current: UseTreeDragOptions }) {
  // Off the tree's box nothing lands, whether the drag began in the tree or outside it.
  const resolve = useCallback((ids: readonly string[], x: number, y: number, effect: TreeDragEffect = 'move'): ResolvedDrop | null => {
    const { visible, expanded, rowEl, nodes, canDrop, container } = o.current;
    const box = container.current;
    if (!box || outsideOf(box, x, y)) return null;
    const hit = dropAt(visible, rowEl, expanded, x, y);
    // A copy or a link dropped where its original sits is a second row beside it, and not nothing.
    if (landsInside(nodes, ids, hit.target) || (effect === 'move' && isNoopMove(nodes, ids, hit.target))) return null;
    if (canDrop && !canDrop(ids, hit.target, effect)) return null;
    return hit;
  }, [o]);

  // The drag in flight as whatever is outside the tree was last asked about it.
  const outside = useRef<{ ids: readonly string[]; effect: TreeDragEffect; asked: NonNullable<UseTreeDragOptions['onDragOutside']> } | null>(null);
  const leaveOutside = useCallback(() => {
    const left = outside.current;
    outside.current = null;
    if (left) (o.current.onDragOutside ?? left.asked)(left.ids, null, left.effect);
  }, [o]);

  /**
   * What letting go of the rows a drag picked up would do at a client point, by the tree as it is now: every answer a
   * drag gives comes from here, since the tree can change under it. It carries nothing while one of them is missing. What is outside is asked only where `asks`.
   */
  const judge = (carried: readonly string[], { x, y }: Point, effect: TreeDragEffect, asks: boolean) => {
    const { nodes, container, onDragOutside } = o.current;
    const { ids, whole } = stillCarried(nodes, carried);
    const lands = whole && ids.length > 0;
    const out = container.current !== null && outsideOf(container.current, x, y);
    let taken = false;
    if (!lands || !out || !onDragOutside) leaveOutside();
    else if (asks) {
      // Asked at all, it is told when the drag comes back or ends, whatever it answered.
      outside.current = { ids, effect, asked: onDragOutside };
      taken = onDragOutside(ids, { x, y }, effect) === true;
    }
    return { ids: whole ? ids : [], out, taken, hit: lands ? resolve(ids, x, y, effect) : null };
  };

  return { resolve, judge, leaveOutside };
}

/** Pointer drag-to-reorder for `Tree`. Inert unless `enabled`. */
export function useTreeDrag(opts: UseTreeDragOptions) {
  const o = useLatest({ ...opts, hoverExpandMs: useKitSetting('tree.hoverExpandMs') ?? HOVER_EXPAND_MS });
  const pressed = useRef(false);
  const hover = useHoverExpand();
  const autoScroll = useEdgeAutoScroll(opts.container);
  const [state, setState] = useState<TreeDragState>(IDLE);
  const drawn = useRef(state);
  const draw = (next: TreeDragState) => {
    if (sameDrag(drawn.current, next)) return;
    drawn.current = next;
    setState(next);
  };

  const { resolve, judge, leaveOutside } = useDropJudge(o);
  const external = useOutsideDrop({ at: opts.externalDrag, container: opts.container, resolve, handle: opts.dropRef, held: opts.held });

  /** Judges and draws the drag in flight again, where the pointer last was. */
  const refresh = useRef<(() => void) | null>(null);

  /** The drag of the row `id` drawn as `rowBox`. */
  const rowDrag = (id: string, rowBox: HTMLElement): ControlDrag => ({
    id: 'tree.row.move',
    label: 'Move row',
    opens: 'travel',
    begin({ element, event }) {
      const { enabled, container, visible } = o.current;
      const box = container.current;
      const node = visible.find((v) => v.node.id === id)?.node;
      if (!enabled || !box || pressed.current || isContextPress(event) || staysPut(node)) return null;
      if (element.closest('[data-tree-twisty]') || isInControlWithin(element, pressBoundary(element, rowBox))) return null;
      pressed.current = true;
      const mods = modsOf(event);
      // A linked row's click must land on its link, so the press is not captured until it is a drag. TreeRowLink takes
      // that click: activation and focus on the row for a plain one, the browser's under Cmd, Ctrl or Alt.
      const linked = node?.href != null;
      const letGo = linked ? null : holdPointer(box, event.pointerId);
      const rect = rowBox.getBoundingClientRect();
      // What it picked up: null until it drags; empty where the tree would by then refuse a press on the row.
      let carried: readonly string[] | null = null;
      const pickUp = () => (carried ??= pickedUp(o.current, id));

      let last: { at: Point; modifiers: ModifierState } | null = null;
      // Scrolls the tree's boxes while the drag dwells at an edge; started by the first move.
      let scroll: EdgeAutoScrollRun | null = null;
      let stopHearing: (() => void) | null = null;

      /** Draws the drag where the pointer last was, and answers the closed row it would open by resting there. */
      const show = (asks: boolean): string | null => {
        if (!last) return null;
        const { at, modifiers } = last;
        const effect = effectFor(modifiers, o.current);
        const { ids, out, hit } = judge(pickUp(), at, effect, asks);
        const into = hit?.mark?.where === 'into' && opensAt(o.current, hit.mark.id) ? hit.mark.id : null;
        hover.aim(into, o.current.hoverExpandMs, (row) => { if (show(false) === row) o.current.expand(row); });
        draw(ids.length === 0 ? IDLE : {
          dragging: ids,
          effect,
          mark: hit?.mark ?? null,
          // A row's height down, so the row the pointer is on, in this tree or one like it, is clear of the ghost.
          ghost: { ids, left: at.x + GHOST_OFFSET, top: at.y + Math.max(GHOST_OFFSET, rect.height), width: rect.width },
          pointer: { x: at.x, y: at.y, outside: out },
        });
        return into;
      };
      const drop = (at: Point, modifiers: ModifierState) => {
        const effect = effectFor(modifiers, o.current);
        const { ids, taken, hit } = judge(pickUp(), at, effect, true);
        if (taken) o.current.onDropOutside?.(ids, { x: at.x, y: at.y }, effect);
        else if (hit) o.current[effect === 'link' ? 'onLink' : effect === 'copy' ? 'onCopy' : 'onMove']?.(ids, hit.target);
      };
      return {
        move(at, { modifiers }) {
          last = { at, modifiers };
          refresh.current = () => { show(false); };
          show(true);
          if (!scroll) {
            const boxes = edgeScrollBoxes(box, 'y');
            scroll = autoScroll({ boxes: () => boxes, pointer: () => last?.at.y ?? null, onScroll: () => { show(false); } });
            // A wheel moves the rows under a pointer that stays where it is.
            stopHearing = onScrollAround(box, () => { show(false); });
          }
          scroll.poke();
        },
        end(_, release, why) {
          scroll?.stop();
          stopHearing?.();
          // Ended before the caller hears of it, since what it does with a drop may throw.
          refresh.current = null;
          pressed.current = false;
          letGo?.();
          hover.clear();
          draw(IDLE);
          try {
            if (release) drop(release.at, release.ctx.modifiers);
          } finally {
            leaveOutside();
          }
          if (why !== 'click' || linked) return;
          try { o.current.onPress(id, mods); }
          finally { swallowNextClick(box, { keepDefault: true, pointerId: event.pointerId }); }
        },
        // A tree that stops dragging its rows ends the drag, as it would refuse the press that began it.
        live: () => o.current.enabled || !carried?.length,
      };
    },
  });
  const start = useControlDrags(opts.container, NO_DRAGS);
  // Below `useControlDrags`, which ends a drag the render rules out.
  useLayoutEffect(() => { refresh.current?.(); });
  const onPointerDown = (id: string, e: ReactPointerEvent<HTMLElement>) => { start(e, [rowDrag(id, e.currentTarget)]); };

  return { state: state.mark || !external ? state : { ...state, mark: external }, onPointerDown };
}
