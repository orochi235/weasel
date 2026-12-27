## A middle click on a linked branch's fold mark opens the link
- where: packages/ui/src/components/Tree/TreeRowLead.tsx:39 (TreeRowLead)
- scenario: Middle-click the disclosure mark on a branch with href. The fold mark only handles click, so the browser's auxclick default follows the enclosing link even though the mark is a fold-only part of the row. The same applies to foldBy="leading".
- evidence: read
- severity: low
- size: function
- cause: fold mark leaves the anchor's auxiliary activation in place
- confidence: sure

## A keyboard-opened tooltip disappears when the mouse leaves its still-focused row
- where: packages/ui/src/components/Tree/treeRowPointer.ts:47 (bindRowPointer)
- scenario: Tab to a row with a tooltip, wait for it to open, then move the mouse into and out of the row without clicking. Pointer leave clears the keyboard tooltip and its timer even though keyboard focus remains on the row.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tree/useRowTip.ts
- size: function
- cause: hover and focus share a single dismissal
- confidence: sure

## Removing the outside-drop callback strands the previous target's preview
- where: packages/ui/src/components/Tree/useTreeDrag.ts:128 (leaveOutside)
- scenario: A drag leaves the tree and onDragOutside sets a receiving panel's preview. The owner removes that prop while the drag is out, for example when the panel stops accepting drops. Refresh sees the missing callback and clears the saved outside state, but never calls the callback that received the point with null. The preview can stay in place even after release.
- evidence: read
- severity: medium
- size: function
- cause: exit goes to the latest callback instead of the notified callback
- confidence: sure

## An external drag's mark stays at the old row when the tree scrolls
- where: packages/ui/src/components/Tree/useOutsideDrop.ts:32 (useOutsideDrop)
- scenario: Hold an external drag point still over a tall tree in a scroll container and scroll with a wheel or trackpad. New rows move under the point without a React render, leaving the mark attached to the old row while dropRef.targetAt resolves against the new rows.
- evidence: read
- severity: medium
- size: function
- cause: mark is only remeasured after a render
- confidence: sure

## A press on a row that becomes locked can start a drag of the other selected rows
- where: packages/ui/src/components/Tree/useTreeDrag.ts:193 (useTreeDrag)
- scenario: Select A and B, press A, and have the owner mark A immovable before the pointer crosses the drag threshold, for example after a lock update. The press-time check has already passed, so pickup filters A out of the selection and starts dragging B. A press on the same locked A after the update cannot start a drag at all. A deleted A can likewise start a drag of B if the controlled selection still includes A.
- evidence: read
- severity: medium
- size: line
- cause: pickup does not revalidate its initiating row
- confidence: sure

## A hidden first control blocks keyboard entry to the remaining row controls
- where: packages/ui/src/components/Tree/treeGridKeys.ts:26 (enterControls)
- scenario: Give an open branch two buttons in controls and hide the first with the HTML hidden attribute while leaving the second visible. Right delegates to walkControls, which only filters out :disabled and consumes the key even though focusing the hidden button does nothing. The visible button is out of the tab order, so the user cannot reach it from the row. The same enumeration can strand focus when walking between visible buttons with a hidden one between them.
- evidence: read
- severity: medium
- fix: packages/ui/src/rowControls.ts
- size: function
- cause: control enumeration includes unfocusable hidden descendants
- confidence: sure

## The external-drop story can start dragging with a secondary mouse button
- where: packages/ui/src/components/Tree/Tree.stories.tsx:223 (DropFromOutside)
- scenario: Right-press a shelf file, move it into the tree and release. The story starts a threshold session for every pointerdown, and the session tests travel and pointer identity without rejecting the secondary button. A context-menu gesture can therefore add a file.
- evidence: read
- severity: low
- size: line
- cause: shelf press has no primary-button guard
- confidence: sure

## A tooltip can reopen immediately for another tree after its content was removed
- where: packages/ui/src/components/Tree/Tree.tsx:142 (Tree)
- scenario: Open a row's tooltip and update that node to remove its tooltip while keeping the same id and DOM element. The overlay disappears but the hook's tip stays open because the element is connected. If the pointer is over the row, the new render also removes its pointer-leave handler. Leave and enter an unrelated tree well after the warm window would have ended, and its tooltip still opens immediately. Restoring the old tooltip on the same node can also show it again without a new rest.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tree/useRowTip.ts
- size: function
- cause: tooltip availability hides the overlay without invalidating the rest
- confidence: sure

## A keyboard indent can complete after its source row has been folded out of view
- where: packages/ui/src/components/Tree/treeKeyboardMove.ts:56 (land)
- scenario: Focus a child and Alt-indent it under its preceding sibling branch. A controlled expansion update opens that destination but also closes their enclosing branch in the same render. The waiting indent sees the destination id in expandedIds and issues onMove, even though the destination never became visible and focus cannot follow the source. This defeats the visibility condition the pending indent is intended to enforce.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tree/Tree.tsx
- size: function
- cause: expansion membership is treated as visibility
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

<!-- done: 9 findings, files read: 27 -->
