/**
 * The `selectionSnapshot` dep captures node, anchor, and mark selection so the last operation restores them before it
 * reruns an action that changed them.
 */
import { sameList } from '@weasel-js/registry';
import type { SelectionSnapshotDep } from '@weasel-js/routing';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type {} from '../../interactions/actions/depTypes/depSchema';

export function useSelectionSnapshotDepSource(): void {
  const registry = useDepRegistry();
  useDepSource('selectionSnapshot', (): SelectionSnapshotDep => ({
    take() {
      const ids = registry.get('selection')?.get() ?? null;
      const edit = registry.get('editAnchors');
      const editing = edit?.editingId ?? '';
      const anchors = edit ? [...edit.selectedAnchors] : [];
      const mark = edit?.selectedMark ?? null;
      return () => {
        const selection = registry.get('selection');
        if (ids && selection && !sameList(selection.get(), ids)) selection.set([...ids] as never);
        const now = registry.get('editAnchors');
        if (editing && now?.editingId === editing) {
          now.setSelectedAnchors(anchors);
          now.setSelectedMark?.(mark);
        }
      };
    },
  }));
}
