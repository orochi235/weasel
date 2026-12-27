## Replacing or removing an outside-drag callback leaves its last preview active
- where: packages/ui/src/components/Tree/useTreeDrag.ts:125 (leaveOutside)
- scenario: A consumer's onDragOutside marks a separate drop zone and clears it on a null point. While the pointer is in that zone, the consumer unmounts the zone from its layout and removes the prop, or changes the prop to drive another zone. The next render, return into the tree, or end calls the latest callback if present. The callback that marked the first zone never receives its null point, so preview state owned by that callback can survive the drag.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: outside state retains arguments without retaining the callback that received them
- confidence: sure

## A press on a removed selected row can start a drag of other rows
- where: packages/ui/src/components/Tree/useTreeDrag.ts:193 (pickUp)
- scenario: Select A and B in a reorderable tree, press A, then remove A through a document update before moving past the threshold. Keep the selected IDs until the document update has been reconciled. The drag already owns the pointer on the tree container. At threshold draggedIdsFor sees A in the selection, returns B from the current nodes, and the release can reorder B. A press on a source that has disappeared should expire.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: source validity is checked at press but omitted when the drag picks up rows
- confidence: sure

## Shift+End and Shift+Home skip the whole range when the endpoint is disabled
- where: packages/ui/src/components/Tree/useTreeNav.ts:51 (onExtend)
- scenario: With multiple selection, focus and select A in a visible list A, B, C, D, where D is disabled. Shift+End focuses D and leaves only A selected. The range should extend through B and C while passing over D. The same early return applies when the endpoint has selectsAlone.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeSelection.ts
- size: function
- cause: the endpoint exclusion short-circuits the range before its per-row exclusion can run
- confidence: sure

## A folded selected row that becomes disabled survives a Ctrl/Cmd toggle
- where: packages/ui/src/components/Tree/useTreeSelection.ts:32 (disabled)
- scenario: Select a child, fold its parent, and update the child to disabled while the branch is closed. Ctrl/Cmd-click another visible row. Toggle selection filters the previously kept IDs using forceSingle, which sees the disabled child as missing from the visible map and keeps it. Repeat with the branch open and the same toggle drops the disabled child.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: the membership filter looks up disabled state in the visible rows only
- confidence: sure

## A removed tooltip can warm the next tooltip indefinitely
- where: packages/ui/src/components/Tree/Tree.tsx:142 (Tree)
- scenario: Rest on a row until its tooltip opens, then remove its tooltip prop while preserving the row element. The overlay disappears, but the row no longer has its old leave handler and useRowTip sees a connected anchor. After waiting well beyond the warm interval, hover a different tipped row. It opens immediately because the hidden tip still counts as open in the shared counter.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tree/useRowTip.ts, packages/ui/src/components/Tree/treeRowPointer.ts
- size: function
- cause: tip lifetime tracks DOM attachment without tracking tooltip availability
- confidence: sure

## Drop hit testing accepts points over rows clipped by a scroll pane
- where: packages/ui/src/components/Tree/useTreeDrag.ts:115 (resolve)
- scenario: Put a tall Tree inside a short sidebar with overflow auto and call dropRef.targetAt from an outside drag over the footer immediately below that sidebar. The footer point can lie within the full tree bounding rect, and a clipped row still supplies a rect there. The tree returns an insertion target for a row the user cannot see, where the drop should miss the tree. The internal drag also uses this full rect to decide when to hand the pointer to onDragOutside.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/treeDropAt.ts
- size: function
- cause: hit bounds ignore ancestor clipping
- confidence: sure

## Keyboard reorder moves an unselected child out of its selected parent
- where: packages/ui/src/components/Tree/treeMoves.ts:67 (nudgedIdsFor)
- scenario: Select an expanded branch P, use Right to focus its child C with selectionFollowsFocus off, and press Alt+Left. The carried list is just C because C itself is not selected, so C is outdented from P. The documented keyboard rule and the December 24 ruling say the focused descendant travels with its selected ancestor, so the outdent should operate on P if P can outdent.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: keyboard carry detects a selected ancestor only after requiring the focused child to be selected
- confidence: sure

## The outside-drop story leaves its pointer session listening after unmount
- where: packages/ui/src/components/Tree/Tree.stories.tsx:225 (DropFromOutside)
- scenario: Start dragging Dialog.tsx from the shelf, then switch stories programmatically while the pointer is still down. The story discards the threshold drag's cancel handle and has no unmount cleanup. The session retains its listeners and story callbacks until it sees a subsequent release, cancel, or blur, and continues sending position updates to the unmounted story in the meantime.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: the example discards the session handle that owns teardown
- confidence: likely

## Pointer leave dismisses a tooltip whose row still has keyboard focus
- where: packages/ui/src/components/Tree/treeRowPointer.ts:47 (bindRowPointer)
- scenario: Tab to a tipped Preferences row and wait for its tip. Move the mouse onto the focused row and off into blank space while keeping keyboard focus on the row. Pointer leave clears the tip, and no new focus event restarts it. Keyboard focus has continued resting on the row throughout.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tree/useRowTip.ts
- size: function
- cause: hover and keyboard focus share one rest without retaining either source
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
