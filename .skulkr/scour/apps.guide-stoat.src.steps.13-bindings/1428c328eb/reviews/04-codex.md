## Canceling a color drag destroys the existing redo branch
- where: apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:39 (StartColor)
- scenario: Add a box, undo Add box, then start moving the Start color slider and cancel. The first live color write pushes history and clears the redo branch. Cancel undoes Color, leaving the canceled color edit redoable while the original Add box redo is lost. Cancel should preserve the pre-drag history as well as the color.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/edits.ts
- size: design
- cause: live preview writes committed history and cancellation uses undo
- confidence: sure

## A color outside the palette cannot be replaced directly with the first swatch
- where: apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:31 (StartColor)
- scenario: Paint Start with a custom color. The palette places its thumb at zero even though the first swatch is unapplied. Clicking that position or pressing Home leaves the slider value unchanged, so there is no input callback to apply blue. The user must first apply an unwanted intermediary swatch.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/13-bindings/StartColor.tsx
- size: function
- cause: off-palette state shares the first swatch's slider value
- confidence: likely

## Canceling a color drag after another command can leave the preview applied
- where: apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:38 (StartColor)
- scenario: Drag Start from blue to purple, keep the pointer down, and activate Add box with a second pointer. Cancel the slider with Escape. The slider sends its original blue value to onInput before onCancel. Since Add box is now on top, that restoration creates another Color entry and replaces the tracked ID. onCancel undoes the restoration, leaving Start purple. Cancel should restore blue and keep Add box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/edits.ts
- size: design
- cause: rollback input is committed as a new edit across an intervening history entry
- confidence: likely

## Open accepts scene documents whose data the bindings demo cannot render
- where: apps/guide-stoat/src/steps/13-bindings/file.ts:29 (openFromFile)
- scenario: Save a document containing page structure from a later Stoat step such as Chart and open it in Bindings. The shared decoder validates the envelope and generic snapshot but permits nodes whose data is undefined, as page structure uses. Stoat installs the file and its box painter dereferences node.data.role. Open should reject incompatible documents before replacing the current scene.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/drawBox.ts
- size: function
- cause: generic snapshot validation is used as validation of app-specific data
- confidence: likely

## The sidebar collapses when wrapped toolbars consume the available height
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.css:54 (.stoat-body)
- scenario: Open the demo in a short, narrow window where the toolbar wraps. The flex body can shrink to zero while the canvas and dispatch-log column keeps its intrinsic minimum height. The outer scroll container exposes the overflowing canvas, but the stretched sidebar and resize seam still have the collapsed body's height. Scrolling the editor should expose usable panels beside the canvas.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/Stoat.css
- size: line
- cause: the body's flex minimum is smaller than its overflowing canvas column
- confidence: likely

## Files read

apps/guide-stoat/src/steps/13-bindings/ActionButton.tsx
apps/guide-stoat/src/steps/13-bindings/DispatchLog.tsx
apps/guide-stoat/src/steps/13-bindings/HistoryPanel.tsx
apps/guide-stoat/src/steps/13-bindings/PageCaption.tsx
apps/guide-stoat/src/steps/13-bindings/SelectionList.tsx
apps/guide-stoat/src/steps/13-bindings/StartColor.tsx
apps/guide-stoat/src/steps/13-bindings/Stoat.css
apps/guide-stoat/src/steps/13-bindings/Stoat.tsx
apps/guide-stoat/src/steps/13-bindings/TreePanel.tsx
apps/guide-stoat/src/steps/13-bindings/bindings.ts
apps/guide-stoat/src/steps/13-bindings/commands.ts
apps/guide-stoat/src/steps/13-bindings/drawBox.ts
apps/guide-stoat/src/steps/13-bindings/edits.ts
apps/guide-stoat/src/steps/13-bindings/file.ts
apps/guide-stoat/src/steps/13-bindings/menus.ts
apps/guide-stoat/src/steps/13-bindings/paint.ts

<!-- done: 5 findings, files read: 16 -->
