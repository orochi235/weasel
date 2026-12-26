## Drawing a box with a straight drag inserts a zero-area box
- where: apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx:34 (BoxInsert)
- scenario: With the Box tool, drag horizontally along a grid line past the drag threshold and release. The insert action passes bounds with zero height to the custom dep. It creates a box and label with zero height and records the draw in history. It should reject the empty rectangle or give it a usable height.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the custom commit accepts degenerate bounds
- confidence: sure

## Box draws escape the entered group
- where: apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx:37 (BoxInsert)
- scenario: Enter the existing group with the Select tool, switch to Box, and draw inside the group. The canvas's insert session resolves the entered group through `insertInto`, but the custom commit asks only for the page at the drag site. The box lands as a sibling of the group, so moving the group does not move the new box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom insert ignores the canvas's insert container
- confidence: sure

## Narrow guide frames force the canvas and sidebar into a horizontal scroller
- where: apps/guide-stoat/src/steps/25-followers/Stoat.css:91 (.stoat-main)
- scenario: Open the Followers step in a 420px frame. The main canvas is 560px wide and the sidebar starts at 260px with shrinking disabled. The panels sit beyond the visible frame and require horizontal scrolling. The preceding Containers step adapts to the frame and stacks the panels below the canvas at this width.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/Stoat.tsx, apps/guide-stoat/src/steps/25-followers/commands.ts
- size: design
- cause: fixed canvas sizing and removal of the stacked layout
- confidence: sure

## The overview overflows when the sidebar reaches its supported minimum width
- where: apps/guide-stoat/src/steps/25-followers/Stoat.tsx:262 (StoatEditor)
- scenario: Focus Resize panels and press Home, or set the Panels width preference to 200px. The 240px overview canvas remains at full width inside the 200px sidebar, before panel padding, so its right edge requires horizontal scrolling. The overview should fit at every supported sidebar width.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/25-followers/Stoat.css
- size: function
- cause: fixed overview width and an unconstrained sidebar minimum
- confidence: sure

## Long box names hide the page in the Boxes list
- where: apps/guide-stoat/src/steps/25-followers/Stoat.css:164 (.stoat-list-row)
- scenario: Set the Box tool's Label to a long name, draw a box, and look at its row in the default-width sidebar. ItemList sets nowrap, and the name flex item keeps its intrinsic minimum width. The label wrapper clips the page off the end of the row. The long name should truncate while leaving the page visible.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the name flex item cannot shrink
- confidence: sure

## Start's color slider exposes the starting swatch during a drag
- where: apps/guide-stoat/src/steps/25-followers/StartColor.tsx:22 (StartColor)
- scenario: Drag Start's color from the initial blue to yellow and hold before releasing. The slider's edit replaces the thumb's numeric value, but preserves the supplied `valueText`, and the document still contains blue during preview. The thumb exposes blue as its accessible value text while showing yellow. Its value text should follow the previewed stop.
- evidence: read
- severity: low
- fix:
- size: function
- cause: accessible value text derives from committed data
- confidence: sure

## Editing the last box's label can also recolor the box
- where: apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx:41 (BoxInsert)
- scenario: Draw a box, open Preferences, change New boxes → Fill, and close Preferences. Edit only Label in the last-operation panel. The replay calls the insert dep again, which now reads the new fill preference and recolors the existing box. Only the label should change, and the new fill preference should affect future boxes.
- evidence: read
- severity: low
- fix:
- size: design
- cause: replay reads live preferences instead of the original insert colors
- confidence: sure

## Files read

apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx
apps/guide-stoat/src/steps/25-followers/SelectionList.tsx
apps/guide-stoat/src/steps/25-followers/StartColor.tsx
apps/guide-stoat/src/steps/25-followers/Stoat.css
apps/guide-stoat/src/steps/25-followers/Stoat.tsx
apps/guide-stoat/src/steps/25-followers/StylePanel.tsx

<!-- done: 7 findings, files read: 6 -->
