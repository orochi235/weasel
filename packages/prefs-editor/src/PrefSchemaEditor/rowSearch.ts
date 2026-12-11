import { useMemo, useState } from 'react';
import { matchQuery, type Findable } from '@weasel-js/registry';
import { filterTree, treeBranchIds, type TreeNode } from '@weasel-js/ui';

/** A row of one of the editor's trees, with what its filter finds it by. */
export interface SoughtRow extends TreeNode {
  find: Findable;
}

/** `row` found by `find`, and typed ahead to by the same words. */
export function soughtRow<R extends TreeNode>(row: R, find: Findable): R & SoughtRow {
  return { ...row, textValue: find.text.filter(Boolean).join(' '), find };
}

/** The rows answering `query` through the matcher every action and pref search shares, under the branches that
 *  hold them. A row made without {@link soughtRow} is found by its `textValue`. */
export function seekRows(rows: readonly TreeNode[], query: string): readonly TreeNode[] {
  if (query.trim() === '') return rows;
  return filterTree(rows, (n) => matchQuery(query, (n as Partial<SoughtRow>).find ?? { text: [n.textValue] }) !== null);
}

/** What one of the editor's lists of `all` rows has open while it shows `rows` for `sought`, as `Tree`'s
 *  `expandedIds` and `onExpandedChange`: every branch while a filter is set, so each match shows, and otherwise every
 *  branch but those the reader folded, so a branch made or moved since starts open. */
export function useListFolds(all: readonly TreeNode[], rows: readonly TreeNode[], sought: string): {
  expandedIds: string[];
  onExpandedChange(open: Set<string>): void;
} {
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const branches = useMemo(() => treeBranchIds(all), [all]);
  return {
    expandedIds: sought !== '' ? treeBranchIds(rows) : branches.filter((id) => !folded.has(id)),
    onExpandedChange(open) {
      // Filtered, what is folded stays as it was for when the filter goes.
      if (sought === '') setFolded(new Set(branches.filter((id) => !open.has(id))));
    },
  };
}
