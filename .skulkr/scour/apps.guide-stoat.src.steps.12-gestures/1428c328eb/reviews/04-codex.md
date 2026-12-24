## Short editor frames can hide the gesture log
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.css:91 (.stoat-main)
- scenario: In a short, wide guide frame, the wrapped toolbar leaves less than 320px for the body. The fixed-height, nonshrinking stage consumes the remaining space and the log's scrolling list shrinks to zero. The desktop body provides no vertical scroll path to recover the log.
- evidence: read
- severity: medium
- size: function
- cause: fixed-height stage in a shrinking column without a scroll fallback
- confidence: sure

## Open accepts scene documents with incompatible node data
- where: apps/guide-stoat/src/steps/12-gestures/file.ts:29 (openFromFile)
- scenario: Open a valid core scene document with a mark whose data is null, or a mark with role box and no fill or stroke. The generic decoder validates the scene envelope and casts its data to StoatData. Loading succeeds and Stoat's render and sidebar code dereference the incompatible data. Open should reject the document before replacing the current scene.
- evidence: read
- severity: medium
- size: function
- cause: unchecked app-specific data at the file boundary
- confidence: sure

## The gesture log drops bindable modifier-key presses
- where: apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:83 (watchGestures)
- scenario: Focus the canvas and press Shift alone. The kit supports a key binding naming Shift, including matching it with its own modifier flag set, but the watcher's keydown filter prevents the gesture log from showing or matching that event.
- evidence: read
- severity: low
- size: line
- cause: unconditional modifier-key filtering
- confidence: sure

## The color slider changes its scale during the same drag
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx:207 (StoatEditor)
- scenario: Choose a paint color outside the palette and Paint Start, then drag Start's color thumb. The first palette preview writes a color immediately and changes the slider's minimum from -1 to 0. This moves the detents while the pointer is still down, so the thumb can jump and the same track position can map to a different color within the edit.
- evidence: read
- severity: low
- size: function
- cause: live preview value controls the slider domain
- confidence: likely

## The history readout retains an undo from the previous document
- where: apps/guide-stoat/src/steps/12-gestures/HistoryPanel.tsx:15 (HistoryPanel)
- scenario: Save an untouched document, add a box, undo it, and open the saved document. Open loads into the same scene object, so the HistoryPanel observer stays mounted and its previous “undo: Add box” readout persists below the newly loaded empty history. The new document should start with no last step.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx, apps/guide-stoat/src/steps/12-gestures/commands.ts
- size: function
- cause: readout lifetime follows scene identity across document replacement
- confidence: likely

## Files read

apps/guide-stoat/src/steps/12-gestures/ActionButton.tsx
apps/guide-stoat/src/steps/12-gestures/GestureLog.tsx
apps/guide-stoat/src/steps/12-gestures/HistoryPanel.tsx
apps/guide-stoat/src/steps/12-gestures/PageCaption.tsx
apps/guide-stoat/src/steps/12-gestures/SelectionList.tsx
apps/guide-stoat/src/steps/12-gestures/Stoat.css
apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
apps/guide-stoat/src/steps/12-gestures/TreePanel.tsx
apps/guide-stoat/src/steps/12-gestures/commands.ts
apps/guide-stoat/src/steps/12-gestures/drawBox.ts
apps/guide-stoat/src/steps/12-gestures/edits.ts
apps/guide-stoat/src/steps/12-gestures/file.ts
apps/guide-stoat/src/steps/12-gestures/menus.ts
apps/guide-stoat/src/steps/12-gestures/paint.ts
apps/guide-stoat/src/steps/12-gestures/watchGestures.ts
<!-- done: 5 findings, files read: 15 -->
