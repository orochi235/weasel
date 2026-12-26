## The sidebar can be resized narrower than its overview
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:268 (StoatEditor)
- scenario: Drag Resize panels to its 200px minimum. The fixed 240px overview exceeds the entire sidebar width, even before its border and any scrollbar, so the overview needs horizontal scrolling at a width the handle advertises as usable.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.css
- size: function
- cause: sidebar bounds and stacking threshold ignore overview width
- confidence: sure

## Chapter 19 draws boxes outside the group the user entered
- where: apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx:29 (BoxInsert)
- scenario: Double-click to enter the opening group, choose Box, and drag a new box. The insert action resolves the entered group as the destination, but the override writes the box as a root with a world pose. Leaving the group and moving it shows that the new box is not a member. The same interaction in Chapter 18 inserts into the group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hard-coded root insertion
- confidence: sure

## A connection drag can finish from a box that has been locked or hidden
- where: apps/guide-stoat/src/steps/19-snapping/connect.ts:62 (connectAction)
- scenario: Start connecting Work to Start, then use a second pointer on Paint order to lock or hide Work before releasing over Start. The source check still accepts Work and creates a link from it. The source should be rechecked for reachability at release, as the destination already is through the picker.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source revalidation checks role only
- confidence: likely

## Chapter 22 can replay a box insert into a different parent
- where: apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx:39 (BoxInsert)
- scenario: On a replay of the insert action, the engine supplies the original destination in InsertEnds.parent. If the current entered group differs, BoxInsert uses that group instead. If the pinned destination is gone, the same path can place a box elsewhere instead of refusing the replay.
- evidence: read
- severity: low
- fix:
- size: function
- cause: commit discards the pinned insert parent
- confidence: sure

## The first wheel dispatch after switching canvases can be missing from the production log
- where: apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx:79 (DispatchLog)
- scenario: In the production chapter, wheel over the main canvas, then wheel once over the overview. The overview is activated and resolves the wheel in the same event handler. Its trace has no watcher until React switches the log's effect, so the overview pans without the corresponding dispatch row.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/17-presets/Stoat.tsx
- size: function
- cause: recording follows active trace through a passive effect
- confidence: sure

## The dispatch log collapses in a short frame
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:254 (StoatEditor)
- scenario: Open the chapter in a wide, short frame or shrink its height until the toolbars, palette, and 320px stage use the available space. The imported Chapter 16 stylesheet allows the body and log to shrink to zero, so the log collapses even when it contains dispatches. Scrolling the outer app can reveal the overflowing stage but gives the log no height. Chapter 19 imports the same stylesheet and lays out the log the same way.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.css, apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
- size: function
- cause: no minimum height for the canvas and log column
- confidence: sure

## The last-operation panel can cover the Arrange keymap hint
- where: apps/guide-stoat/src/steps/22-editing/Stoat.css:171 (.stoat-last-operation)
- scenario: Resize the sidebar until the main stage is about 200px wide, draw a box, then press A to open Arrange. The last-operation panel can span nearly the whole stage and is painted over the bottom-left keymap hint. Both are visible UI at the same time and need separate space.
- evidence: read
- severity: low
- fix:
- size: function
- cause: both overlays share the bottom edge without reserving space
- confidence: likely

## Drawing a box on the locked boxes layer throws during commit
- where: apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx:28 (BoxInsert)
- scenario: Lock the boxes layer in Paint order, choose the Box tool, and drag on the page. The insert dep sends a write to the locked layer through the commit adapter, whose scene.add throws. The insert dep should return null for the refused draw, as it does in Chapters 17 and 22.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing destination layer lock check
- confidence: sure

## Files read

apps/guide-stoat/src/steps/15-keys/Stoat.css
apps/guide-stoat/src/steps/15-keys/Stoat.tsx
apps/guide-stoat/src/steps/15-keys/arrange.ts
apps/guide-stoat/src/steps/15-keys/commands.ts
apps/guide-stoat/src/steps/15-keys/file.ts
apps/guide-stoat/src/steps/15-keys/menus.ts
apps/guide-stoat/src/steps/15-keys/move.ts
apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx
apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx
apps/guide-stoat/src/steps/17-presets/Stoat.tsx
apps/guide-stoat/src/steps/17-presets/menus.ts
apps/guide-stoat/src/steps/17-presets/preset.ts
apps/guide-stoat/src/steps/17-presets/tools.ts
apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx
apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
apps/guide-stoat/src/steps/19-snapping/centers.ts
apps/guide-stoat/src/steps/19-snapping/connect.ts
apps/guide-stoat/src/steps/19-snapping/drawBox.ts
apps/guide-stoat/src/steps/19-snapping/handle.ts
apps/guide-stoat/src/steps/19-snapping/preset.ts
apps/guide-stoat/src/steps/19-snapping/rulers.ts
apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx
apps/guide-stoat/src/steps/22-editing/Preferences.tsx
apps/guide-stoat/src/steps/22-editing/Stoat.css

<!-- done: 8 findings, files read: 24 -->
