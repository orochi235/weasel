## A canceled color drag rolls back unrelated edits
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:165 (previewColor), apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:156 (previewColor)
- scenario: Drag Start's color with a mouse, then use a second pointer to lock the backdrop in Paint order. Cancel the slider drag. The scene routes both edits into the open Color journal, so cancel takes back the backdrop lock too. Releasing instead folds the lock into the Color entry. The lock should survive cancel and keep its own history entry.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/11-save/edits.ts, apps/guide-stoat/src/steps/12-gestures/edits.ts
- size: design
- cause: a scene-wide journal is used for a control-local preview
- confidence: sure

## Zoom out enlarges a page fitted to a narrow canvas
- where: apps/guide-stoat/src/steps/11-save/commands.ts:52 (zoomBy), apps/guide-stoat/src/steps/12-gestures/commands.ts:58 (zoomBy)
- scenario: Fit the 600-world-unit page in a 160 CSS-pixel canvas. With 16 pixels of padding at each edge, Fit page sets zoom to about 21.3%. Click Zoom out. Its 25% lower bound forces the scale up to 25%, making the page larger. Zoom out should decrease the scale or leave it where it is.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: Fit page and the zoom commands use different lower bounds
- confidence: sure

## Save persists an uncommitted slider preview without an undo entry
- where: apps/guide-stoat/src/steps/12-gestures/file.ts:17 (saveToFile), apps/guide-stoat/src/steps/12-gestures/commands.ts:76 (commandsOf)
- scenario: While holding a Start color drag after its first preview, activate Save with another pointer. The snapshot contains the preview color, but the serialized root history omits the open journal. Cancel the drag and reopen the download. It contains the canceled color with no Color entry to undo it. Chapter 11 already gates Save on the journal closing.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: Save lost its active-journal guard in Chapter 12
- confidence: sure

## The Chapter 11 sidebar can consume the entire canvas width
- where: apps/guide-stoat/src/steps/11-save/Stoat.tsx:155 (StoatEditor), apps/guide-stoat/src/steps/11-save/Stoat.css:23 (.stoat-stage)
- scenario: Open the embedded chapter in a 210 CSS-pixel-wide pane. After the app's horizontal padding, the body has about 198 pixels. The sidebar takes all but the 5-pixel seam, and the stage can shrink to zero. Even at 240 pixels, Fit page cannot show the whole page in the remaining space at the kit's minimum zoom. The canvas needs usable space at these widths.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: sidebar minimum leaves no usable width for the stage
- confidence: sure

## The route log merges distinct dead-key shortcuts and matches only the last one
- where: apps/guide-stoat/src/steps/12-gestures/GestureLog.tsx:57 (GestureLog)
- scenario: With a Mac keyboard layout where Option+E and Option+U both produce dead keys, press them consecutively on the canvas. Both events render as keyDown(Dead) +alt, so the log turns them into one row and overwrites the first event. The matcher can distinguish the two using KeyE and KeyU. Typing [*:*] keyDown(e) +alt should still find the first event, but the combined row now tests only the second.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: formatted route equality is used as matcher equivalence
- confidence: sure

## The gesture watch can recognize a drag after the button is already up
- where: apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:94 (watchGestures)
- scenario: Press the canvas and release outside the watched document without a delivered pointerup or window blur. Return over the canvas with the mouse button up. A move with buttons equal to zero still enters the recognizer as a held pointer and can turn the original press into a drag. The canvas's pointer sessions already treat a move with the pressed button missing as a missed release.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: movement is accepted from a tracked pointer without checking its held buttons
- confidence: likely

## Group accepts a backdrop selection that the scene cannot reparent
- where: apps/guide-stoat/src/steps/08-selection/groups.ts:12 (groupMembersOf), apps/guide-stoat/src/steps/08-selection/groups.ts:30 (groupSelection)
- scenario: With the Chapter 8 scene, unlock the backdrop layer and select its backdrop node through the documented selection API. The helper accepts that root and creates a group on the boxes layer, then scene.move throws because the backdrop's layer is below the new parent's. Eligibility should reject the edit or grouping should choose a compatible layer.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the hard-coded destination layer is ignored by the grouping check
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

<!-- done: 7 findings, files read: 18 -->
