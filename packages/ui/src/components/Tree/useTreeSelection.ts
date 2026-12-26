import { useMemo } from 'react';
import type { EventModifiers } from '@weasel-js/gestures';
import { intentOf, rangeOf, select as selectFrom, type SelectPolicy } from '@weasel-js/select';
import { listKeys, selectModifiers } from '../../useReorderDragList';
import type { TreeNode, TreeProps } from './treeTypes';
import { idsWhere, useControlledSet, type VisibleRow } from './treeUtils';

/** What a tree's selection reads: its props, the rows shown, and whether the tree is disabled. */
export interface TreeSelectionArgs extends Pick<TreeProps, 'selectionMode' | 'selectedIds' | 'defaultSelectedIds' | 'onSelectionChange'> {
  nodes: readonly TreeNode[];
  visible: readonly VisibleRow[];
  /** The whole tree is disabled. */
  held: boolean;
}

const NONE: ReadonlySet<string> = new Set();

/**
 * A tree's selection: held unless `selectedIds` is, and changed by a row's press or by keys. A range starts at
 * `anchor`, which the row navigation also moves, so each change is handed it. While `selectionMode` is `'none'`,
 * nothing is selected, and while it is `'single'`, only the first in tree order; the rest comes back with the mode.
 */
export function useTreeSelection({ nodes, visible, selectionMode = 'none', selectedIds, defaultSelectedIds, onSelectionChange, held }: TreeSelectionArgs) {
  const [kept, setSelected] = useControlledSet(selectedIds, defaultSelectedIds, onSelectionChange);
  const selectable = selectionMode !== 'none';
  const selected = useMemo(() => {
    if (selectionMode === 'multiple') return kept;
    const [first] = selectionMode === 'single' ? idsWhere(nodes, (n) => kept.has(n.id)) : NONE;
    return first === undefined ? NONE : new Set([first]);
  }, [selectionMode, kept, nodes]);
  // Every node's, since a selection keeps rows folded out of view.
  const off = useMemo(() => idsWhere(nodes, (n) => !!n.disabled), [nodes]);
  const alone = useMemo(() => idsWhere(nodes, (n) => !!n.selectsAlone), [nodes]);

  const order = () => visible.map((v) => v.node.id);
  const disabled = (id: string) => held || off.has(id);
  // Neither joins a selection of more than one row.
  const single = (id: string) => disabled(id) || alone.has(id);
  const commit = (ids: readonly string[]) => {
    const next = new Set(ids);
    if (next.size !== kept.size || [...next].some((x) => !kept.has(x))) setSelected(next);
  };

  const select = (id: string, mods: EventModifiers, anchor: { current: string | null }) => {
    const policy: SelectPolicy = { mode: selectionMode === 'multiple' ? 'multiple' : 'single', ...listKeys() };
    const result = selectFrom({ ids: [...selected], anchor: anchor.current }, id, intentOf(selectModifiers(mods), policy), {
      order: order(), forceSingle: single,
    });
    anchor.current = result.anchor;
    commit(result.ids);
  };

  /** Shift took focus to a row no range holds: selects the rest of the range up to it. */
  const extendPast = (id: string, anchor: { readonly current: string | null }) => {
    const ids = order();
    if (held || anchor.current === null || !ids.includes(anchor.current)) return;
    commit(rangeOf(ids, anchor.current, id, single));
  };

  const selectAll = () => {
    if (held) return;
    const ids = order();
    commit(rangeOf(ids, ids[0]!, ids[ids.length - 1]!, single));
  };

  return { selected, selectable, disabled, single, select, extendPast, selectAll };
}
