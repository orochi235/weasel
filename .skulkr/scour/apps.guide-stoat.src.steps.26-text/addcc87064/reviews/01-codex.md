## Add box remains enabled when the lane is locked
- where: apps/guide-stoat/src/steps/26-text/edits.ts:32 (canAddBox)
- scenario: Lock the opening Lane in Paint order while it has free slots, then click Add box or press B. The action passes its enabled check and calls scene.add under a locked parent, which throws. The command should refuse before making the edit.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: missing lane lock check
- confidence: sure

## Start's color slider throws when Start is locked
- where: apps/guide-stoat/src/steps/26-text/edits.ts:79 (setBoxColor)
- scenario: Lock Start in Paint order and move the toolbar color slider. Its callback calls scene.update on the locked box and throws. The slider should be disabled or the edit should be refused without throwing.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/Stoat.tsx
- size: function
- cause: missing target lock check
- confidence: sure

## Start's color slider announces blue for fills outside its palette
- where: apps/guide-stoat/src/steps/26-text/Stoat.tsx:213 (StoatEditor)
- scenario: Set Start's fill to a gradient in Style. colorIndexOf returns -1, but the slider displays its first position and announces the exact blue hex value. The control should indicate that no palette color matches the fill.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing color mapped to first swatch
- confidence: sure

## The 100% command jumps away from the current page
- where: apps/guide-stoat/src/steps/26-text/commands.ts:76 (commandsOf)
- scenario: Use Next page from the opening page, then choose View > 100%. The handler resets both translation coordinates to zero along with the scale, jumping back to the first page. A zoom command should keep the current subject in view, consistent with Zoom in and Zoom out.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zoom uses full home-view reset
- confidence: sure

## Connection handles claim modified clicks without handling them
- where: apps/guide-stoat/src/steps/26-text/connect.ts:116 (connectContribution)
- scenario: Shift-click a selected box's connection handle without dragging. The exclusive handle claims the pointer press. Its drag binding supports Shift, but its click binding matches only unmodified input, so the claimed click is dropped with the development warning the grab action is meant to prevent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: click and drag modifier coverage differ
- confidence: sure

## Add page can throw when the page run is locked
- where: apps/guide-stoat/src/steps/26-text/commands.ts:89 (commandsOf)
- scenario: Lock the page run in Paint order, then invoke Add page. The command is still available and addPage tries to add a node under the locked run, which the scene rejects with an exception. The command should report why the page cannot be added.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing page-run lock check
- confidence: sure

## Locking one box prevents Recolor from recoloring any box
- where: apps/guide-stoat/src/steps/26-text/edits.ts:61 (recolor)
- scenario: Lock Work and choose Edit > Recolor. The enabled command submits one batch that includes a data write to Work, which the scene rejects. The other boxes receive no recolor. The command should either rotate colors among editable boxes or report that the operation is unavailable.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/commands.ts
- size: function
- cause: recolor includes locked targets
- confidence: sure

## A connector arrow points backward when its boxes partly overlap
- where: apps/guide-stoat/src/steps/26-text/link.ts:30 (endsOf)
- scenario: Connect two 120-wide boxes, then move them onto the same horizontal line so their centers are 90 units apart. Both centers are outside the other box, so both edge intersections are returned, but the source's right edge is now to the right of the destination's left edge. The arrow reverses direction until the overlap grows enough to hide it. There is no exposed segment between those edges, so the connector should disappear through that overlap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unchecked ordering of edge intersections
- confidence: sure

## Drawn boxes affect the labels and colors assigned by Add box
- where: apps/guide-stoat/src/steps/26-text/edits.ts:43 (addBox)
- scenario: Draw a custom box with the Box tool before using Add box for the first time. The first box added to the lane is labeled Box 2 and starts with the second slot color, because addedBoxesOf counts the unrelated drawing. Add box should count the boxes it created, as the helper's contract says.
- evidence: read
- severity: low
- fix:
- size: design
- cause: creation origin inferred from non-seed ID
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
