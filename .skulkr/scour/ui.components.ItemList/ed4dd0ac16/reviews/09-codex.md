## Horizontal drop feedback disappears at the ends of a scrolling list
- where: packages/ui/src/components/ItemList/ItemList.module.css:103 (horizontal drop seam)
- scenario: Set axis="x" and dropIndex={0} on a horizontal reorder list. The first row is flush with the scrollport edge, so the shadow drawn outside that row is clipped. The gap before the first item should have a visible insertion indicator. The same clipping occurs at the end when scrolled fully to that edge.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/ItemList.module.css
- size: line
- cause: external seam inside an overflow-clipping container
- confidence: sure

## Reorder-only lists silently discard the keyboard reorder callback
- where: packages/ui/src/components/ItemList/ItemList.tsx:136 (ItemList)
- scenario: Wire a list of ordered tasks to useReorderDragList as shown in the Reorder story, with its row props and onNudge, and omit selectionMode and onAction because the tasks are only reorderable. Pointer reorder works, but the list stays passive with no row tab stop or keyboard handler, so the documented Alt+Arrow operation never reaches onNudge.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/ItemList.tsx
- size: line
- cause: keyboard interactivity check ignores onNudge
- confidence: sure

## An asynchronous keyboard cut move can leave focus on the page body
- where: packages/ui/src/components/ItemList/listCuts.tsx:92 (useListCuts)
- scenario: Use minGroup={0} like CutAtEnd and confirm edits asynchronously, rendering cutBusy while waiting. Focus the end cut and press Home. The busy render still has the old cuts and clears refocus. When the owner confirms the move, the bar remounts from the after-rows child array into the row array and loses focus. Focus should follow the moved separator.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/listCuts.tsx, packages/ui/src/components/ItemList/ItemList.tsx
- size: function
- cause: focus restoration is consumed before the requested edit is rendered
- confidence: sure

## Cut drag preview uses an old insertion index after rows change
- where: packages/ui/src/components/ItemList/cutDragSession.ts:83 (startCutDrag)
- scenario: Drag a cut in a task list to directly above Ink and hold the pointer still while the owner inserts another task before it. If the pointer is now over the gap before a different row, sync still previews the old numeric gap even though the row boxes changed. Releasing without moving resamples the boxes and can commit a different row from the preview.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/cutDragSession.ts
- size: function
- cause: layout sync reuses a gap computed against old row spans
- confidence: sure

## A filtered-out cut can reappear as an active pointer drag
- where: packages/ui/src/components/ItemList/cutDragSession.ts:60 (startCutDrag)
- scenario: Start dragging Sketch's cut and temporarily filter Sketch out while other rows remain, leaving its name in cuts as documented. The bar disappears while the pointer session stays live. Restore Sketch before releasing and the old drag resumes and can commit a move even though the dragged bar was removed from the list during the gesture.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/cutDrag.tsx, packages/ui/src/components/ItemList/cutDragSession.ts
- size: function
- cause: drag liveness checks stored names without checking rendered cuts
- confidence: sure

## A row focus handler cannot veto the list's focus bookkeeping
- where: packages/ui/src/components/ItemList/useRowInput.ts:102 (onFocus)
- scenario: Supply a rowProps.onFocus handler that calls preventDefault and redirects focus to a different row. The redirected row first takes the tab stop and range anchor, then the original row's handler resumes and overwrites both. The next Shift+Arrow can extend from the wrong row and re-entry can tab to the wrong row despite the documented handler veto.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ItemList/useRowInput.ts
- size: line
- cause: focus path skips the defaultPrevented check
- confidence: sure

## Disabled selected rows lose the forced-colors text color
- where: packages/ui/src/components/ItemList/ItemList.module.css:144 (disabled row color)
- scenario: Disable a list with a selected row in Windows high contrast. The selected row keeps the Highlight background and opts out of forced color adjustment, but the more specific disabled rule changes the text from HighlightText to the theme's subtle foreground. The combination can make the label unreadable with a custom high-contrast palette.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/ItemList.module.css
- size: line
- cause: disabled selector overrides the system color paired with Highlight
- confidence: sure

## Files read

packages/ui/src/components/ItemList/CutBar.module.css
packages/ui/src/components/ItemList/CutBar.tsx
packages/ui/src/components/ItemList/ItemList.cuts.stories.tsx
packages/ui/src/components/ItemList/ItemList.module.css
packages/ui/src/components/ItemList/ItemList.stories.module.css
packages/ui/src/components/ItemList/ItemList.stories.tsx
packages/ui/src/components/ItemList/ItemList.tsx
packages/ui/src/components/ItemList/cutDrag.tsx
packages/ui/src/components/ItemList/cutDragSession.ts
packages/ui/src/components/ItemList/cutKeys.ts
packages/ui/src/components/ItemList/domItemList.tsx
packages/ui/src/components/ItemList/index.ts
packages/ui/src/components/ItemList/listCuts.tsx
packages/ui/src/components/ItemList/useRowInput.ts

<!-- done: 7 findings, files read: 14 -->
