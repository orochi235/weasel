## Resizing a box leaves its label centered in the old rectangle
- where: apps/guide-stoat/src/steps/25-followers/drawBox.ts:83 (LABEL_PAINTER.paint)
- scenario: Drag Start's right resize handle until it is 240 units wide. The box body uses the new width, while its label uses the fixed 120-unit child pose declared in document.ts. The text stays 60 units from the left edge instead of moving to the new center at 120.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/document.ts, apps/guide-stoat/src/steps/25-followers/edits.ts, apps/guide-stoat/src/steps/25-followers/BoxInsert.tsx
- size: design
- cause: Label dimensions are captured at creation.
- confidence: sure

## Overlapping boxes can reverse an arrow into its source
- where: apps/guide-stoat/src/steps/25-followers/link.ts:30 (endsOf)
- scenario: Connect two 120-unit-wide boxes with centers on the same row, then move them until their centers are 90 units apart. Both centers are outside the other box, so both edge tests pass, but the source edge is 60 units from its center and the target edge is only 30 units from that same center. The arrow points backward through the overlap, with its tip inside the source, although there is no exposed gap for a connector.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Independent edge tests miss crossed endpoints.
- confidence: sure

## Add box reuses a numbered label after a middle box is deleted
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:42 (addBox)
- scenario: Add Box 1, Box 2, and Box 3, delete Box 2, then use Add box again. The current count is two, so the new box is also labeled Box 3 and uses the same palette entry as the surviving Box 3.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Current count doubles as the next sequence number.
- confidence: sure

## 100% jumps back to the origin from a later page
- where: apps/guide-stoat/src/steps/25-followers/commands.ts:76 (commandsOf)
- scenario: Use Next page, then choose View → 100% to inspect that page at actual size. Setting HOME_VIEW resets translation as well as scale, sending the user back to the first page instead of zooming around the current view as Zoom in and Zoom out do.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Actual-size command applies the full home view.
- confidence: sure

## Add box stays enabled when its destination lane is locked
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:31 (canAddBox)
- scenario: Lock the empty lane in Paint order, then click Add box. The availability check sees four free slots and enables the command, but inserting a child under the locked lane is refused by the scene. The command should report the lock before attempting the edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Availability checks capacity without checking the destination lock.
- confidence: sure

## The Start color slider attempts to edit a locked box
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:78 (setBoxColor)
- scenario: Lock Start in Paint order and move the toolbar's Start color slider. The write still reaches scene.update, which throws on the lock. A locked Start should refuse the edit without throwing from the input handler.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/Stoat.tsx
- size: line
- cause: The direct color edit checks the role but ignores the lock.
- confidence: sure

## Recolor fails for all boxes when one box is locked
- where: apps/guide-stoat/src/steps/25-followers/edits.ts:58 (recolor)
- scenario: Lock Work in Paint order and choose Edit → Recolor. The action has no availability check and submits a data edit for Work along with the other edits. The scene's lock guard refuses the batch, so the enabled command cannot rotate the fills. If the command requires every box to participate, it should be disabled with the lock reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/25-followers/commands.ts
- size: function
- cause: The command builds an all-box batch without checking write eligibility.
- confidence: sure

## Duplicating a box in a full lane exceeds the lane's four-box capacity
- where: apps/guide-stoat/src/steps/25-followers/lane.ts:7 (LANE_LAYOUT)
- scenario: Use Add box four times, then select one of those boxes and invoke Duplicate. Duplicate keeps the source parent and inserts without going through LaneDrops, and the row arrangement supplies five positions on request. The lane accepts and arranges a fifth box even though Add box and drag-in both enforce four.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Capacity is checked at some entry points but is absent from the layout.
- confidence: sure

## Files read

apps/guide-stoat/src/steps/25-followers/centers.ts
apps/guide-stoat/src/steps/25-followers/commands.ts
apps/guide-stoat/src/steps/25-followers/connect.ts
apps/guide-stoat/src/steps/25-followers/document.ts
apps/guide-stoat/src/steps/25-followers/drawBox.ts
apps/guide-stoat/src/steps/25-followers/edits.ts
apps/guide-stoat/src/steps/25-followers/file.ts
apps/guide-stoat/src/steps/25-followers/handle.ts
apps/guide-stoat/src/steps/25-followers/lane.ts
apps/guide-stoat/src/steps/25-followers/link.ts
apps/guide-stoat/src/steps/25-followers/menus.ts
apps/guide-stoat/src/steps/25-followers/pages.ts
apps/guide-stoat/src/steps/25-followers/paint.ts
apps/guide-stoat/src/steps/25-followers/prefs.ts
apps/guide-stoat/src/steps/25-followers/preset.ts
apps/guide-stoat/src/steps/25-followers/properties.ts
apps/guide-stoat/src/steps/25-followers/rulers.ts
apps/guide-stoat/src/steps/25-followers/tools.ts

<!-- done: 8 findings, files read: 18 -->
