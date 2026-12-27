## Escape cannot dismiss a Tree row tooltip
- where: packages/ui/src/components/Tree/Tree.tsx:227 (TreeOverlays)
- scenario: Tab to a row with a tooltip, wait for it to show, and press Escape while leaving focus on the row. The tooltip requests closure, but its trigger is controlled with `open` and the Tree never clears the row tip in response. The tooltip stays visible until another event clears it. The shared RowTip component has the same issue for menu and tab rows.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/RowTip.tsx
- size: function
- cause: controlled tooltip ignores close requests
- confidence: sure

## A shelf can retain its hover mark after its drop handler is removed
- where: packages/ui/src/components/Tree/useTreeDrag.ts:125 (useDropJudge)
- scenario: Drag a Tree row over an outside shelf whose callback draws a preview. Hide or disable that destination while keeping the tree mounted and remove its `onDragOutside` callback. The next drag check clears the recorded outside state but has no callback left to notify. If the shelf remains mounted, its preview can survive the drag. Switching to another destination callback sends the leave notification to the new destination instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outside state omits the callback that received the hover
- confidence: sure

## Row context menus intercept right clicks on treegrid controls
- where: packages/ui/src/components/Tree/treeRowPointer.ts:52 (bindRowPointer)
- scenario: Supply a visibility button in a row's controls and use `onRowContextMenu` to open a row menu and prevent the browser menu. Right-click the visibility button. The contextmenu bubbles to the row and opens the row menu, although the same control keeps its ordinary click and the row's context handler is for a right-click on the row itself.
- evidence: read
- severity: low
- fix:
- size: line
- cause: contextmenu path skips the control boundary
- confidence: sure

## Scrolling can leave the outside-drop mark on the wrong row
- where: packages/ui/src/components/Tree/useOutsideDrop.ts:34 (useOutsideDrop)
- scenario: Keep an external drag pointer still over a Tree in a scrolling panel and scroll with the wheel. The row rectangles move beneath that client point without a React render. The old row keeps the drop mark, while releasing at the same point calls `targetAt` and drops on the newly exposed row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview hit testing only runs on React commits
- confidence: sure

## Switching to single selection preserves a multi-row drag
- where: packages/ui/src/components/Tree/useTreeSelection.ts:28 (useTreeSelection)
- scenario: Select two rows in an uncontrolled multiple-selection Tree, then rerender it with `selectionMode="single"`. Both rows still have `aria-selected="true"` after the root drops `aria-multiselectable`. Dragging either row also carries both because the drag gets the same unprojected selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stored selection is exposed without applying single mode
- confidence: sure

## A hidden first control blocks keyboard entry to visible controls
- where: packages/ui/src/components/Tree/treeGridKeys.ts:26 (enterControls)
- scenario: Render a row's controls as a native button with the `hidden` attribute followed by a visible enabled button. Press Right on the row. `walkControls` only filters native disabled elements, so it tries to focus the hidden button and consumes the key. The visible button remains unreachable through the row because the tree removed both buttons from the Tab sequence. The same filtering blocks traversal when a hidden button appears between two visible controls.
- evidence: read
- severity: medium
- fix: packages/ui/src/rowControls.ts
- size: function
- cause: control traversal treats DOM matches as reachable focus targets
- confidence: sure

## Native vertical touch panning cancels Tree row reordering
- where: packages/ui/src/components/Tree/TreeRow.tsx:81 (TreeRow)
- scenario: Put the Reorderable Tree in a vertically scrollable pane and drag a movable row straight up with a finger. The row has no drag-specific `touch-action` constraint or separate handle. The browser can start scrolling and deliver `pointercancel`, which cancels the row move even if the component captured the pointer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/Tree.module.css, packages/ui/src/components/Tree/Tree.tsx
- size: design
- cause: touch panning and the row drag claim the same input
- confidence: likely

## The outside-drop story can insert a file from a right-button drag
- where: packages/ui/src/components/Tree/Tree.stories.tsx:223 (DropFromOutside)
- scenario: Press the secondary mouse button on the new-file shelf, move over the tree, and release. The shelf passes this press directly to `startThresholdDrag`, which does not filter the button. If the context menu does not interrupt the pointer sequence, the release inserts a file. The Tree's own row drags reject context presses.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shelf starts a drag for every pointer press
- confidence: sure

## The keyboard context-menu command reaches treegrid rows only
- where: packages/ui/src/components/Tree/TreeRow.tsx:82 (TreeRow)
- scenario: Focus a plain tree's row and invoke the keyboard context-menu command, such as Shift+F10 on Windows. The browser targets the focused treeitem, but `onContextMenu` is attached to the treeitem's inner visual box, so it never sees the event and the consumer cannot open its row menu. Adding controls elsewhere changes the tree into a treegrid, where the focus target also holds the menu handler and the same command works.
- evidence: read
- severity: low
- fix:
- size: function
- cause: menu handler is attached below the plain tree's focus target
- confidence: sure

## A pointer exit closes the tooltip of a row that still has keyboard focus
- where: packages/ui/src/components/Tree/treeRowPointer.ts:47 (bindRowPointer)
- scenario: Tab to a tipped row and wait for its keyboard tooltip. Hover the same row, then move the pointer away without changing focus. The pointer-leave path clears the row's rest and tooltip, losing the tooltip even though the row remains keyboard-focused. It cannot reopen from that focus until the user moves focus away and back. Moving keyboard focus away while the pointer stays on the row has the inverse problem.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tree/useRowTip.ts
- size: design
- cause: a row's focus and hover share a single rest record
- confidence: sure

## A press can begin a drag after its source row becomes immovable
- where: packages/ui/src/components/Tree/useTreeDrag.ts:193 (rowDrag)
- scenario: Select two movable rows, press one, and let a live update mark that row immovable before the pointer crosses the drag threshold. The threshold picks up both selected rows because the start-row check only ran at pointerdown. The judge filters the now-immovable row out, but still moves the other selected row from a press on a source that was already immovable when the drag began.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pickup rechecks the tree but skips the source row's eligibility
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
packages/ui/src/components/Tree/TreeRowControls.tsx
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

<!-- done: 11 findings, files read: 27 -->
