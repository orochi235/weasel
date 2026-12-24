import { useCallback, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type Ref, type RefObject } from 'react';
import type { EventModifiers } from '@weasel-js/gestures';
import { useKitSetting, useLatest } from '@weasel-js/react';
import { after } from '@weasel-js/registry';
import { swallowNextClick, type ControlDrag, type ControlDragRun, type ModifierState } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import type { DropMark, ResolvedDrop, TreeDropTarget } from '../../dropTarget';
import type { ReorderGhost } from '../../useReorderDragList';
import { draggedIdsFor, isNoopMove, landsInside, staysPut } from './treeMoves';
import type { TreeNode } from './Tree';
import { holdPointer } from '../../holdPointer';
import { modsOf } from '../../useReorderDragList';
import { useOutsideDrop, type TreeDropHandle } from './useOutsideDrop';
import { isContextPress, isInControlWithin, modHeld } from '@weasel-js/gestures';
import { dropAt, type TreeDragRow } from './treeDropAt';
import { pressBoundary } from './TreeRowLead';
import type {} from '../../kitSettings';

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

/** What a drag does with these modifiers held, in a tree taking what `takes` has handlers for. */
function effectFor(mods: ModifierState, takes: Pick<UseTreeDragOptions, 'onCopy' | 'onLink'>): TreeDragEffect {
  if (!mods.alt) return 'move';
  if (modHeld({ metaKey: mods.meta, ctrlKey: mods.ctrl }) && takes.onLink) return 'link';
  return takes.onCopy ? 'copy' : 'move';
}

/** Whether a client point is off `box`. */
const outsideOf = (box: HTMLElement, x: number, y: number): boolean => {
  const r = box.getBoundingClientRect();
  return x < r.left || x > r.right || y < r.top || y > r.bottom;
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

/** The tree hears no press itself: each row's handler starts its drag, so what a row holds can keep a press from it. */
const NO_DRAGS: readonly ControlDrag[] = [];

/** Pointer drag-to-reorder for `Tree`. Inert unless `enabled`. */
export function useTreeDrag(opts: UseTreeDragOptions) {
  const o = useLatest({ ...opts, hoverExpandMs: useKitSetting('tree.hoverExpandMs') ?? HOVER_EXPAND_MS });
  const pressed = useRef(false);
  const hover = useHoverExpand();
  const [state, setState] = useState<TreeDragState>(IDLE);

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

  // The drag in flight as last asked about outside the tree, and whether what is there said it would take it.
  const outside = useRef<{ ids: readonly string[]; effect: TreeDragEffect; taken: boolean } | null>(null);
  const leaveOutside = useCallback(() => {
    const left = outside.current;
    outside.current = null;
    if (left) o.current.onDragOutside?.(left.ids, null, left.effect);
  }, [o]);

  const external = useOutsideDrop({ at: opts.externalDrag, resolve, handle: opts.dropRef, held: opts.held });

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
      // Null until it drags; empty where a hold refused it then.
      let ids: string[] | null = null;

      const update = ({ x, y }: { x: number; y: number }, how: TreeDragEffect, dragged: string[]) => {
        const out = outsideOf(box, x, y);
        // Asked at all, it is told when the drag comes back or ends, whatever it answered.
        const asked = out && o.current.onDragOutside !== undefined;
        const taken = asked && o.current.onDragOutside!(dragged, { x, y }, how) === true;
        if (asked) outside.current = { ids: dragged, effect: how, taken };
        else leaveOutside();
        const hit = taken ? null : resolve(dragged, x, y, how);
        const into = hit?.mark?.where === 'into' ? hit.mark.id : null;
        hover.aim(into && !o.current.expanded.has(into) ? into : null, o.current.hoverExpandMs, (row) => o.current.expand(row));
        setState({
          dragging: dragged,
          effect: how,
          mark: hit?.mark ?? null,
          // A row's height down, so the row the pointer is on, in this tree or one like it, is clear of the ghost.
          ghost: { ids: dragged, left: x + GHOST_OFFSET, top: y + Math.max(GHOST_OFFSET, rect.height), width: rect.width },
          pointer: { x, y, outside: out },
        });
      };
      const drop = ({ x, y }: { x: number; y: number }, how: TreeDragEffect, dragged: string[]) => {
        if (outside.current?.taken) {
          o.current.onDropOutside?.(dragged, { x, y }, how);
          return;
        }
        const hit = resolve(dragged, x, y, how);
        if (hit) o.current[how === 'link' ? 'onLink' : how === 'copy' ? 'onCopy' : 'onMove']?.(dragged, hit.target);
      };
      const move: ControlDragRun['move'] = (to, { modifiers }) => {
        ids ??= o.current.held ? [] : draggedIdsFor(o.current.nodes, o.current.selected, id);
        if (ids.length > 0) update(to, effectFor(modifiers, o.current), ids);
      };
      return {
        move,
        end(_, release, why) {
          // Ended before the caller hears of it, since what it does with a drop may throw.
          pressed.current = false;
          letGo?.();
          hover.clear();
          setState(IDLE);
          try {
            if (release) {
              ids ??= o.current.held ? [] : draggedIdsFor(o.current.nodes, o.current.selected, id);
              if (ids.length > 0) drop(release.at, effectFor(release.ctx.modifiers, o.current), ids);
            }
          } finally {
            leaveOutside();
          }
          if (why !== 'click' || linked) return;
          try { o.current.onPress(id, mods); }
          finally { swallowNextClick(box, { keepDefault: true }); }
        },
        // A hold that starts mid-drag ends the drag, as it would refuse the press that began it: nothing lands, by any effect.
        live: () => !(o.current.held && ids !== null && ids.length > 0),
      };
    },
  });
  const start = useControlDrags(opts.container, NO_DRAGS);
  const onPointerDown = (id: string, e: ReactPointerEvent<HTMLElement>) => { start(e, [rowDrag(id, e.currentTarget)]); };

  return { state: state.mark || !external ? state : { ...state, mark: external.mark ?? null }, onPointerDown };
}
