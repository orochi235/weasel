import { isEnvelope } from '@weasel-js/core';
import { holderOf, type SelectIntent } from '@weasel-js/select';
import { extendsSelection } from './extendPressLocked';

/** The tree a press reads: who a node's parent is, and the node itself. */
export interface PressTree {
  getParent(id: string): string | null;
  getNode(id: string): unknown;
}

/** What a press on `top` does to the selection. */
export interface PressDecision {
  /** Apply the click to the selection on the press. */
  applyNow: boolean;
  /** The id the click is held back for until release, so the press can drag
   *  what is already selected instead; `null` when nothing is held back. */
  deferred: string | null;
}

/**
 * Decide a press on `top`; `intent` is how the selection reads its modifiers
 * (`SelectionApi.intentOf`), and `locked` whether the press must not change it
 * (`extendPressLocked`).
 *
 * Pressing a member of a multi-selection, or a node inside a selected group,
 * leaves the selection alone: the press may be the start of a drag of the
 * set, or of the group. A group here is a container whose pose derives from
 * its children; one with its own pose is a place its members sit, and a press
 * picks the member out of it. A toggle press on a selected node is held back
 * the same way, so a drag it starts (Shift is the axis constraint too) moves
 * the selection it pressed, and only a click toggles the node out.
 *
 * A locked press neither applies nor defers: the release would otherwise
 * make the change the lock holds back.
 */
export function pressDecision(
  top: string,
  sel: readonly string[],
  intent: SelectIntent,
  locked: boolean,
  tree: PressTree,
): PressDecision {
  const inMultiSelection = sel.includes(top) && sel.length > 1;
  const removes = intent === 'toggle' && sel.includes(top);
  const defer = removes || (!extendsSelection(intent) && (inMultiSelection || insideSelectedGroup(top, sel, tree)));
  // A locked press changes nothing on the press, and nothing on release either.
  if (locked) return { applyNow: false, deferred: null };
  return { applyNow: !defer, deferred: defer ? top : null };
}

function insideSelectedGroup(top: string, sel: readonly string[], tree: PressTree): boolean {
  if (sel.includes(top)) return false;
  const ancestor = holderOf(new Set(sel), top, (id) => tree.getParent(id));
  const node = ancestor === null ? undefined : tree.getNode(ancestor) as { dependsOn?: unknown; derivePose?: unknown } | undefined;
  return node !== undefined && isEnvelope(node);
}
