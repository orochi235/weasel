## The gesture chapter saves uncommitted color previews
- where: apps/guide-stoat/src/steps/12-gestures/file.ts:17 (saveToFile)
- scenario: On a touchscreen laptop, hold a color slider drag after changing Start's fill and click Save with the mouse. The file captures the live preview alongside the committed undo stack. Canceling the drag then leaves the download with a color that never became a committed edit and has no matching undo entry. Chapter 11 blocks Save until that edit ends.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/commands.ts
- size: function
- cause: Save omits the active-journal guard
- confidence: sure

## Canceling a color drag can undo a separate toolbar command
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:168 (previewColor)
- scenario: On a touchscreen laptop, drag Start's color by touch and click Add box with the mouse while the drag is held. The new box's batch is recorded in the active Color journal. Canceling the drag removes the added box too. Finishing the drag instead folds Add box into the Color undo step. The same journal setup is in Chapter 12.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
- size: design
- cause: slider holds a scene-wide recording journal while unrelated commands remain enabled
- confidence: sure

## A valid document with pages can replace the scene and crash the editor
- where: apps/guide-stoat/src/steps/11-save/file.ts:44 (openFromFile)
- scenario: Save a Weasel scene document made using the guide's page API with pages on the boxes layer, as in Chapter 32, and with no nodes requiring app-specific registry keys. The page run and pages have undefined data. Open accepts this envelope and replaces the scene, then the Boxes list reads n.data.role on a page node and throws. Open should reject an unsupported document before replacing the current one, or handle its page nodes. Chapter 12 has the same load path and uses the same list.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/file.ts
- size: function
- cause: generic document decode is treated as validation of Stoat's node data
- confidence: sure

## Zoom out can enlarge the page after Fit page
- where: apps/guide-stoat/src/steps/12-gestures/commands.ts:61 (zoomBy)
- scenario: Fit the 600-unit page in a 160-CSS-pixel stage beside the sidebar. After 32 pixels of fit padding the scale is about 21%, below the toolbar's 25% minimum. Zoom out multiplies by 0.8 and then clamps the result up to 25%, enlarging the page. Chapter 11 uses the same conflicting limits.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/commands.ts
- size: function
- cause: fit and incremental zoom use different scale bounds
- confidence: sure

## An unnamed keyboard context menu can be mistaken for a recent right-click
- where: apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:77 (fromPress)
- scenario: In a browser that reports context menus as MouseEvents, right-click on the focused canvas at a point away from its keyboard menu anchor, then immediately press the context-menu key or Shift+F10. If the mouse menu arrived while the button was held, pointerup still records a release. The keyboard menu within the next 500 ms is then suppressed even at unrelated coordinates. The canvas dispatcher checks coordinates for unnamed menus and can distinguish the two.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: unnamed menus match every held or recently released pointer
- confidence: sure

## Files read

apps/guide-stoat/src/steps/08-selection/edits.ts
apps/guide-stoat/src/steps/08-selection/groups.ts
apps/guide-stoat/src/steps/11-save/SelectionList.tsx
apps/guide-stoat/src/steps/11-save/Stoat.css
apps/guide-stoat/src/steps/11-save/Stoat.tsx
apps/guide-stoat/src/steps/11-save/commands.ts
apps/guide-stoat/src/steps/11-save/edits.ts
apps/guide-stoat/src/steps/11-save/file.ts
apps/guide-stoat/src/steps/11-save/menus.ts
apps/guide-stoat/src/steps/11-save/paint.ts
apps/guide-stoat/src/steps/12-gestures/GestureLog.tsx
apps/guide-stoat/src/steps/12-gestures/Stoat.css
apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
apps/guide-stoat/src/steps/12-gestures/commands.ts
apps/guide-stoat/src/steps/12-gestures/edits.ts
apps/guide-stoat/src/steps/12-gestures/file.ts
apps/guide-stoat/src/steps/12-gestures/watchGestures.ts
apps/guide-stoat/src/steps/13-bindings/DispatchLog.tsx

<!-- done: 5 findings, files read: 18 -->
