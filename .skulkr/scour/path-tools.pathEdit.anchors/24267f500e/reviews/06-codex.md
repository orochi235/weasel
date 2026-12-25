## Shift-marquee can deselect a mark when released over no anchors
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:308 (areaSelectAnchorsAction)
- scenario: Select a constraint mark, then Shift-drag a marquee across an anchor and pull it back off every anchor before releasing. The first hit clears the mark through the dep's mutually exclusive selections. The subsequent empty frame leaves the selection empty. A Shift-marquee covering the same final rectangle directly leaves the mark selected.
- evidence: read
- severity: medium
- size: line
- cause: additive preview does not restore the base mark
- confidence: sure

## Anchor marquee ignores the pointer-up position after a drag starts
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:312 (areaSelectAnchorsAction)
- scenario: Drag a marquee until its last delivered move puts an anchor just outside the rectangle, then release just beyond the anchor. The dispatcher sends the release position to onEnd without another onMove for a started drag. The anchor stays unselected even though the release rectangle contains it. The node marquee uses the release rectangle on the same event sequence.
- evidence: read
- severity: medium
- size: function
- cause: commit retains the last move's selection
- confidence: sure

## Bending a segment commits the last move instead of the release position
- where: packages/path-tools/src/pathEdit/bendSegment.ts:78 (bendSegmentAction)
- scenario: Drag the middle of a straight edge away from its press point, then release back at the press point without an intervening move there. A started drag receives the release location through onEnd alone. The action commits the last bend even though a release at the press point calls for leaving the edge straight.
- evidence: read
- severity: medium
- size: function
- cause: onEnd ignores the final pointer sample
- confidence: sure

## Anchor command availability ignores edits that constraints fully undo
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:100 (anchorEditWouldChange)
- scenario: Select a fixed anchor on a straight-sided path and invoke a nudge or enter a new X coordinate. The geometry helper moves the anchor on the scratch path and the constraint solver successfully puts it back. The action remains enabled because its gate checks only whether finishing returned null. The fixed anchor stays put even though the command is offered under the rule that edits changing nothing are disabled.
- evidence: read
- severity: medium
- size: function
- cause: gate checks convergence without checking the finished edit
- confidence: sure

## The typed anchor-field writer accepts an entry the action discards
- where: packages/path-tools/src/pathEdit/anchorFields.ts:24 (entryOf)
- scenario: Use the documented useAnchorFields writer as write('x', { to: 40, by: 5 }). Its NumberEntry type accepts the object because both properties appear in the union. The writer forwards both properties, and the action rejects the edit. The typed writer should reject the ambiguous entry at compile time.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/anchorFields.ts
- size: design
- cause: non-exclusive union at the field writer boundary
- confidence: sure

## Files read

packages/path-tools/src/pathEdit/aidSettings.ts
packages/path-tools/src/pathEdit/anchorEditing.ts
packages/path-tools/src/pathEdit/anchorFields.ts
packages/path-tools/src/pathEdit/anchorHandles.tsx
packages/path-tools/src/pathEdit/anchorJoin.ts
packages/path-tools/src/pathEdit/anchorNudge.ts
packages/path-tools/src/pathEdit/anchorsTool.ts
packages/path-tools/src/pathEdit/bendSegment.ts
packages/path-tools/src/pathEdit/editAnchors/dragSnap.ts

<!-- done: 5 findings, files read: 9 -->
