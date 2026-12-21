## Adding a box after a deletion can overlap a surviving box
- where: apps/guide-stoat/src/steps/16-tools/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The surviving count is one, so the new Box 2 is placed directly over the surviving Box 2 instead of reusing the vacant first slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: total count used as the free slot index
- confidence: sure

## Boxes created by other tools exhaust the Add box row
- where: apps/guide-stoat/src/steps/16-tools/edits.ts:24 (addedBoxesOf)
- scenario: Draw four boxes on the upper part of the page with the Box tool. Add box reports “The row is full” even though none of the bottom-row slots was used.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.tsx
- size: function
- cause: all new box IDs treated as Add box row occupants
- confidence: sure

## Start's color slider announces blue when Start has a different fill
- where: apps/guide-stoat/src/steps/16-tools/Stoat.tsx:220 (StoatEditor)
- scenario: Recolor the initial document once, giving Start the Done box's gradient. The slider shows its first stop and announces that stop's blue hex value, while Start is orange. It should represent the current fill as outside the palette.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unmapped fill index clamped to a valid swatch
- confidence: sure

## The custom move sends a rotated group's child away from the pointer
- where: apps/guide-stoat/src/steps/16-tools/move.ts:26 (moveBoxesAction)
- scenario: Turn the opening group using Arrange, choose Boxes' own move, select Work through the Boxes list, then drag its body horizontally. The action adds world travel directly to Work's parent-relative pose, so both the preview and committed box travel at the group's angle. The box should follow horizontal pointer travel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: world-space motion applied in parent coordinates
- confidence: sure

## Moving the panel resize handle leaves the seam stationary
- where: apps/guide-stoat/src/steps/16-tools/Stoat.tsx:289 (StoatEditor)
- scenario: Drag the seam left 40 CSS pixels to widen Panels. The inverted handle adds 40 to the sidebar width, but the canvas column to its left is content-sized, so the seam stays put and only the far edge moves right. The visible resize handle should track the boundary being dragged.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.css
- size: design
- cause: trailing-edge growth combined with a leading-edge handle
- confidence: sure

## Deep nesting resets the Boxes list indentation
- where: apps/guide-stoat/src/steps/16-tools/Stoat.css:85 (Boxes list depth rules)
- scenario: Make five boxes with the Box tool, group a pair, then repeatedly group the resulting group with one more box. The innermost boxes reach depth four, which has no matching rule, so they appear at root indentation while their parent is indented.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/16-tools/SelectionList.tsx
- size: function
- cause: indentation defined only for the first three depths
- confidence: sure

## Open can replace the document and then report that it failed
- where: apps/guide-stoat/src/steps/16-tools/file.ts:24 (openFromFile)
- scenario: Open a valid scene document whose paired history names an operation unavailable in this editor. The scene is loaded before strict history restoration throws, so the error status says “Could not open” while the new content has already replaced the current document. The status should identify a successful content load with a history failure, or the failed open should preserve the current document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snapshot replacement precedes fallible history restoration
- confidence: sure

## Resizing a box leaves its label centered in the old bounds
- where: apps/guide-stoat/src/steps/16-tools/BoxInsert.tsx:20 (BoxInsert)
- scenario: Draw a wide box, switch to Select, and drag its right resize handle outward. The label is a child with its own fixed width and height, and its painter centers in that original pose. The label stays near the old center while the box grows.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/16-tools/Stoat.tsx, apps/guide-stoat/src/steps/16-tools/edits.ts, apps/guide-stoat/src/steps/16-tools/drawBox.ts
- size: design
- cause: label alignment uses an independent rectangle initialized at creation
- confidence: likely

## Files read

apps/guide-stoat/src/steps/16-tools/ActionButton.tsx
apps/guide-stoat/src/steps/16-tools/BoxInsert.tsx
apps/guide-stoat/src/steps/16-tools/DispatchLog.tsx
apps/guide-stoat/src/steps/16-tools/HistoryPanel.tsx
apps/guide-stoat/src/steps/16-tools/PageCaption.tsx
apps/guide-stoat/src/steps/16-tools/SelectionList.tsx
apps/guide-stoat/src/steps/16-tools/Stoat.css
apps/guide-stoat/src/steps/16-tools/Stoat.tsx
apps/guide-stoat/src/steps/16-tools/TreePanel.tsx
apps/guide-stoat/src/steps/16-tools/arrange.ts
apps/guide-stoat/src/steps/16-tools/bindings.ts
apps/guide-stoat/src/steps/16-tools/commands.ts
apps/guide-stoat/src/steps/16-tools/drawBox.ts
apps/guide-stoat/src/steps/16-tools/edits.ts
apps/guide-stoat/src/steps/16-tools/file.ts
apps/guide-stoat/src/steps/16-tools/menus.ts
apps/guide-stoat/src/steps/16-tools/move.ts
apps/guide-stoat/src/steps/16-tools/paint.ts
apps/guide-stoat/src/steps/16-tools/tools.ts

<!-- done: 8 findings, files read: 19 -->
