## The Start color slider displays blue for custom paints and for a deleted box
- where: apps/guide-stoat/src/steps/35-forge/toolbars.tsx:90 (HistoryBar)
- scenario: Give Start a custom fill in the inspector, or delete Start. The slider shows and announces the first blue swatch in either case. After deletion it still accepts edits, but every edit is discarded. It should distinguish an unrepresented paint from a blue fill and disable the control when Start is absent.
- evidence: read
- severity: low
- size: function
- cause: missing and unmapped colors collapse into the first swatch
- confidence: sure

## Drawing a box ignores the group the user entered
- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter the opening group and draw a box inside it with the Box tool. The custom insert places it directly on the page. Moving or turning the group leaves the new box behind. The builtin insert resolves the entered group through the insertInto dep, and Stoat's Paste does the same.
- evidence: read
- severity: medium
- size: function
- cause: custom insert omits the active container when resolving the insertion site
- confidence: sure

## Drawing or duplicating a box advances the Add box numbering
- where: apps/guide-stoat/src/steps/35-forge/edits.ts:22 (addedBoxesOf)
- scenario: Draw one box with the Box tool, then invoke Add box for the first time. The first lane box is named Box 2 and painted in the second slot color. The count treats the drawn box as a prior Add box operation, even when it is on another page.
- evidence: read
- severity: low
- size: design
- cause: all nonstarter boxes are used as a proxy for boxes made by Add box
- confidence: sure

## The canvas and sidebar overflow narrow workspaces
- where: apps/guide-stoat/src/steps/35-forge/Stoat.css:65 (.stoat-body)
- scenario: Open Stoat in a 700 px wide frame. The main column retains the 560 px canvas, the sidebar cannot shrink below its configured 200 px minimum, and the seam and outer padding require more width. The sidebar extends past the frame instead of remaining within the workspace.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/Stoat.tsx
- size: design
- cause: fixed canvas and nonshrinking sidebar share an unwrapped row
- confidence: sure

## Add box remains enabled for a locked lane
- where: apps/guide-stoat/src/steps/35-forge/edits.ts:32 (canAddBox)
- scenario: Lock the empty lane using Paint order and press B. The action advertises that it can run because the lane has room, then scene.add throws when it tries to insert under the locked lane. The action should refuse before writing.
- evidence: read
- severity: medium
- size: function
- cause: availability checks capacity without checking the destination lock
- confidence: sure

## Recolor tries to write locked boxes
- where: apps/guide-stoat/src/steps/35-forge/edits.ts:59 (recolor)
- scenario: Lock Work in Paint order, then invoke Recolor. The command includes Work in its batch, and its setData op reaches scene.update, which throws for the locked node. A locked box should be excluded from the rotation or cause the command to refuse before applying the batch.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/commands.ts
- size: function
- cause: the recolor batch includes locked nodes
- confidence: sure

## Start's color slider attempts to edit a locked Start
- where: apps/guide-stoat/src/steps/35-forge/toolbars.tsx:103 (HistoryBar)
- scenario: Lock Start in Paint order and move its color slider. The slider sends a write to setBoxColor, which calls scene.update and hits the lock guard. The control should refuse editing while Start is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/edits.ts
- size: function
- cause: the slider's edit path ignores effective locks
- confidence: sure

## Canceling a color drag leaves its preview in the document
- where: apps/guide-stoat/src/steps/35-forge/toolbars.tsx:103 (HistoryBar)
- scenario: Drag Start's color thumb to a different swatch and cancel the gesture. Every preview already called setBoxColor. Slider reports cancellation separately from onChange, so the app neither restores the original fill nor seals the coalescing entry on this path.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/edits.ts
- size: function
- cause: preview writes are committed and cancellation is unhandled
- confidence: sure

## A slow Open can overwrite a newer Open
- where: apps/guide-stoat/src/steps/35-forge/file.ts:35 (openFromFile)
- scenario: Choose a large JSON document containing pictures, then choose a small document while the first file is still being read. If the second read completes first, it loads and reports success, then the older read replaces its scene and history. The latest chosen file should own the result, as in the save chapter's file loader.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/commands.ts
- size: function
- cause: asynchronous file reads have no supersession check
- confidence: sure

## New retains selection from the previous document
- where: apps/guide-stoat/src/steps/35-forge/document.ts:116 (loadFirstDocument)
- scenario: Select Work, then invoke New. The new starter document has its own Work with the same ID, and loadState keeps selection IDs that are still legal. The inspector and selection chrome remain on the new Work even though the selection belonged to the previous document.
- evidence: read
- severity: low
- size: line
- cause: load-in-place retains legal selection IDs across document replacement
- confidence: sure

