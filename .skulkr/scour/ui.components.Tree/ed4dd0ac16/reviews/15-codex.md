## Removing or replacing the outside drag handler strands its preview
- where: packages/ui/src/components/Tree/useTreeDrag.ts:125 (leaveOutside)
- scenario: A consumer shows an insertion preview when onDragOutside receives a point and clears it when it receives null. While the pointer stays outside, the consumer removes that prop because the destination becomes unavailable. The next render discards the recorded visit and looks up the now-missing callback, so the old preview never gets its cleanup. Replacing the callback similarly sends cleanup to the new destination instead of the one that drew the preview.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: outside visit does not retain its recipient
- confidence: sure

## Shift navigation leaves rows selected beyond the range endpoint
- where: packages/ui/src/components/Tree/useTreeNav.ts:51 (useTreeNav)
- scenario: In a multiple-selection tree with A, B, disabled C, and D, select A and Shift+End to select A, B, and D. Shift+Up focuses C but leaves D selected. The range from A through C should contain A and B, skipping C. The same failure occurs when C has selectsAlone.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeSelection.ts
- size: function
- cause: excluded endpoints skip range recomputation
- confidence: sure

## A conditional false control turns a plain tree into a treegrid
- where: packages/ui/src/components/Tree/treeUtils.ts:10 (hasControls)
- scenario: A caller sets controls to canEdit && <button type="button">Edit</button> on its rows. When canEdit is false, React renders no buttons, but the tree still exposes a treegrid with empty control cells. This also happens if the only such node is in a closed branch.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: non-null checks count non-rendering booleans as controls
- confidence: sure

## Escape does not dismiss an open row tooltip
- where: packages/ui/src/components/Tree/Tree.tsx:227 (TreeOverlays)
- scenario: Tab to Show grid in the Tooltips story and let its tooltip open. Escape asks the tooltip trigger to close, but the controlled open value stays true and the tree never clears its row tip. The shared RowTip used by tabs and menus also supplies a fixed open value, so its tooltip has the same problem when the surface stays mounted.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/RowTip.tsx
- size: function
- cause: controlled tooltip close requests are discarded
- confidence: sure

## Losing either hover or focus closes a tooltip while the other still rests on its row
- where: packages/ui/src/components/Tree/treeRowPointer.ts:43 (bindRowPointer)
- scenario: Tab to Show grid, let its tooltip open, then move the pointer across that row and out again. Pointer leave clears the tooltip even though keyboard focus remains on Show grid. Conversely, when the pointer has opened a tip, tabbing focus away from that same row clears it while the pointer still rests there.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tree/useRowTip.ts
- size: function
- cause: focus and hover share one rest with no source tracking
- confidence: sure

## Scrolling can leave the external drop line on a different row from the release target
- where: packages/ui/src/components/Tree/useOutsideDrop.ts:34 (useOutsideDrop)
- scenario: Hold an external drag still over a tree inside a scrollable pane and scroll the pane with a mouse wheel. The row under the pointer changes without a React render, leaving the line attached to its old row. Releasing without moving calls targetAt against the new rectangles and drops at a different gap from the one marked.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: external marker remeasures only on React renders
- confidence: sure

## Tree reordering loses vertical touch drags to browser scrolling
- where: packages/ui/src/components/Tree/Tree.module.css:73 (.row)
- scenario: On a phone, drag a row vertically in a reorderable Tree inside a scrolling pane. The row leaves touch-action at auto, so the browser can claim the gesture for native panning and send pointercancel even after the reorder threshold. The same gesture with a mouse reorders the row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/Tree.tsx, packages/ui/src/components/Tree/TreeRow.tsx
- size: function
- cause: draggable rows leave the drag axis to native panning
- confidence: likely

## A missing member of a drag leaves a ghost for a drop the tree will refuse
- where: packages/ui/src/components/Tree/useTreeDrag.ts:207 (rowDrag show)
- scenario: Drag selected rows A and B, then filter B out of nodes while continuing to hold the pointer. The judge sees whole=false and rejects every destination, but show still dims A, draws its ghost, and passes an A-only payload to renderGhost. The ghost presents A as still carried even though releasing cannot drop it anywhere. A row becoming immovable is different because the remaining payload can still land.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: drawing ignores the judge's incomplete-payload state
- confidence: sure

## A secondary-button drag from the story shelf inserts a file
- where: packages/ui/src/components/Tree/Tree.stories.tsx:223 (DropFromOutside Render)
- scenario: Press the right mouse button on Dialog.tsx, drag over a valid row gap, and release. The shelf starts a threshold drag for the secondary press and its release inserts Dialog.tsx. Secondary presses should be available for the context menu, as they are on the internal tree rows.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: shelf starts drag sessions without checking the press button
- confidence: sure

## Right can get stuck on an open branch with a hidden control
- where: packages/ui/src/components/Tree/treeGridKeys.ts:26 (enterControls)
- scenario: An expanded branch keeps a row button mounted with hidden while that action is unavailable. Right on the branch queries its control cell and finds the hidden button. walkControls prevents default and reports success even though focus cannot move to the button, so the normal Right action of stepping into the first child never runs. A hidden first button can also block entry to the next visible control.
- evidence: read
- severity: medium
- fix: packages/ui/src/rowControls.ts
- size: function
- cause: matching control selectors is treated as proof that focus landed
- confidence: sure

## Toggling another row keeps a disabled selection only when its branch is closed
- where: packages/ui/src/components/Tree/useTreeSelection.ts:32 (useTreeSelection)
- scenario: Select child A while enabled, then disable A without clearing the selection and Cmd/Ctrl-click B. With A's branch open, the selection policy drops A and selects B. With the branch closed, it preserves A and adds B because the disabled lookup sees visible rows only. Closing a branch should not change which disabled ids are eligible to join a multiple selection.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: selection eligibility reads a visible-only node lookup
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
