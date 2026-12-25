## The Start color slider reports blue for fills outside its palette
- where: apps/guide-stoat/src/steps/26-text/Stoat.tsx:213 (StoatEditor)
- scenario: Paint Start with a custom color, or remove its fill in Style. The slider reports the first palette color, blue, even though Start has a different fill. Deleting Start also leaves the same slider enabled, with changes producing no edit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing and unmatched fills both display as palette index zero
- confidence: sure

## Opening a document accepts incompatible Stoat node data
- where: apps/guide-stoat/src/steps/26-text/file.ts:29 (openFromFile)
- scenario: Open a valid scene document from a typed scene whose data includes a boxes-layer mark with role 'box' and no fill or stroke. The generic decoder validates the scene envelope and structure, then Stoat installs the data and treats the mark as one of its boxes. Selecting it in Boxes makes Style read the missing fill's paint and throw. Open should reject incompatible content before replacing the current scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generic snapshot decoding does not validate Stoat's data schema
- confidence: sure

## A slower earlier Open can overwrite a later Open
- where: apps/guide-stoat/src/steps/26-text/file.ts:28 (openFromFile)
- scenario: Choose a large saved document and then open a small document while the first file's text is still being read. The storage picker's guard is released on file selection. If the small read finishes first, the first request can still replace its scene and history and overwrite the status after it completes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/commands.ts
- size: function
- cause: independent asynchronous opens commit in completion order
- confidence: sure

## Add box attempts to insert into a locked lane
- where: apps/guide-stoat/src/steps/26-text/edits.ts:32 (canAddBox)
- scenario: Lock the empty lane in Paint order and press B. The availability check still returns true, then scene.add refuses to add under the locked parent and throws. The action should report that the lane is locked.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capacity check omits effective parent lock
- confidence: sure

## The Start color slider tries to write a locked box
- where: apps/guide-stoat/src/steps/26-text/edits.ts:82 (setBoxColor)
- scenario: Lock Start in Paint order and drag the Start color slider. The slider remains interactive and its input calls scene.update on a locked node, which the scene rejects. It should refuse the edit before calling the mutator.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/Stoat.tsx
- size: function
- cause: slider and mutation omit effective lock check
- confidence: sure

## Recolor includes locked boxes in its write batch
- where: apps/guide-stoat/src/steps/26-text/edits.ts:60 (recolor)
- scenario: Lock Work in Paint order, then choose Edit → Recolor. The batch includes a setData for Work and the scene rejects that mutation, so the available command cannot carry out its rotation. The command should either rotate editable boxes or explicitly refuse the rotation when any participant is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/commands.ts
- size: function
- cause: participants are gathered by role alone
- confidence: sure

## Connection drags can snap to a hidden box
- where: apps/guide-stoat/src/steps/26-text/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work in Paint order, select Start, and drag its connection handle near Work's old center. The structural render order still contains Work and drawnBox measures its pose without a visibility check, so its invisible center can win snapping even though the drop picker cannot land on Work.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: snap targets ignore effective visibility
- confidence: sure

## A narrow editor pushes the sidebar and its resize handle beyond the viewport
- where: apps/guide-stoat/src/steps/26-text/Stoat.css:49 (.stoat-body)
- scenario: Open the guide in a 600 CSS pixel wide window. The stage still contains a 560 pixel wide canvas and the nonshrinking sidebar starts at 260 pixels, before adding padding and the resize handle. The editor has no wrapping or contained horizontal overflow for these columns, so reaching the panels requires leaving the editor's visible area.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/26-text/Stoat.tsx
- size: design
- cause: fixed canvas and sidebar widths in a single unwrapped row
- confidence: sure

## A modifier click on an exclusive connection handle has no matching click binding
- where: apps/guide-stoat/src/steps/26-text/connect.ts:116 (connectContribution)
- scenario: Hold Shift or Ctrl over a selected box's connection handle and press and release without dragging. The exclusive handle claims the press, but the grab action only matches an unmodified click, so the claimed click is dropped with the development warning the grab action was meant to prevent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: click binding omits modifiers accepted by the drag binding
- confidence: sure

## Files read

apps/guide-stoat/src/steps/26-text/ActionButton.tsx
apps/guide-stoat/src/steps/26-text/BoxInsert.tsx
apps/guide-stoat/src/steps/26-text/DispatchLog.tsx
apps/guide-stoat/src/steps/26-text/GridField.tsx
apps/guide-stoat/src/steps/26-text/HistoryPanel.tsx
apps/guide-stoat/src/steps/26-text/PageCaption.tsx
apps/guide-stoat/src/steps/26-text/Preferences.tsx
apps/guide-stoat/src/steps/26-text/SelectionList.tsx
apps/guide-stoat/src/steps/26-text/Stoat.css
apps/guide-stoat/src/steps/26-text/Stoat.tsx
apps/guide-stoat/src/steps/26-text/StylePanel.tsx
apps/guide-stoat/src/steps/26-text/TreePanel.tsx
apps/guide-stoat/src/steps/26-text/arrange.ts
apps/guide-stoat/src/steps/26-text/centers.ts
apps/guide-stoat/src/steps/26-text/commands.ts
apps/guide-stoat/src/steps/26-text/connect.ts
apps/guide-stoat/src/steps/26-text/document.ts
apps/guide-stoat/src/steps/26-text/drawBox.ts
apps/guide-stoat/src/steps/26-text/edits.ts
apps/guide-stoat/src/steps/26-text/file.ts
apps/guide-stoat/src/steps/26-text/fonts.ts
apps/guide-stoat/src/steps/26-text/handle.ts
apps/guide-stoat/src/steps/26-text/label.ts
apps/guide-stoat/src/steps/26-text/lane.ts
apps/guide-stoat/src/steps/26-text/link.ts
apps/guide-stoat/src/steps/26-text/menus.ts
apps/guide-stoat/src/steps/26-text/pages.ts
apps/guide-stoat/src/steps/26-text/paint.ts
apps/guide-stoat/src/steps/26-text/prefs.ts
apps/guide-stoat/src/steps/26-text/preset.ts
apps/guide-stoat/src/steps/26-text/properties.ts
apps/guide-stoat/src/steps/26-text/rulers.ts
apps/guide-stoat/src/steps/26-text/tools.ts

<!-- done: 9 findings, files read: 33 -->