## Connection drags can snap to a hidden box
- where: apps/guide-stoat/src/steps/35-forge/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide Work in Paint order, then drag the handle from Start past Work's old center with snapping on. The source still offers the hidden center because render order includes the node and drawnBox reads its pose without testing visibility. The overlay can snap to empty space, where the release picker cannot find a box.
- evidence: read
- severity: medium
- size: line
- cause: the center source omits the visibility gate used by picking
- confidence: sure

## Canceling a stencil carry can still insert a box
- where: apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx:100 (StencilPalette)
- scenario: Drag a stencil, bring the pointer back over its row, press Escape while still holding the mouse button, then release. Escape cancels the carry and clears its ghost, but the row's ensuing click inserts a stencil through its separate click path. Only the normal drag-end path suppresses that click.
- evidence: read
- severity: medium
- size: function
- cause: carry cancellation leaves the activation click armed
- confidence: likely

## A modified click on a connection handle has no matching action
- where: apps/guide-stoat/src/steps/35-forge/connect.ts:120 (connectContribution)
- scenario: Hold Shift or Ctrl and press and release a connection handle without crossing the drag threshold. The exclusive handle claims the press, but its grab binding only matches an unmodified click. The click goes unhandled and can produce the development warning the grab action exists to absorb.
- evidence: read
- severity: low
- size: line
- cause: grab-click modifiers do not cover the handle's claimed presses
- confidence: sure

## Saving during a paint preview can save a change with no undo entry
- where: apps/guide-stoat/src/steps/35-forge/file.ts:18 (saveToFile)
- scenario: Drag the inspector's paint control and press the Save shortcut while the preview journal is still open. Save serializes the current scene and committed history without checking the active journal. The resulting document can contain the preview without an undo entry for it, even if the user subsequently cancels the edit in the editor. The earlier save chapter guards this condition with canSave.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/commands.ts
- size: function
- cause: Save ignores an active preview journal
- confidence: likely

## Files read

apps/guide-stoat/src/steps/35-forge/ActionButton.tsx
apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx
apps/guide-stoat/src/steps/35-forge/CommandDialogs.tsx
apps/guide-stoat/src/steps/35-forge/DispatchLog.tsx
apps/guide-stoat/src/steps/35-forge/GridField.tsx
apps/guide-stoat/src/steps/35-forge/HistoryPanel.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.tsx
apps/guide-stoat/src/steps/35-forge/Panels.tsx
apps/guide-stoat/src/steps/35-forge/SelectionList.tsx
apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx
apps/guide-stoat/src/steps/35-forge/Stoat.css
apps/guide-stoat/src/steps/35-forge/Stoat.tsx
apps/guide-stoat/src/steps/35-forge/StylePanel.tsx
apps/guide-stoat/src/steps/35-forge/TreePanel.tsx
apps/guide-stoat/src/steps/35-forge/arrange.ts
apps/guide-stoat/src/steps/35-forge/centers.ts
apps/guide-stoat/src/steps/35-forge/clipboard.ts
apps/guide-stoat/src/steps/35-forge/commands.ts
apps/guide-stoat/src/steps/35-forge/connect.ts
apps/guide-stoat/src/steps/35-forge/cursors.ts
apps/guide-stoat/src/steps/35-forge/document.ts
apps/guide-stoat/src/steps/35-forge/drawBox.ts
apps/guide-stoat/src/steps/35-forge/edits.ts
apps/guide-stoat/src/steps/35-forge/file.ts
apps/guide-stoat/src/steps/35-forge/fonts.ts
apps/guide-stoat/src/steps/35-forge/handle.ts
apps/guide-stoat/src/steps/35-forge/icons.ts
apps/guide-stoat/src/steps/35-forge/label.ts
apps/guide-stoat/src/steps/35-forge/lane.ts
apps/guide-stoat/src/steps/35-forge/link.ts
apps/guide-stoat/src/steps/35-forge/menus.ts
apps/guide-stoat/src/steps/35-forge/paint.ts
apps/guide-stoat/src/steps/35-forge/prefs.ts
apps/guide-stoat/src/steps/35-forge/preset.ts
apps/guide-stoat/src/steps/35-forge/properties.ts
apps/guide-stoat/src/steps/35-forge/rulers.ts
apps/guide-stoat/src/steps/35-forge/shell.ts
apps/guide-stoat/src/steps/35-forge/stencilDrop.ts
apps/guide-stoat/src/steps/35-forge/stencilHandler.ts
apps/guide-stoat/src/steps/35-forge/stencils.ts
apps/guide-stoat/src/steps/35-forge/theme.ts
apps/guide-stoat/src/steps/35-forge/toolbars.tsx
apps/guide-stoat/src/steps/35-forge/tools.ts

<!-- done: 14 findings, files read: 46 -->
