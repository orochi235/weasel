## Insert can keep the selection cleared when its release frame throws
- where: packages/editing/src/actions/insert/action.ts:124 (insertAction onEnd)
- scenario: Start drawing with an object selected. Release at a new coordinate where an insert behavior's onMove throws. The release frame throws before the selection-restore finally is entered. The gesture closes without creating a node, but the selection remains empty.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: release-frame processing outside selection rollback
- confidence: sure

## Repositioning a snapped shape can resize it
- where: packages/editing/src/actions/insert/frame.ts:70 (carryStart)
- scenario: Draw a rectangle starting near a snap target. Hold Space and move far enough that the start releases from its target while the end stays unsnapped. The carried start moves from its original unsnapped press plus the pointer delta, while the end moves from the current pointer. The rectangle gains or loses the original snap offset in width or height instead of translating.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts
- size: function
- cause: snapping and translating endpoints independently during a carry
- confidence: sure

## Click placement can create a radial shape below its configured minimum width
- where: packages/editing/src/actions/insert/placeAction.ts:86 (placeAction run)
- scenario: Bind place for a polygon with size 20 by 20 and minSize 80 by 20. The click floors the requested box to 80 by 20, then fitRadialExtras replaces the radius with 10. The resulting polygon is at most 20 wide despite the 80-unit minimum.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/extras.ts
- size: function
- cause: radial fit discards the minimum enforced before fitting
- confidence: sure

## A transient behavior adjustment leaves line constraint snapping anchored to the old start
- where: packages/editing/src/actions/insert/frame.ts:47 (shapeEndpoints)
- scenario: A line insert behavior returns a shifted start while Alt is held and stops overriding the start when Alt is released. With Shift held and no point target, the first frame after releasing Alt resolves the end around the shifted start before resetting the anchor to the press point. The second snap only happens after behaviors have already consumed the incorrectly constrained end, so downstream behaviors can act on a line angle different from the final angle. If a downstream behavior claims the end, the stale anchor survives that frame as well.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: end snapping starts with an anchor retained from the preceding frame
- confidence: sure

## Center-drawn line shows its anchor marker at the moving endpoint
- where: packages/editing/src/actions/insert/action.ts:112 (insertAction overlay)
- scenario: Hold Alt while drawing a line from (100,100) toward (130,100). The anchor marker is published at (70,100), the mirrored endpoint, while the growth axis and gesture start are at (100,100).
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: overlay reads resolved geometry start instead of the gesture anchor
- confidence: sure

## Changing insertion container during a drag leaves the preview and snap scope on the previous container
- where: packages/editing/src/actions/insert/session.ts:147 (pressStart)
- scenario: Start drawing into a group, then have the group deleted by a document update or change the insertInto dep's target before releasing. Without a Space carry the captured parent stays fixed. The preview and its snap requests still use the original parent while the scene insert dep resolves the live destination from the site at commit.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts, packages/core/src/domains/snap/spanSnap.ts
- size: function
- cause: destination is refreshed only while repositioning
- confidence: likely

## Behavior bounds describe the drag box for radial shapes whose geometry extends outside it
- where: packages/editing/src/actions/insert/frame.ts:40 (shapeEndpoints)
- scenario: A behavior checks the proposed bounds to keep a center-drawn polygon within the page. A horizontal drag has zero-height proposed bounds, but creates a polygon with a radius equal to the drag length and vertices above and below the cursor. The behavior has no usable proposed extent for enforcing containment.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/shape.ts
- size: function
- cause: behavior bounds bypass the kind-aware geometry measurement
- confidence: sure

## A failed snap teardown prevents insert behaviors from settling
- where: packages/editing/src/actions/insert/action.ts:133 (insertAction onEnd)
- scenario: A consumer snap dep throws from its active session's end callback during release or cancel. The gesture's onSettled callbacks are skipped, so a behavior that uses onSettled to remove its temporary state leaves that state behind.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: independent cleanup callbacks share one unguarded finally block
- confidence: sure

## Files read

packages/editing/src/actions/insert/action.ts
packages/editing/src/actions/insert/commit.ts
packages/editing/src/actions/insert/extras.ts
packages/editing/src/actions/insert/frame.ts
packages/editing/src/actions/insert/geometry.ts
packages/editing/src/actions/insert/lands.ts
packages/editing/src/actions/insert/live.ts
packages/editing/src/actions/insert/params.ts
packages/editing/src/actions/insert/placeAction.ts
packages/editing/src/actions/insert/repositionAction.ts
packages/editing/src/actions/insert/rotateAction.ts
packages/editing/src/actions/insert/session.ts
packages/editing/src/actions/insert/shape.ts
packages/editing/src/actions/insert/style.ts

<!-- done: 8 findings, files read: 14 -->
