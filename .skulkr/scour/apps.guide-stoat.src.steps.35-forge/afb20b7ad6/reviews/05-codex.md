## Add box remains enabled when its lane is locked
- where: apps/guide-stoat/src/steps/35-forge/edits.ts:32 (canAddBox)
- scenario: Lock Lane in Paint order while it has a free slot, then press B. The availability check passes and addBox attempts to insert into a locked parent. The action should refuse before attempting the edit.
- evidence: read
- severity: medium
- size: function
- cause: capacity check omits the lane's effective lock
- confidence: sure

## Recolor tries to write locked boxes
- where: apps/guide-stoat/src/steps/35-forge/edits.ts:59 (recolor)
- scenario: Lock Start and invoke Recolor. The command still submits a data update for Start to the commit adapter, whose scene update refuses locked nodes. The command should handle the locked target before constructing the rotation.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/commands.ts
- size: function
- cause: recolor builds edits for every box without checking locks
- confidence: sure

## The Start color slider stays interactive after Start is deleted
- where: apps/guide-stoat/src/steps/35-forge/toolbars.tsx:90 (HistoryBar)
- scenario: Delete Start. The slider claims Start is blue and accepts input, but setBoxColor has no node to edit. Undo brings Start back, at which point the control can work again.
- evidence: read
- severity: low
- size: function
- cause: missing target is converted to palette index zero
- confidence: sure

## The Start color slider misreports paints outside its palette
- where: apps/guide-stoat/src/steps/35-forge/toolbars.tsx:90 (HistoryBar)
- scenario: Give Start a gradient or choose an off-palette color in the inspector. The slider reports the first blue swatch as its current value even though Start has a different paint.
- evidence: read
- severity: low
- size: function
- cause: unrepresentable paint is converted to palette index zero
- confidence: sure

## The Start color slider tries to edit a locked box
- where: apps/guide-stoat/src/steps/35-forge/toolbars.tsx:103 (HistoryBar)
- scenario: Lock Start or its page in Paint order and move the Start color slider. It calls setBoxColor, which attempts a scene update that refuses locked nodes. The control should be unavailable while Start cannot be edited.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/edits.ts
- size: function
- cause: slider and mutator omit effective lock checks
- confidence: sure

## The 100% command jumps away from the page being viewed
- where: apps/guide-stoat/src/steps/35-forge/commands.ts:56 (useCommands)
- scenario: Go to page 2 and invoke 100%. Assigning HOME_VIEW resets the camera to the world origin, so the user ends up looking at page 1 instead of changing the zoom on page 2.
- evidence: read
- severity: medium
- size: line
- cause: resetting translation together with scale
- confidence: sure

## File Open accepts another application's scene as a Stoat document
- where: apps/guide-stoat/src/steps/35-forge/file.ts:35 (openFromFile)
- scenario: Choose an engine scene document whose box-tagged data lacks Stoat's fill or stroke records. The generic decoder verifies the envelope and scene shape, then the type assertion accepts the data as StoatData. Stoat reports success and the inspector dereferences missing records when the user selects the box. Open should reject incompatible scene data before replacing the current document.
- evidence: read
- severity: medium
- size: design
- cause: generic persistence decoding does not validate application data
- confidence: likely

## New leaves the previous document's last history step on screen
- where: apps/guide-stoat/src/steps/35-forge/HistoryPanel.tsx:15 (HistoryPanel)
- scenario: Undo a recolor and choose New. New replaces the scene state in place and clears its history, while the mounted panel retains its last observed step from the old document. The new document should start with no last step.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/35-forge/Stoat.tsx
- size: line
- cause: step state is scoped to the scene object rather than the loaded document
- confidence: likely

## Drawing inside an entered group previews in the group but inserts on the page
- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter the opening group and draw a box inside it. The kit's insert session computes its preview parent using insertInto, but the box commit supplies only the press point to insertSite. The resulting box is a sibling of the group and stays behind when the group moves.
- evidence: read
- severity: medium
- size: function
- cause: box commit omits the active container used to resolve the preview
- confidence: sure

## Connection drops can pick a non-box in place of a visible box
- where: apps/guide-stoat/src/steps/35-forge/connect.ts:62 (boxAt)
- scenario: Partially overlap a target box with a pasted picture, leaving part of the box visible but covering its center. Drag a connection over the exposed part near the center. The center snap moves the endpoint onto the picture, the picker returns the picture, and release makes no link despite snapping to the box.
- evidence: read
- severity: medium
- size: function
- cause: snap targets boxes while the drop pick considers all content except links and the source
- confidence: likely

## Two stencil carries overwrite and clear one another's ghost
- where: apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx:87 (press)
- scenario: On a touchscreen, drag a stencil with each of two fingers. Both pointer sessions share one ghost slot. Movement changes which stencil the ghost represents and lifting either finger clears the ghost even while the other drag continues.
- evidence: read
- severity: low
- size: function
- cause: multiple live carries share an unowned ghost state
- confidence: sure

## Add box counts drawn boxes and stencils as lane additions
- where: apps/guide-stoat/src/steps/35-forge/edits.ts:22 (addedBoxesOf)
- scenario: Draw a box on page 2 and then press Add box for the first time. The lane opens with Box 2 in the second palette color because the unrelated drawing was counted as a previous Add box operation.
- evidence: read
- severity: low
- size: design
- cause: all non-opening boxes are treated as lane additions
- confidence: sure

## The standalone inspector story exposes paint controls with no actions to run
- where: apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx:43 (InspectorStory)
- scenario: Open the OneBox story and choose a new fill using the Style panel. The story passes feature metadata for property rendering, but does not mount the canvas that registers setFill and setStroke. The Style field looks editable while its action hook has nothing to invoke.
- evidence: read
- severity: low
- size: function
- cause: feature metadata supplies schemas without registering the corresponding actions
- confidence: sure

## Deleting a lane box can make the next addition reuse a surviving label
- where: apps/guide-stoat/src/steps/35-forge/edits.ts:43 (addBox)
- scenario: Add three boxes to the lane, then delete Box 2 and add another. Two non-opening boxes remain, so the new label is Box 3 even though Box 3 is still in the lane. A new addition should get a distinct generated label.
- evidence: read
- severity: low
- size: function
- cause: live box count is used as an identifier sequence
- confidence: sure

## The connection preview can end on a box while the saved link disappears
- where: apps/guide-stoat/src/steps/35-forge/connect.ts:88 (connectAction)
- scenario: Move two boxes so they overlap enough that the target's center lies inside the source. Snap a drag from the source handle to the target center. The picker excludes the source and commits the link, but linkPath returns null because the target center is inside the source. The invisible link still adds a Connect undo entry.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/35-forge/link.ts
- size: function
- cause: commit accepts endpoints that the path derivation cannot connect
- confidence: sure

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

<!-- done: 15 findings, files read: 46 -->
