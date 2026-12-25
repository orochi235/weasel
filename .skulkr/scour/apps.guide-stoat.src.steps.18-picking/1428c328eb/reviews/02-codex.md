## The overview bypasses the editor's minimum box size
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:253 (StoatEditor)
- scenario: Select a box and drag its resize handle in the overview → the shared box can become smaller than 60 by 40 because only the main canvas receives DRAG_OPTIONS, so the same edit follows different size rules depending on the canvas.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/Stoat.tsx
- size: line
- cause: resize options only applied to the main canvas
- confidence: sure

## Resizing a box leaves its label centered in the old rectangle
- where: apps/guide-stoat/src/steps/18-picking/drawBox.ts:75 (LABEL_PAINTER.paint)
- scenario: Drag Start's right edge outward → the label still centers in the fixed 120-by-80 child pose set at creation, instead of following the center of the new box. Drawn and added boxes also keep their insertion-time label dimensions.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/Stoat.tsx, apps/guide-stoat/src/steps/18-picking/BoxInsert.tsx, apps/guide-stoat/src/steps/18-picking/edits.ts
- size: design
- cause: child dimensions captured at insertion
- confidence: sure

## Start's color slider remains editable after deleting Start
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:197 (StoatEditor)
- scenario: Select and delete Start, then move its color slider → the slider remains interactive and reports the first palette color while setBoxColor silently returns because there is no Start. The control should be unavailable until Start exists again.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/18-picking/Stoat.tsx
- size: line
- cause: missing target treated as the first palette value
- confidence: sure

## Start's color slider reports blue when Start has a gradient
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:197 (StoatEditor)
- scenario: Run Recolor on the initial scene → Start receives Done's gradient and colorIndexOf returns -1, but the slider exposes the first blue swatch as its current value. Paint can produce the same mismatch with any color outside the palette.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/18-picking/Stoat.tsx
- size: function
- cause: out-of-palette fill collapsed to index zero
- confidence: sure

## Add box stays available when the boxes layer is locked
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:140 (StoatEditor)
- scenario: Lock the boxes layer in Paint order while a row slot is free, then click Add box or press B → the action passes its capacity check and calls scene.add on the locked layer, which throws. The action should report the lock before dispatch.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/edits.ts
- size: function
- cause: action enablement checks capacity alone
- confidence: sure

## Locking Start leaves the color slider wired to a throwing scene edit
- where: apps/guide-stoat/src/steps/18-picking/edits.ts:71 (setBoxColor)
- scenario: Lock Start in Paint order, then move the Start color slider → scene.update throws on the locked node. The slider should refuse the edit while the node or its layer is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/Stoat.tsx
- size: function
- cause: color edit does not check the effective lock
- confidence: sure

## Recolor silently fails when any box is locked
- where: apps/guide-stoat/src/steps/18-picking/edits.ts:48 (recolor)
- scenario: Lock Work and choose Recolor → the menu still offers the command, but the fill rotation includes a write to Work and the scene refuses the batch. Recolor should report that the full rotation is unavailable.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/commands.ts
- size: function
- cause: action ignores locks and discards the commit result
- confidence: sure

## A structurally valid scene file can break Stoat after Open reports success
- where: apps/guide-stoat/src/steps/18-picking/file.ts:29 (openFromFile)
- scenario: Open a Stoat save whose Start node has a null data payload, for example after editing the JSON to clear that payload → the generic document decoder accepts it and loadState installs it. The next Boxes render dereferences data.role and throws. Open should reject incompatible payloads before replacing the current scene.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/file.ts
- size: function
- cause: generic scene validation does not validate Stoat data
- confidence: sure

## A slow earlier Open can overwrite a later Open
- where: apps/guide-stoat/src/steps/18-picking/file.ts:29 (openFromFile)
- scenario: Choose a large scene file and then open a smaller scene file while the first file's text is still being read → the second scene can load first, after which the older request replaces it and overwrites its status. The last Open should determine the loaded scene.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/18-picking/commands.ts
- size: function
- cause: no ordering guard after the asynchronous file read
- confidence: likely

## The sidebar can shrink below the width of its overview canvas
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:69 (SIDE)
- scenario: Use the resize handle to set the sidebar to its 200-pixel minimum → the Overview still renders a 240-pixel canvas inside the constrained panel, so the full view cannot fit at once. The allowed sidebar width should accommodate the overview or the canvas should size to the panel.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/18-picking/Stoat.tsx, apps/guide-stoat/src/steps/18-picking/Stoat.css
- size: line
- cause: sidebar minimum smaller than the fixed canvas
- confidence: sure

## Drawing a box while editing inside a group inserts it at the root
- where: apps/guide-stoat/src/steps/18-picking/BoxInsert.tsx:22 (BoxInsert)
- scenario: Enter the Work/Done group and draw a box → the insert action resolves the entered group as the destination, but the custom box commit forces parent to null. The new box appears outside the group in Paint order and does not move when the group moves.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/BoxInsert.tsx
- size: function
- cause: custom commit ignores the resolved insertion site
- confidence: sure

## Files read

apps/guide-stoat/src/steps/18-picking/ActionButton.tsx
apps/guide-stoat/src/steps/18-picking/BoxInsert.tsx
apps/guide-stoat/src/steps/18-picking/DispatchLog.tsx
apps/guide-stoat/src/steps/18-picking/HistoryPanel.tsx
apps/guide-stoat/src/steps/18-picking/PageCaption.tsx
apps/guide-stoat/src/steps/18-picking/SelectionList.tsx
apps/guide-stoat/src/steps/18-picking/Stoat.css
apps/guide-stoat/src/steps/18-picking/Stoat.tsx
apps/guide-stoat/src/steps/18-picking/TreePanel.tsx
apps/guide-stoat/src/steps/18-picking/arrange.ts
apps/guide-stoat/src/steps/18-picking/commands.ts
apps/guide-stoat/src/steps/18-picking/connect.ts
apps/guide-stoat/src/steps/18-picking/drawBox.ts
apps/guide-stoat/src/steps/18-picking/edits.ts
apps/guide-stoat/src/steps/18-picking/file.ts
apps/guide-stoat/src/steps/18-picking/handle.ts
apps/guide-stoat/src/steps/18-picking/menus.ts
apps/guide-stoat/src/steps/18-picking/paint.ts
apps/guide-stoat/src/steps/18-picking/preset.ts
apps/guide-stoat/src/steps/18-picking/tools.ts

<!-- done: 11 findings, files read: 20 -->
