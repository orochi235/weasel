## The canvas caption can extend the stage's scrollable area
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.css:31 (.stoat-stage)
- scenario: Pan the page origin to the right or below the canvas → the absolutely positioned caption translates beyond the canvas and contributes to scrollable overflow, letting the stage scroll into space beyond the drawing. The overlay should be clipped at the canvas edge while the stage can still scroll through the canvas on a narrow screen.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
- size: design
- cause: caption and canvas share the scroll container without an overlay clip
- confidence: likely

## Opening another Weasel document can crash the box list
- where: apps/guide-stoat/src/steps/12-gestures/file.ts:29 (openFromFile)
- scenario: Open a valid Weasel scene document containing a boxes-layer mark whose application data is null, or a mark with role box and no fill → the generic decoder accepts the scene envelope and the load installs it. Stoat then dereferences data.role or data.fill in its render path. Open should reject data Stoat cannot render before replacing the current scene.
- evidence: read
- severity: medium
- size: design
- cause: generic decoder type parameters do not validate application data
- confidence: sure

## The history panel describes an undo from the previously opened document
- where: apps/guide-stoat/src/steps/12-gestures/HistoryPanel.tsx:13 (HistoryPanel)
- scenario: Undo Recolor, then open a saved document with empty history → its history list shows only Start of history while Last step can still say undo: Recolor. Open replaces the document in the same scene instance, so the effect keyed on scene does not reset the local readout.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
- size: function
- cause: last-step state follows scene instance lifetime instead of document lifetime
- confidence: likely

## A slower earlier Open can replace the result of a later Open
- where: apps/guide-stoat/src/steps/12-gestures/file.ts:29 (openFromFile)
- scenario: Choose a large saved document, then choose a small one while the first file read is still pending → the smaller document can load first, then the earlier read can replace its scene, history and status. The later request should determine which document opens.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/12-gestures/commands.ts
- size: function
- cause: asynchronous opens write shared state in completion order
- confidence: sure

## The gesture log misses context menus opened from the keyboard
- where: apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:82 (watchGestures)
- scenario: Focus the canvas and press the context menu key or Shift+F10 on a browser that dispatches contextmenu for it → the log can show a key route but has no listener for the resulting contextmenu. Its pointer recognizer only produces contextmenu from pointer sequences, so the keyboard-invoked context menu has no context-menu route in the log.
- evidence: read
- severity: low
- size: function
- cause: context menu observation depends on a pointer press
- confidence: sure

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
