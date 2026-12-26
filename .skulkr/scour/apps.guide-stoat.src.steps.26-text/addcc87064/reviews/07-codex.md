## Resizing a box leaves its label centered in the original rectangle
- where: apps/guide-stoat/src/steps/26-text/Stoat.tsx:75 (DRAG_OPTIONS)
- scenario: Resize Start from 120 × 80 to 240 × 80 by dragging its right edge. Its label still wraps at the old width and centers 60 units from the left edge, where it should center 120 units from that edge and wrap to the new width. Drawn and added boxes also give their labels an independent initial pose.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/document.ts, apps/guide-stoat/src/steps/26-text/BoxInsert.tsx, apps/guide-stoat/src/steps/26-text/edits.ts, apps/guide-stoat/src/steps/26-text/label.ts
- size: design
- cause: label layout size is stored independently of the box
- confidence: sure

## Drawing a box while inside a group inserts it outside that group
- where: apps/guide-stoat/src/steps/26-text/BoxInsert.tsx:38 (BoxInsert)
- scenario: Double-click the opening group to enter it, switch to the Box tool, and draw on Page 1 beside a group member. The kit computes the insert's snap scope using the entered group, but BoxInsert only gives insertSite the press point. The committed box and label go under Page 1, outside the entered group. They should land in the same admitted container the gesture used.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom insert dep drops the entered container
- confidence: sure

## Open can restore pre-text labels through Undo without upgrading them
- where: apps/guide-stoat/src/steps/26-text/file.ts:45 (openFromFile)
- scenario: In Chapter 25, delete every labeled box and save while those deletions are still undoable. Chapter 26 finds no labels in the current snapshot, so it leaves the fingerprint intact and restores the paired history. Undo then inserts a label carrying only the old role and text, bypassing the Chapter 26 typography, padding, and vertical alignment applied when the same box survives in the snapshot.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/26-text/label.ts
- size: design
- cause: legacy data check covers snapshot nodes only
- confidence: sure

## Add box puts new boxes in a hidden lane
- where: apps/guide-stoat/src/steps/26-text/edits.ts:39 (canAddBox)
- scenario: Hide Lane in Paint order, then press Add box or B. The command remains enabled and fills an invisible slot, with no new box on either canvas. It should refuse the hidden lane, including when the page that contains it is hidden.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lane availability omits effective visibility
- confidence: sure

## Long labels paint beyond the edges of their boxes
- where: apps/guide-stoat/src/steps/26-text/label.ts:21 (labelData)
- scenario: Edit Start and enter eight short lines using Shift+Enter. At 16 world units per font em, the block is taller than the 80-unit box. The text painter defaults to visible overflow, so the centered label spills into the surrounding diagram. The label should stay inside the box used for its layout.
- evidence: read
- severity: low
- fix:
- size: line
- cause: label opts into wrapping without bounding overflow
- confidence: sure

## The palette slider reports a translucent fill as its opaque swatch
- where: apps/guide-stoat/src/steps/26-text/edits.ts:94 (colorIndexOf)
- scenario: Select Start and use the Style panel's Fill color editor to reduce the opacity of its opening blue. The slider still announces the blue palette swatch when the paint carries the same RGB and separate opacity, though no palette step produces that translucent fill. The slider should show its outside-the-palette position. The color-only equality in boxWithColor likewise treats the translucent fill as already equal to the opaque blue.
- evidence: read
- severity: low
- fix:
- size: function
- cause: palette equality compares the color string alone
- confidence: sure

## Files read

apps/guide-stoat/src/steps/26-text/BoxColorSlider.tsx
apps/guide-stoat/src/steps/26-text/BoxInsert.tsx
apps/guide-stoat/src/steps/26-text/SelectionList.tsx
apps/guide-stoat/src/steps/26-text/Stoat.css
apps/guide-stoat/src/steps/26-text/Stoat.tsx
apps/guide-stoat/src/steps/26-text/StylePanel.tsx
apps/guide-stoat/src/steps/26-text/commands.ts
apps/guide-stoat/src/steps/26-text/connect.ts
apps/guide-stoat/src/steps/26-text/document.ts
apps/guide-stoat/src/steps/26-text/drawBox.ts
apps/guide-stoat/src/steps/26-text/edits.ts
apps/guide-stoat/src/steps/26-text/file.ts
apps/guide-stoat/src/steps/26-text/fonts.ts
apps/guide-stoat/src/steps/26-text/label.ts
apps/guide-stoat/src/steps/26-text/link.ts
apps/guide-stoat/src/steps/26-text/model.ts
apps/guide-stoat/src/steps/26-text/paint.ts
apps/guide-stoat/src/steps/26-text/preset.ts

<!-- done: 6 findings, files read: 18 -->
