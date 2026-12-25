## A locked Start box still accepts edits from its color slider
- where: apps/guide-stoat/src/steps/19-snapping/edits.ts:68 (setBoxColor)
- scenario: Lock Start or the boxes layer in Paint order, then drag Start's color slider → the slider calls scene.update on the locked node and the scene rejects the write with a lock error. The control should be disabled and the handler should refuse the edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
- size: function
- cause: missing lock check
- confidence: sure

## Starting a box drag on Overview drops the main canvas's minimum resize size
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:286 (StoatEditor)
- scenario: Select Start and drag its bottom-right resize handle inward on Overview → that canvas lacks the 60-by-40 clamp passed to the main canvas, so the same shared box can be resized below the limit that applies when dragged on the main canvas.
- evidence: read
- severity: medium
- size: line
- cause: resize options passed to only one canvas
- confidence: sure

## The Start color slider announces blue for fills it cannot represent
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:223 (StoatEditor)
- scenario: Invoke Recolor once on the initial scene → Start receives Done's gradient, colorIndexOf returns -1, and the slider displays and announces the first blue swatch as its value. The control should indicate that the active fill is outside its palette.
- evidence: read
- severity: low
- size: function
- cause: unknown fill coerced to first swatch
- confidence: sure

## Open accepts other Weasel documents as Stoat documents
- where: apps/guide-stoat/src/steps/19-snapping/file.ts:29 (openFromFile)
- scenario: Pick a valid scene document from another Weasel app whose marks carry no data → the generic decoder checks the scene envelope and node structure, then Stoat loads it and its painters dereference node.data.role. Open should reject incompatible documents before replacing the current scene.
- evidence: read
- severity: medium
- size: design
- cause: application schema assumed from a generic type argument
- confidence: sure

## Add box stays enabled when its destination layer is locked
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:166 (StoatEditor)
- scenario: Lock the boxes layer with a free row slot and press B or click Add box → the action passes its capacity check and scene.add throws on the locked layer. The command should report that the layer is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/edits.ts
- size: function
- cause: action eligibility checks capacity alone
- confidence: sure

## Recolor tries to write locked boxes
- where: apps/guide-stoat/src/steps/19-snapping/edits.ts:49 (recolor)
- scenario: Lock Start and choose Edit → Recolor → the first setData op reaches scene.update for Start and throws. Recolor should either refuse with a reason or rotate the fills of editable boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/commands.ts
- size: function
- cause: recolor operands ignore locks
- confidence: sure

## Connect snaps to hidden boxes
- where: apps/guide-stoat/src/steps/19-snapping/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide Work in Paint order, select Start and drag a connection near Work's former center → the center source still gets Work from renderOrderNodes and measures its pose, so it can snap and draw a mark in empty space. The release picker cannot hit Work there.
- evidence: read
- severity: medium
- size: line
- cause: snap candidates lack a visibility check
- confidence: sure

## A modified click on a connection handle falls through its claimed press
- where: apps/guide-stoat/src/steps/19-snapping/connect.ts:112 (connectContribution)
- scenario: Hold Ctrl or Shift before pressing the handle, then release without dragging → the exclusive pointer claim leaves the click to the handle, but the click binding only matches an unmodified click. The dispatcher drops the claimed click and warns in development instead of absorbing it as intended.
- evidence: read
- severity: low
- size: line
- cause: handle click binding omits accepted modifiers
- confidence: sure

## Files read
apps/guide-stoat/src/steps/19-snapping/ActionButton.tsx
apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx
apps/guide-stoat/src/steps/19-snapping/DispatchLog.tsx
apps/guide-stoat/src/steps/19-snapping/HistoryPanel.tsx
apps/guide-stoat/src/steps/19-snapping/PageCaption.tsx
apps/guide-stoat/src/steps/19-snapping/SelectionList.tsx
apps/guide-stoat/src/steps/19-snapping/Stoat.css
apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
apps/guide-stoat/src/steps/19-snapping/TreePanel.tsx
apps/guide-stoat/src/steps/19-snapping/arrange.ts
apps/guide-stoat/src/steps/19-snapping/centers.ts
apps/guide-stoat/src/steps/19-snapping/commands.ts
apps/guide-stoat/src/steps/19-snapping/connect.ts
apps/guide-stoat/src/steps/19-snapping/drawBox.ts
apps/guide-stoat/src/steps/19-snapping/edits.ts
apps/guide-stoat/src/steps/19-snapping/file.ts
apps/guide-stoat/src/steps/19-snapping/handle.ts
apps/guide-stoat/src/steps/19-snapping/menus.ts
apps/guide-stoat/src/steps/19-snapping/paint.ts
apps/guide-stoat/src/steps/19-snapping/preset.ts
apps/guide-stoat/src/steps/19-snapping/rulers.ts
apps/guide-stoat/src/steps/19-snapping/tools.ts

<!-- done: 8 findings, files read: 22 -->
