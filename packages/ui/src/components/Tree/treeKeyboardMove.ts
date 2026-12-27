import { useCallback, useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import type { TreeDropTarget } from '../../dropTarget';
import { arrowDir, isNudgeChord } from '@weasel-js/ui-input';
import { getOwn } from '@weasel-js/registry';
import { afterRenderWindow } from '../../renderWindow';
import { inlineDirection } from '../../useRovingTabIndex';
import type { TreeNode } from './Tree';
import { isNoopMove, keyboardTarget, landsInside, nodeById, nudgedIdsFor, staysPut, stillCarried, type KeyboardMove } from './treeMoves';
import type { TreeDragEffect } from './useTreeDrag';

const MOVE_KEYS: Record<string, KeyboardMove | undefined> = { ArrowUp: 'up', ArrowDown: 'down' };

export interface MoveKeyCtx {
  nodes: readonly TreeNode[];
  selected: ReadonlySet<string>;
  /** Whether the tree shows a branch open: it is, and so is every branch it is in. */
  showsOpen(id: string): boolean;
  /** Asks for a branch to open; false where it cannot. */
  expand(node: TreeNode): boolean;
  canDrop?(ids: readonly string[], target: TreeDropTarget, effect: TreeDragEffect): boolean;
  onMove(ids: string[], target: TreeDropTarget): void;
  /** Called with the moved node's id once a move is issued, so focus can follow it. */
  focusAfterMove(id: string): void;
}

/** Handles a key on the row `nodeId`; returns true when it was a move key (handled, default prevented). */
export type MoveKeyHandler = (e: KeyboardEvent<HTMLElement>, nodeId: string) => boolean;

/** An indent waiting for the closed branch it goes into to open. */
interface HeldIndent {
  nodeId: string;
  ids: readonly string[];
  into: string;
  /** Stops listening for what calls it off. */
  release(): void;
}

function moveOf(e: KeyboardEvent<HTMLElement>): KeyboardMove | undefined {
  if (!isNudgeChord(e)) return undefined;
  const across = arrowDir(e.key, { orientation: 'horizontal', dir: inlineDirection(e.currentTarget) });
  return across === 1 ? 'in' : across === -1 ? 'out' : getOwn(MOVE_KEYS, e.key);
}

/** Where `dir` sends `ids`, which share a parent; `null` where that is nowhere, no move at all, or refused. */
function landing({ nodes, canDrop }: MoveKeyCtx, ids: readonly string[], dir: KeyboardMove): TreeDropTarget | null {
  const target = keyboardTarget(nodes, ids, dir);
  if (!target || landsInside(nodes, ids, target) || isNoopMove(nodes, ids, target)) return null;
  return canDrop && !canDrop(ids, target, 'move') ? null : target;
}

function issue(ctx: MoveKeyCtx, nodeId: string, ids: string[], target: TreeDropTarget): void {
  ctx.focusAfterMove(nodeId);
  ctx.onMove(ids, target);
}

/** Makes the move `held` waited for, if the tree now shows its branch open and would still make it. */
function land(ctx: MoveKeyCtx, held: HeldIndent): void {
  const { ids, whole } = stillCarried(ctx.nodes, held.ids);
  if (!whole || ids.length !== held.ids.length || staysPut(nodeById(ctx.nodes, held.nodeId))) return;
  const target = landing(ctx, ids, 'in');
  if (target?.parentId === held.into) issue(ctx, held.nodeId, ids, target);
}

/**
 * The Alt+arrow moves of a tree's rows; `ctx` is undefined while it moves none. A row indented into a closed branch
 * would leave the view with focus on it, so that move waits for a render that shows the branch open. It is dropped
 * when none comes in time, or when another key or press comes first.
 */
export function useMoveKeys(ctx: MoveKeyCtx | undefined): MoveKeyHandler {
  const held = useRef<HeldIndent | null>(null);
  const drop = useCallback(() => {
    held.current?.release();
    held.current = null;
  }, []);
  useEffect(() => drop, [drop]);
  useLayoutEffect(() => {
    const waiting = held.current;
    if (!waiting || (ctx && !ctx.showsOpen(waiting.into))) return;
    drop();
    if (ctx) land(ctx, waiting);
  });

  const hold = (doc: Document, indent: Omit<HeldIndent, 'release'>) => {
    drop();
    const stopWindow = afterRenderWindow(drop);
    // Capture, which the key asking for this move is already past.
    doc.addEventListener('keydown', drop, true);
    doc.addEventListener('pointerdown', drop, true);
    held.current = {
      ...indent,
      release: () => {
        stopWindow();
        doc.removeEventListener('keydown', drop, true);
        doc.removeEventListener('pointerdown', drop, true);
      },
    };
  };

  return (e, nodeId) => {
    const dir = ctx && moveOf(e);
    if (!dir) return false;
    e.preventDefault();
    if (staysPut(nodeById(ctx.nodes, nodeId))) return true;
    const ids = nudgedIdsFor(ctx.nodes, ctx.selected, nodeId);
    const target = landing(ctx, ids, dir);
    if (!target) return true;
    if (dir === 'in' && target.parentId !== null && !ctx.showsOpen(target.parentId)) {
      // Held before asking: an owner may render the branch open before `expand` returns.
      hold(e.currentTarget.ownerDocument, { nodeId, ids, into: target.parentId });
      if (!ctx.expand(nodeById(ctx.nodes, target.parentId)!)) drop();
      return true;
    }
    issue(ctx, nodeId, ids, target);
    return true;
  };
}
