## Start’s color slider reports blue when Start has a gradient
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:234 (StoatEditor)
- scenario: Run Edit → Recolor on the opening scene. Done’s gradient moves to Start, but the slider shows and announces the first blue swatch as Start’s current color. It should represent the fill as outside its palette.
- evidence: read
- severity: low
- size: function
- cause: out-of-palette sentinel coerced to first swatch
- confidence: sure

## Start’s color slider stays interactive after Start is deleted
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:231 (StoatEditor)
- scenario: Delete Start and drag the Start’s color slider. The control still offers colors, but setBoxColor returns without making an edit. The control should be unavailable while its target is absent.
- evidence: read
- severity: low
- size: line
- cause: slider availability ignores target existence
- confidence: sure

## Open accepts other applications’ scene documents as Stoat documents
- where: apps/guide-stoat/src/steps/21-surfaces/file.ts:30 (openFromFile)
- scenario: Choose a core scene document with a boxes-layer mark whose data is null. The generic decoder validates the scene envelope but does not validate Stoat data. Open loads the scene in place, and SelectionList reads n.data.role during rendering and throws. Open should reject incompatible data before replacing the current document.
- evidence: read
- severity: medium
- size: function
- cause: generic decoding trusted as application schema validation
- confidence: likely

## The sidebar can shrink below the width of its overview
- where: apps/guide-stoat/src/steps/21-surfaces/prefs.ts:9 (SIDE)
- scenario: Set Panels Width to 200 or take the resize handle to its minimum. The sidebar is 200 CSS pixels wide and contains a fixed 240-pixel overview, so part of the overview is outside the visible sidebar width. The minimum should accommodate the overview and its panel chrome.
- evidence: read
- severity: medium
- size: function
- cause: minimum width ignores fixed overview and panel chrome
- confidence: sure

## The box tool inserts at the root when drawing inside an entered group
- where: apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx:34 (BoxInsert)
- scenario: Enter the opening group and draw with the box tool. The kit’s insert session resolves the entered group as the destination, but the custom commit inserts a root on boxes. The new box should be a member of the entered group with its pose expressed in that group’s frame.
- evidence: read
- severity: medium
- size: function
- cause: custom insert discards resolved insertion site
- confidence: sure

## A resized box’s label keeps the center of its old rectangle
- where: apps/guide-stoat/src/steps/21-surfaces/drawBox.ts:75 (LABEL_PAINTER)
- scenario: Resize Start wider using its right edge. Start’s pose grows, while the child label keeps its original 120-unit width. The painter centers the text in that fixed child pose, so the label no longer sits in the box center.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx, apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx, apps/guide-stoat/src/steps/21-surfaces/edits.ts
- size: design
- cause: label pose captures box dimensions only at creation
- confidence: sure

## Canceling a color drag can replace Start’s gradient with solid blue
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:235 (StoatEditor)
- scenario: Recolor the opening scene so Start has the gradient, move its color thumb, then press Escape. The slider rolls back by sending its initial numeric value to onInput. That writes palette index 0, so cancel leaves a solid blue fill instead of restoring the gradient.
- evidence: read
- severity: medium
- size: function
- cause: rollback saves a slider position instead of the original fill
- confidence: sure

## The workspace and panels overflow the app on narrower frames
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.css:51 (.stoat-body)
- scenario: Open the app in a 768-pixel-wide frame with the default panel width of 260. The 560-pixel canvas and nonshrinking sidebar already total 820 pixels before the seam and padding, so the panels extend beyond the frame. The workspace and panels should remain usable within the frame.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx
- size: design
- cause: fixed side-by-side layout has no narrow-frame behavior
- confidence: sure

## A modified click on the connection handle has no matching handler
- where: apps/guide-stoat/src/steps/21-surfaces/connect.ts:107 (connectContribution)
- scenario: Hold Shift before pressing the exclusive connection handle, then release before crossing the drag threshold. The drag binding permits Shift, but the click binding matches only an unmodified press, so the claimed click falls through to the dispatcher’s unhandled-claim warning. The handle’s click sink should cover modifiers accepted at press.
- evidence: read
- severity: low
- size: line
- cause: click sink omits modifier matching
- confidence: sure

## Files read

apps/guide-stoat/src/steps/21-surfaces/ActionButton.tsx
apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx
apps/guide-stoat/src/steps/21-surfaces/DispatchLog.tsx
apps/guide-stoat/src/steps/21-surfaces/GridField.tsx
apps/guide-stoat/src/steps/21-surfaces/HistoryPanel.tsx
apps/guide-stoat/src/steps/21-surfaces/PageCaption.tsx
apps/guide-stoat/src/steps/21-surfaces/Preferences.tsx
apps/guide-stoat/src/steps/21-surfaces/SelectionList.tsx
apps/guide-stoat/src/steps/21-surfaces/Stoat.css
apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx
apps/guide-stoat/src/steps/21-surfaces/TreePanel.tsx
apps/guide-stoat/src/steps/21-surfaces/arrange.ts
apps/guide-stoat/src/steps/21-surfaces/centers.ts
apps/guide-stoat/src/steps/21-surfaces/commands.ts
apps/guide-stoat/src/steps/21-surfaces/connect.ts
apps/guide-stoat/src/steps/21-surfaces/drawBox.ts
apps/guide-stoat/src/steps/21-surfaces/edits.ts
apps/guide-stoat/src/steps/21-surfaces/file.ts
apps/guide-stoat/src/steps/21-surfaces/handle.ts
apps/guide-stoat/src/steps/21-surfaces/menus.ts
apps/guide-stoat/src/steps/21-surfaces/paint.ts
apps/guide-stoat/src/steps/21-surfaces/prefs.ts
apps/guide-stoat/src/steps/21-surfaces/preset.ts
apps/guide-stoat/src/steps/21-surfaces/properties.ts
apps/guide-stoat/src/steps/21-surfaces/rulers.ts
apps/guide-stoat/src/steps/21-surfaces/tools.ts

<!-- done: 9 findings, files read: 26 -->
