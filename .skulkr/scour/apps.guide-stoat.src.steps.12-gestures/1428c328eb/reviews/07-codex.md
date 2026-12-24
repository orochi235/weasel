## Paint stays enabled for a selection that contains only locked boxes
- where: apps/guide-stoat/src/steps/12-gestures/paint.ts:35 (paintAction)
- scenario: Select Start in the Boxes list and lock it in Paint order. Paint's eligibility still accepts the selection because it tests only the node's role. The action should refuse the locked selection, as the Start color slider and Recolor do.
- evidence: read
- severity: medium
- size: function
- cause: operand filter ignores scene locks
- confidence: sure

## The gesture log can report a long press after the canvas loses its pointer session
- where: apps/guide-stoat/src/steps/12-gestures/watchGestures.ts:64 (watchGestures)
- scenario: Hold a touch or pen on the canvas and switch focus away before the hold delay expires. The kit's pointer session ends on window blur, but the log clears its recognizer only on pointerup, pointercancel, or unmount. Its armed hold can still log a long press and context menu for the abandoned gesture.
- evidence: read
- severity: low
- size: function
- cause: missing session cancellation on blur
- confidence: sure

## Open accepts scene documents that Stoat cannot render
- where: apps/guide-stoat/src/steps/12-gestures/file.ts:29 (openFromFile)
- scenario: Open a scene document exported by another consumer of the shared scene-document format whose mark has no data. The generic type parameters do not validate node payloads. Loading replaces the current scene, after which Stoat's painters and list code dereference node.data.role. Open should reject incompatible documents before replacement.
- evidence: read
- severity: medium
- size: function
- cause: generic snapshot validation without app schema validation
- confidence: likely

## Short embeds can leave the gesture rows with no visible scroll area
- where: apps/guide-stoat/src/steps/12-gestures/Stoat.css:89 (.stoat-main)
- scenario: Use a frame wider than the narrow-layout breakpoint but short enough that the toolbars and 320px stage consume most of its height. The stage cannot shrink, and the log's list shrinks to zero after its input and output take the remaining space. Vertical scrolling on the list cannot reveal rows in a zero-height viewport. The body should allow reaching the log in short frames.
- evidence: read
- severity: medium
- size: function
- cause: fixed stage height with no vertical overflow fallback
- confidence: sure

## Last step shows an undo from the previous document after Open
- where: apps/guide-stoat/src/steps/12-gestures/HistoryPanel.tsx:13 (HistoryPanel)
- scenario: Undo Recolor, then open a Stoat file saved before any edits. Open replaces the document in the same scene object and the history list updates, but Last step still says undo: Recolor. The output should reset when the document is replaced.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/12-gestures/Stoat.tsx
- size: function
- cause: local step state outlives in-place document replacement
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
