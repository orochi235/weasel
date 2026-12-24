## Resize minimums depend on which canvas owns the drag
- where: apps/guide-stoat/src/steps/31-themes/Stoat.tsx:233 (StoatEditor)
- scenario: Select a box and resize it below 60 by 40 from the overview. The two canvases edit the same scene with the same active tool, but only the main canvas receives DRAG_OPTIONS, so the overview can commit a size the main canvas clamps.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: resize behavior omitted from overview
- confidence: sure

## Hiding a page leaves its paper visible in both canvases
- where: apps/guide-stoat/src/steps/31-themes/Stoat.tsx:127 (StoatEditor)
- scenario: In Paint order, turn off page-1. Its scene contents disappear, but the white page still draws in both canvases. The independent paper layer draws every placed page, and placedPagesOf returns the same pages when their scene visibility changes.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: independent paper layer ignores page visibility
- confidence: sure

## A hidden box still attracts a connection drag
- where: apps/guide-stoat/src/steps/31-themes/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work in Paint order and drag Start's connection handle near Work's former center. That invisible center still offers a snap point and can win, pulling the preview away from the pointer even though the drop picker cannot target Work.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: center enumeration ignores inherited visibility
- confidence: sure

## Shift-clicking a connection handle bypasses its click action
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:122 (connectContribution)
- scenario: Hold Shift as for a constrained connection and press and release the handle without crossing the drag threshold. The handle claims the pointer, but its only click binding requires no modifiers, so the click is discarded and can emit the development warning the grab action is meant to avoid.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: click binding omits supported modifiers
- confidence: sure

## Files read

apps/guide-stoat/src/steps/31-themes/Stoat.tsx
apps/guide-stoat/src/steps/31-themes/StoatMenuBar.tsx
apps/guide-stoat/src/steps/31-themes/StylePanel.tsx
apps/guide-stoat/src/steps/31-themes/TreePanel.tsx
apps/guide-stoat/src/steps/31-themes/arrange.ts
apps/guide-stoat/src/steps/31-themes/centers.ts
apps/guide-stoat/src/steps/31-themes/clipboard.ts
apps/guide-stoat/src/steps/31-themes/commands.ts
apps/guide-stoat/src/steps/31-themes/connect.ts
apps/guide-stoat/src/steps/31-themes/cursors.ts
apps/guide-stoat/src/steps/31-themes/document.ts
apps/guide-stoat/src/steps/31-themes/drawBox.ts
<!-- done: 4 findings, files read: 12 -->
