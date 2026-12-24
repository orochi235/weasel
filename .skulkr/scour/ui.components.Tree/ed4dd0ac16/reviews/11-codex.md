## Linked treegrid rows wrap their own interactive controls
- where: packages/ui/src/components/Tree/TreeRow.tsx:90 (TreeRow)
- scenario: Give a file row both an href and the checkbox from WithControls. The checkbox is rendered inside an anchor, an invalid interactive nesting that also lets auxiliary clicks over the control invoke the row link. The control cell needs independent interaction.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/TreeRowLead.tsx
- size: design
- cause: link wraps the entire grid row
- confidence: sure

## Drop release can use an outside acceptance from a different point or effect
- where: packages/ui/src/components/Tree/useTreeDrag.ts:166 (drop)
- scenario: Move over an accepting shelf and release over a different shelf or just inside the tree without an intervening move event. The release still calls onDropOutside with its new point. Conversely, a release first reaching an accepting shelf after the last move stayed inside never asks the shelf. Acceptance should be checked at release with the release modifiers and coordinates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached outside acceptance used to commit
- confidence: sure

## External drop marker stays stale when rows change beneath a stationary pointer
- where: packages/ui/src/components/Tree/useOutsideDrop.ts:37 (useOutsideDrop)
- scenario: While dragging a file in from the shelf, expand a branch with the keyboard or scroll the row list under the stationary pointer. The existing mark can stay on the old row while targetAt at the same point returns the new destination. The mark should follow the current hit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts
- size: design
- cause: measurement invalidated by pointer and hold changes only
- confidence: sure

## Keyboard move drops a selected ancestor from the carried selection
- where: packages/ui/src/components/Tree/treeKeyboardMove.ts:35 (handleMoveKey)
- scenario: In Reorderable, select both src and its visible child index.ts, focus index.ts, and press Alt+Up. The carried set reduces to src, then fails the same-parent check and falls back to index.ts. The result can move index.ts alone, even though the selection's move roots include its ancestor and dragging the same row carries that ancestor. Keyboard handling needs an explicit policy for this selection instead of silently moving the covered child.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fallback ignores ancestor deduplication
- confidence: sure

## Treegrid control navigation can override a control's prevented key
- where: packages/ui/src/components/Tree/treeRowKeys.ts:28 (rowKeyDown)
- scenario: Place a button in controls that handles Escape to close its own popup and calls preventDefault. The event bubbles and controlCellKey moves focus back to the row anyway. A handled key should stay with the control.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: control navigation runs before checking defaultPrevented
- confidence: sure

## A replaced tooltip anchor cannot reopen under the same row ID
- where: packages/ui/src/components/Tree/RowTip.tsx:24 (RowTip)
- scenario: Keep the same highlighted row and explanation while replacing its DOM element, for example by keying a menu row on a presentation change. The timer rejects the disconnected old element or the open tip is cleared, but the layout effect never restarts on the replacement because rowId and says stayed the same. The explanation should remain available on the current row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: effect keys omit anchor element identity
- confidence: sure

## Hidden selection still determines which rows move
- where: packages/ui/src/components/Tree/Tree.tsx:112 (Tree)
- scenario: Change a reorderable tree from multiple selection to selectionMode none while it retains selectedIds for two rows. Neither row is shown or announced as selected, but dragging one still carries both and Alt+arrow can move both. With selection off, moving a row should affect that row alone.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: raw selection forwarded to both move paths
- confidence: sure

## A row removed or locked during a drag can still be sent to the consumer
- where: packages/ui/src/components/Tree/useTreeDrag.ts:180 (rowDrag end)
- scenario: Start moving a selected file, then delete it from another view or set its immovable flag before releasing onto an otherwise valid gap. The run keeps its captured ids and its liveness check only observes the whole tree's hold, so onMove can receive a deleted or newly locked source. The drop should validate the carried sources against the current tree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: carried sources validated only at the start
- confidence: sure

## Files read

packages/ui/src/components/Tree/RowTip.tsx
packages/ui/src/components/Tree/Tree.fixtures.ts
packages/ui/src/components/Tree/Tree.module.css
packages/ui/src/components/Tree/Tree.stories.module.css
packages/ui/src/components/Tree/Tree.stories.tsx
packages/ui/src/components/Tree/Tree.tsx
packages/ui/src/components/Tree/TreeGhost.tsx
packages/ui/src/components/Tree/TreeRow.tsx
packages/ui/src/components/Tree/TreeRowLead.tsx
packages/ui/src/components/Tree/index.ts
packages/ui/src/components/Tree/tree.fixture.ts
packages/ui/src/components/Tree/treeDropAt.ts
packages/ui/src/components/Tree/treeFilter.ts
packages/ui/src/components/Tree/treeGridKeys.ts
packages/ui/src/components/Tree/treeGuide.module.css
packages/ui/src/components/Tree/treeKeyboardMove.ts
packages/ui/src/components/Tree/treeMoves.ts
packages/ui/src/components/Tree/treeRowKeys.ts
packages/ui/src/components/Tree/treeRowPointer.ts
packages/ui/src/components/Tree/treeTypes.ts
packages/ui/src/components/Tree/treeUtils.ts
packages/ui/src/components/Tree/useOutsideDrop.ts
packages/ui/src/components/Tree/useRowTip.ts
packages/ui/src/components/Tree/useTreeDrag.ts
packages/ui/src/components/Tree/useTreeNav.ts
packages/ui/src/components/Tree/useTreeSelection.ts
<!-- done: 8 findings, files read: 26 -->
