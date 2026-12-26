## Drawing a box in an entered group inserts it at the scene root
- where: apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx:37 (BoxInsert)
- scenario: Enter the existing group and drag out a box with the Box tool → the new box is a root node, so moving the group leaves the box behind. The preceding chapter's Box tool inserts into the entered group and converts the drag bounds to that group's coordinates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: insert site and local pose discarded
- confidence: sure

## A custom box insert silently ignores its supplied label
- where: apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx:35 (BoxInsert)
- scenario: Bind the insert action with the advertised box params `{ kind: 'box', label: 'Review' }` → the child reads “Drawn” instead of “Review”.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hard-coded label text
- confidence: sure

## Drawing on the locked boxes layer throws on release
- where: apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx:36 (BoxInsert)
- scenario: Lock the boxes layer in Paint order, then drag with the Box tool → the custom commit calls scene.add through the insert op and hits the scene's throwing layer-lock guard. A refused insert should return null, as the preceding chapter's BoxInsert does.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing destination-layer lock check
- confidence: sure

## The dispatch log omits Escape when it closes Arrange
- where: apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:96 (DispatchLog)
- scenario: Press A to open Arrange, then press Escape → the keymap closes and the dispatcher records a handled input with skipped set to keymap. Arrange has no Escape binding, so the log drops the record because its matched list is empty. The log should show that the keymap handled Escape.
- evidence: read
- severity: low
- fix:
- size: function
- cause: match count used as a proxy for handled input
- confidence: sure

## The grid snaps box drags to invisible lines off the page
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:143 (StoatEditor)
- scenario: Pan to show workspace beside the page and draw a box there with snapping on → its corners still jump to the 20-unit lattice although no grid is drawn there. The grid preset's bounds clip its layer, while its fallback snap source has unlimited reach. The visible grid and the snap targets should cover the same area.
- evidence: read
- severity: low
- fix: packages/guides/src/grid/preset.ts, packages/guides/src/sources/grid.ts
- size: design
- cause: render bounds dropped on the snap path
- confidence: sure

## Re-entering the displayed grid spacing can change the saved spacing
- where: apps/guide-stoat/src/steps/20-schemas/GridField.tsx:7 (SPACING_DISPLAY)
- scenario: Enter 5mm and commit → the document stores about 18.897638 world units and the field shows 18.9px. Select all, type that displayed 18.9px, and commit → a second Grid history entry changes the spacing to 18.9 even though the field shows the same text. The editable value should round-trip to the stored spacing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: editable display rounds more than the commit path
- confidence: sure

## Files read

apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx
apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx
apps/guide-stoat/src/steps/20-schemas/GridField.tsx
apps/guide-stoat/src/steps/20-schemas/PrefsBar.tsx
apps/guide-stoat/src/steps/20-schemas/Stoat.css
apps/guide-stoat/src/steps/20-schemas/Stoat.tsx

<!-- done: 6 findings, files read: 6 -->
