## Add box stays available on a locked boxes layer and throws
- where: apps/guide-stoat/src/steps/15-keys/edits.ts:30 (addBox)
- scenario: Lock the boxes layer in Paint order, then press B or click Add box with an empty slot. The action still offers the edit and scene.add refuses the locked destination. The command should be unavailable and leave the scene alone.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx
- size: function
- cause: slot availability is the only eligibility check
- confidence: sure

## Recolor includes locked boxes in the rotation
- where: apps/guide-stoat/src/steps/15-keys/edits.ts:48 (recolor)
- scenario: Lock Start in Paint order and choose Recolor. The batch includes a write to Start and the scene lock guard refuses it. Recolor should rotate the remaining editable boxes without touching Start.
- evidence: read
- severity: medium
- size: line
- cause: paint-order enumeration ignores effective locks
- confidence: sure

## Custom move commits to nodes locked during the drag
- where: apps/guide-stoat/src/steps/15-keys/move.ts:47 (moveBoxesAction)
- scenario: Switch to Boxes' own move and start dragging Work. While holding the drag, lock its group through the Paint order controls using the keyboard or a second pointer. Work remains a preview target, and releasing still tries to write its captured pose through the lock guard. It should stop previewing and skip the locked node.
- evidence: read
- severity: medium
- size: function
- cause: captured operands are never revalidated
- confidence: sure

## Boxes inside a selected group move twice in custom drag mode
- where: apps/guide-stoat/src/steps/15-keys/move.ts:24 (moveBoxesAction)
- scenario: In the Boxes list select Group (Work, Done), then extend the selection to Work. Switch to Boxes' own move and drag the selected body. Moving the group carries Work, and the loop also applies the pointer delta to Work in the group's frame. Work should travel with the group by one pointer delta.
- evidence: read
- severity: medium
- size: function
- cause: selected descendants are not removed when their ancestor already carries them
- confidence: sure

## A resized box loses its centered label
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:100 (label)
- scenario: Select Start and drag its right resize handle outward with the default kit mover. The mark is resized, but its label is centered in its original 120-by-80 child rectangle. The label should stay centered in the resized box. Added boxes use the same fixed label pose.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/edits.ts, apps/guide-stoat/src/steps/15-keys/drawBox.ts
- size: design
- cause: label dimensions are independent of their parent
- confidence: sure

## Color cancellation can undo a separate layer edit
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:190 (previewColor)
- scenario: Start a color drag and toggle the backdrop layer with a second pointer or keyboard before the drag ends. The document-wide journal captures the visibility edit as well. Canceling the slider restores the backdrop flag, and committing groups the visibility change into Color. The unrelated edit should keep its own history entry.
- evidence: read
- severity: medium
- size: function
- cause: a scene-wide journal stays active for a single control's edit
- confidence: sure

## Dispatch log loses input when switching canvases in production
- where: apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:74 (DispatchLog)
- scenario: In the production guide, click an inactive overview canvas and then switch back and forth. The log watches only the trace from the currently active scope, and only after the effect from the scope change runs. A matching dispatch on the input that activates the other canvas can occur before its ring has a watcher and is lost. The active canvas's log should include its activating input.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx
- size: design
- cause: recording starts after the active trace changes
- confidence: likely

## The dispatch log collapses to zero height in short windows
- where: apps/guide-stoat/src/steps/15-keys/Stoat.css:95 (.stoat-dispatches)
- scenario: In a desktop-width window with less than 320 pixels left below the wrapping toolbar, press B. The fixed-height stage cannot shrink and the log's flex height becomes zero, so scrolling the enclosing step can reveal the stage but cannot reveal any dispatch records. The log needs a scrollable visible area at this height.
- evidence: read
- severity: medium
- size: function
- cause: the log can shrink to zero while its preceding canvas cannot shrink
- confidence: sure

## History keeps reporting an edit from the document that was replaced
- where: apps/guide-stoat/src/steps/15-keys/HistoryPanel.tsx:13 (HistoryPanel)
- scenario: Use Add box, then open a saved file from before that edit. The list is rebuilt from the loaded history, but Last step still reports Add box because Open changes the scene in place and restoration emits no history step. The readout should reset when the document changes.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/commands.ts, apps/guide-stoat/src/steps/15-keys/Stoat.tsx
- size: function
- cause: the last-step state outlives document replacement
- confidence: sure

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

<!-- done: 9 findings, files read: 17 -->
