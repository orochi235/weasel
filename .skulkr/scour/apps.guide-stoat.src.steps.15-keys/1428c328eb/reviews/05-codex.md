## Recolor attempts to edit locked boxes
- where: apps/guide-stoat/src/steps/15-keys/edits.ts:51 (recolor)
- scenario: Lock Start or the boxes layer in Paint order, then choose Edit → Recolor. The action remains enabled and submits a data update for the locked box, which the scene's mutation guard rejects. The command should refuse the operation up front and explain the lock.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/commands.ts
- size: function
- cause: recolor has no lock eligibility check
- confidence: sure

## Add box remains enabled when the destination layer is locked
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:161 (StoatEditor)
- scenario: Lock the boxes layer before adding four boxes, then press B or click Add box. The slot-count check passes and addBox calls scene.add on the locked layer, which throws. The action should refuse with a lock reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/edits.ts
- size: line
- cause: enabled checks capacity only
- confidence: sure

## Resizing a box leaves its label centered in the old rectangle
- where: apps/guide-stoat/src/steps/15-keys/drawBox.ts:68 (LABEL_PAINTER.paint)
- scenario: With the default kit drag mode, resize Start from its right or bottom edge. The label is centered in its fixed 120-by-80 child pose, whose parent-relative position follows the box but whose dimensions are independent of the resized rectangle. The label should follow the new center during preview and after release.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx, apps/guide-stoat/src/steps/15-keys/edits.ts
- size: design
- cause: label bounds are authored once
- confidence: likely

## The dispatch log drops the first input on a newly active canvas in production
- where: apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:74 (DispatchLog)
- scenario: In a production build, start on the main canvas and first interact with the overview by clicking a box. Its dispatcher has its own trace, which records in production only while watched. The log switches its watcher in a React effect after activation, so the input that activates the overview can run before its trace records anything. The log should capture the activating input on either canvas.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx
- size: design
- cause: recording starts after active scope changes
- confidence: likely

## The page caption can scroll into view beyond the canvas
- where: apps/guide-stoat/src/steps/15-keys/Stoat.css:29 (.stoat-stage)
- scenario: Pan the page far enough to put its top-left corner beyond the right or bottom edge. The transformed absolute caption contributes scrollable overflow to the same wrapper that scrolls the canvas, so the user can scroll past the canvas into the caption's overflow. The caption should clip to the canvas while the wrapper scrolls only the canvas surface.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx
- size: function
- cause: the caption and canvas share the same scrollable overflow
- confidence: likely

## A short editor frame can leave the dispatch log with no visible height
- where: apps/guide-stoat/src/steps/15-keys/Stoat.css:23 (.stoat-stage)
- scenario: Use the editor in a short frame at a width above the stacking breakpoint. Once the wrapping toolbar leaves less than 320 pixels for the body, the fixed-height stage refuses to shrink, the log shrinks to zero, and the horizontal body has no scrolling path to reach it. Dispatch records should remain reachable in a short frame.
- evidence: read
- severity: medium
- size: function
- cause: fixed-height stage consumes all available space
- confidence: sure

## The history readout survives opening a different document
- where: apps/guide-stoat/src/steps/15-keys/HistoryPanel.tsx:15 (HistoryPanel)
- scenario: Undo an edit, then open a saved scene with different history. Open loads into the same scene object and clears or replaces the history, but the readout still says Undo for the previous document because only observed steps replace its state and the scene identity never changes. The new document should start with a fresh readout.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx, apps/guide-stoat/src/steps/15-keys/commands.ts
- size: function
- cause: readout lifetime keyed to scene object
- confidence: sure

## A box locked during a custom drag still receives a pose write on release
- where: apps/guide-stoat/src/steps/15-keys/move.ts:47 (moveBoxesAction)
- scenario: Start moving Start in Boxes' own move mode, then lock it from Paint order with another pointer before releasing the drag. The action retains the initially selected ids and tries to write Start's pose even though the scene now refuses it as locked. A drag whose target becomes locked should stop previewing it and end without the rejected write.
- evidence: read
- severity: medium
- size: function
- cause: release commits captured targets without revalidating them
- confidence: likely

## Files read

apps/guide-stoat/src/steps/15-keys/ActionButton.tsx
apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx
apps/guide-stoat/src/steps/15-keys/HistoryPanel.tsx
apps/guide-stoat/src/steps/15-keys/PageCaption.tsx
apps/guide-stoat/src/steps/15-keys/SelectionList.tsx
apps/guide-stoat/src/steps/15-keys/Stoat.css
apps/guide-stoat/src/steps/15-keys/Stoat.tsx
apps/guide-stoat/src/steps/15-keys/TreePanel.tsx
apps/guide-stoat/src/steps/15-keys/arrange.ts
apps/guide-stoat/src/steps/15-keys/bindings.ts
apps/guide-stoat/src/steps/15-keys/commands.ts
apps/guide-stoat/src/steps/15-keys/drawBox.ts
apps/guide-stoat/src/steps/15-keys/edits.ts
apps/guide-stoat/src/steps/15-keys/file.ts
apps/guide-stoat/src/steps/15-keys/menus.ts
apps/guide-stoat/src/steps/15-keys/move.ts
apps/guide-stoat/src/steps/15-keys/paint.ts

<!-- done: 8 findings, files read: 17 -->
