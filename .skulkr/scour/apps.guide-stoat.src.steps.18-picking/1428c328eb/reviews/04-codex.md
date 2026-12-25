## Recolor fails when any box is locked
- where: apps/guide-stoat/src/steps/18-picking/edits.ts:49 (recolor)
- scenario: Lock Work in Paint order and click Recolor → the command still offers the action and builds a write to the locked node, which the scene rejects. The action should either refuse up front or rotate fills only among writable boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/commands.ts
- size: function
- cause: recolor operands ignore scene locks
- confidence: sure

## Start's color slider offers edits to a locked box
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:194 (StoatEditor)
- scenario: Lock Start or the boxes layer in Paint order and then change Start's color → the enabled slider calls setBoxColor, which attempts a locked scene update. The control should be disabled while the box is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/edits.ts
- size: function
- cause: slider bypasses editing eligibility
- confidence: sure

## The color slider reports blue for a gradient fill
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:197 (StoatEditor)
- scenario: Click Recolor once from the initial scene → Start receives Done's gradient, but the slider reports the first solid palette color as its value. The readout should represent a fill outside the palette explicitly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unknown palette index coerced to zero
- confidence: sure

## The color slider remains enabled after Start is deleted
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:194 (StoatEditor)
- scenario: Select Start and Delete it, then operate Start's color slider → the control still advertises a color and accepts input, but setBoxColor returns without editing anything. It should be disabled until Start exists again.
- evidence: read
- severity: low
- fix:
- size: line
- cause: slider ignores target existence
- confidence: sure

## Resizing a box leaves its label centered on the old dimensions
- where: apps/guide-stoat/src/steps/18-picking/drawBox.ts:81 (LABEL_PAINTER.paint)
- scenario: Drag Start's right resize handle inward from its original width of 120 to 60 → the label's child pose stays 120 wide, so the label remains centered 60 units from the left edge, now at the box's right edge. The label should stay centered in the resized box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/Stoat.tsx
- size: design
- cause: label extent independent of parent resize
- confidence: likely

## A slow earlier Open can overwrite the document opened later
- where: apps/guide-stoat/src/steps/18-picking/file.ts:28 (openFromFile)
- scenario: Choose a large Stoat save, then choose a smaller save after the first picker closes but while its file is still being read → the smaller save can load first, then the earlier read replaces its scene, history, and status. The latest file chosen should remain open.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/commands.ts
- size: function
- cause: no ordering guard across overlapping file reads
- confidence: sure

## Add box stays enabled on a locked boxes layer
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:140 (StoatEditor)
- scenario: Lock the boxes layer with empty row slots and press B or click Add box → the slot-count predicate enables the action, then scene.add rejects insertion into the locked layer. All entry points should refuse before attempting the write.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/edits.ts
- size: function
- cause: slot eligibility ignores the destination lock
- confidence: sure

## The sidebar clips its overview at its supported minimum width
- where: apps/guide-stoat/src/steps/18-picking/Stoat.css:57 (.stoat-side)
- scenario: Drag the panel seam to the 200px minimum → the 240px fixed-width overview cannot fit and its right edge sits outside the visible panel. The overview should fit throughout the resize range.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/18-picking/Stoat.tsx
- size: function
- cause: sidebar minimum smaller than its fixed-width canvas
- confidence: sure

## Files read

apps/guide-stoat/src/steps/18-picking/ActionButton.tsx
apps/guide-stoat/src/steps/18-picking/BoxInsert.tsx
apps/guide-stoat/src/steps/18-picking/DispatchLog.tsx
apps/guide-stoat/src/steps/18-picking/HistoryPanel.tsx
apps/guide-stoat/src/steps/18-picking/PageCaption.tsx
apps/guide-stoat/src/steps/18-picking/SelectionList.tsx
apps/guide-stoat/src/steps/18-picking/Stoat.css
apps/guide-stoat/src/steps/18-picking/Stoat.tsx
apps/guide-stoat/src/steps/18-picking/TreePanel.tsx
apps/guide-stoat/src/steps/18-picking/arrange.ts
apps/guide-stoat/src/steps/18-picking/commands.ts
apps/guide-stoat/src/steps/18-picking/connect.ts
apps/guide-stoat/src/steps/18-picking/drawBox.ts
apps/guide-stoat/src/steps/18-picking/edits.ts
apps/guide-stoat/src/steps/18-picking/file.ts
apps/guide-stoat/src/steps/18-picking/handle.ts
apps/guide-stoat/src/steps/18-picking/menus.ts
apps/guide-stoat/src/steps/18-picking/paint.ts
apps/guide-stoat/src/steps/18-picking/preset.ts
apps/guide-stoat/src/steps/18-picking/tools.ts

<!-- done: 8 findings, files read: 20 -->
