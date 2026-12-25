## Resizing the sidebar can push panels beyond the editor
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.css:78 (.stoat-main)
- scenario: At a 900 px editor width, drag the sidebar to 480 px. The main column has a 560 px canvas as its minimum content width and the sidebar cannot shrink. The seam and panels overflow instead of respecting the available width.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
- size: design
- cause: fixed canvas width and independent sidebar limit
- confidence: sure

## The color slider claims the Start box is blue after Recolor hands it a gradient
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:223 (StoatEditor)
- scenario: Click Recolor on the initial scene. Start receives Done's gradient, but the slider reports the blue swatch as its current value. After deleting Start, the same slider remains interactive and its writes silently do nothing.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/19-snapping/edits.ts
- size: function
- cause: unknown fill and missing target are both coerced to palette index zero
- confidence: sure

## Open accepts scene documents whose node data Stoat cannot render
- where: apps/guide-stoat/src/steps/19-snapping/file.ts:29 (openFromFile)
- scenario: Open a valid Weasel scene document with a rect mark on the boxes layer and null node data. The generic decoder validates the scene envelope without establishing StoatData, and loadState replaces the active scene. SelectionList and the box painter then dereference data.role during rendering instead of Open rejecting the file before replacing the scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked application schema at the file boundary
- confidence: sure

## Add box stays available when the destination layer is locked
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:166 (StoatEditor)
- scenario: Lock the boxes layer in Paint order while the row still has free slots, then click Add box. Its availability check passes, but addBox calls scene.add on the locked layer, which throws. The toolbar and menu should disable the command with the lock reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/edits.ts
- size: function
- cause: eligibility checks capacity only
- confidence: sure

## Start's color slider throws when Start is locked
- where: apps/guide-stoat/src/steps/19-snapping/edits.ts:68 (setBoxColor)
- scenario: Lock Start in Paint order, then use the color slider's arrow key or drag its thumb. The input handler calls scene.update on the locked node and throws. The slider should be disabled while the node or its layer is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
- size: function
- cause: color input bypasses lock eligibility
- confidence: sure

## Recolor attempts to edit locked boxes
- where: apps/guide-stoat/src/steps/19-snapping/edits.ts:48 (recolor)
- scenario: Lock Work in Paint order and click Recolor. The action remains available and submits a setData op for Work, which the scene mutation guard refuses. The command should refuse up front if it requires rotating the entire palette.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/commands.ts
- size: function
- cause: recolor batch ignores effective locks
- confidence: sure

## A non-box above a target masks it from Connect
- where: apps/guide-stoat/src/steps/19-snapping/connect.ts:50 (boxAt)
- scenario: Connect two boxes, then bring the link to the front using Arrange. Drag a new connection to one of those boxes' centers, where the frontmost link ends. The center can snap successfully, but the single-best pick returns the link and no connection is made. The target lookup should find the topmost eligible box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: box filtering happens after choosing a single hit
- confidence: likely

## Modified clicks on a connection handle claim the press without consuming the click
- where: apps/guide-stoat/src/steps/19-snapping/connect.ts:112 (connectContribution)
- scenario: Hold Shift, press a selected box's connection handle, then release without dragging. The handle claims the pointer and its drag binding allows Shift, but the click absorber only matches unmodified input, leaving a claimed click without a handler.
- evidence: read
- severity: low
- fix:
- size: line
- cause: click absorber uses narrower modifiers than the handle
- confidence: sure

## Files read

apps/guide-stoat/src/steps/19-snapping/ActionButton.tsx
apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx
apps/guide-stoat/src/steps/19-snapping/DispatchLog.tsx
apps/guide-stoat/src/steps/19-snapping/HistoryPanel.tsx
apps/guide-stoat/src/steps/19-snapping/PageCaption.tsx
apps/guide-stoat/src/steps/19-snapping/SelectionList.tsx
apps/guide-stoat/src/steps/19-snapping/Stoat.css
apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
apps/guide-stoat/src/steps/19-snapping/TreePanel.tsx
apps/guide-stoat/src/steps/19-snapping/arrange.ts
apps/guide-stoat/src/steps/19-snapping/centers.ts
apps/guide-stoat/src/steps/19-snapping/commands.ts
apps/guide-stoat/src/steps/19-snapping/connect.ts
apps/guide-stoat/src/steps/19-snapping/drawBox.ts
apps/guide-stoat/src/steps/19-snapping/edits.ts
apps/guide-stoat/src/steps/19-snapping/file.ts
apps/guide-stoat/src/steps/19-snapping/handle.ts
apps/guide-stoat/src/steps/19-snapping/menus.ts
apps/guide-stoat/src/steps/19-snapping/paint.ts
apps/guide-stoat/src/steps/19-snapping/preset.ts
apps/guide-stoat/src/steps/19-snapping/rulers.ts
apps/guide-stoat/src/steps/19-snapping/tools.ts

<!-- done: 8 findings, files read: 22 -->
