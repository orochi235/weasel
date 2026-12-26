import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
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

/** The branches the reader folded in a list, and how to set them. */
export type FoldState = readonly [folded: ReadonlySet<string>, setFolded: Dispatch<SetStateAction<ReadonlySet<string>>>];

/** What one of the editor's lists of `all` rows has open while it shows `rows` for `sought`, as `Tree`'s
 *  `expandedIds` and `onExpandedChange`: every branch while a filter is set, so each match shows, and otherwise every
 *  branch but those the reader folded, so a branch made or moved since starts open. `held` keeps the folds where
 *  something beside the list opens rows; without it they are the list's own. */
export function useListFolds(all: readonly TreeNode[], rows: readonly TreeNode[], sought: string, held?: FoldState): {
  expandedIds: string[];
  onExpandedChange(open: Set<string>): void;
} {
  const own = useState<ReadonlySet<string>>(new Set());
  const [folded, setFolded] = held ?? own;
  const branches = useMemo(() => treeBranchIds(all), [all]);
  return {
    expandedIds: sought !== '' ? treeBranchIds(rows) : branches.filter((id) => !folded.has(id)),
    onExpandedChange(open) {
      // Filtered, what is folded stays as it was for when the filter goes.
      if (sought === '') setFolded(new Set(branches.filter((id) => !open.has(id))));
    },
  };
}
