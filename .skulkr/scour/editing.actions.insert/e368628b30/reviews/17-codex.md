## A refused Space-carry frame moves the eventual parent without moving the previewed shape
- where: packages/editing/src/actions/insert/action.ts:76 (step)
- scenario: During a Space carry across a container boundary, a move behavior returns the nonfinite endpoint exercised in insert.reposition.test.ts. The frame keeps the previous endpoints, but carryStart has already advanced the insertion site and start snap. Release at the same pointer skips resampling and inserts the old geometry under the newly crossed container instead of committing the last accepted frame as a unit.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/frame.ts
- size: design
- cause: frame rejection leaves placement and snap mutations in place
- confidence: sure

## Repositioning can resize a shape when Alt changes during the carry
- where: packages/editing/src/actions/insert/frame.ts:113 (nextFrame)
- scenario: Draw a corner-origin rectangle with a reach of 50 by 30, hold Space, then press Alt and move. The carried frame retains that reach but switches to center origin, making the rectangle 100 by 60 while the reposition action promises translation. A polygon or star also changes its radius and anchor interpretation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the reposition frame freezes reach while continuing to change origin mode
- confidence: sure

## Releasing Space can jump an endpoint that was carried off its original snap
- where: packages/editing/src/actions/insert/frame.ts:119 (nextFrame)
- scenario: Snap a line end to a nearby isolated target, then Space-carry the line into empty space. With an unsnapped carried start, the kept endpoint retains its original offset from the raw pointer. The first move after releasing Space snaps from the raw pointer again and discards that offset, so even a tiny move can visibly jump the endpoint instead of resizing from the position reached during the carry.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: no endpoint rebase when leaving reposition mode
- confidence: sure

## A rejected last-operation replay removes the original polygon
- where: packages/editing/src/actions/insert/action.ts:142 (replay)
- scenario: A custom polygon factory accepts a six-sided insert and returns null for a three-sided polygon that its application cannot represent. Adjust Sides to 3 in the last-operation panel. History undoes the hexagon, commitInsert returns false, and the replay wrapper reports success because the handle returned normally. The panel accepts the adjustment and the original disappears. A refused replay should preserve the original insertion.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts
- size: design
- cause: replay drops the insert's commit outcome
- confidence: sure

## A destination change after the final move commits an endpoint snapped in the previous destination
- where: packages/editing/src/actions/insert/action.ts:124 (onEnd)
- scenario: While dragging into container A, snap to an A-only target, then switch the active insertion container to B with the pointer stationary and release. The insertion parent is read live, but the release skips the frame because position and modifiers match. The node lands under B using an endpoint and potentially landing metadata from A. The release should resolve snapping in the destination it commits into.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/session.ts
- size: function
- cause: release invalidates its frame only for pointer and modifier changes
- confidence: sure

## A pasteboard-off page can move the inserted shape away from its landing preview
- where: packages/editing/src/actions/insert/lands.ts:24 (insertLanding)
- scenario: In a paged scene with pasteboard disabled, start a center-origin drag just outside the page selected for the press and keep the whole shape outside that page. The built-in insert dep applies keepOnPage before storing the node, shifting it onto the page. With no output grid the preview shows no landing correction. With a grid it applies only the quantization delta because both measured poses already include the page shift.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: landing measures only the delta between pre-quantization and quantized stored poses
- confidence: sure

## A long centered radial drag can exceed the box sized to hold it
- where: packages/editing/src/actions/insert/shape.ts:93 (insertShape)
- scenario: Draw a center-origin hexagon horizontally from (0, 0) to (100, 0) with a 20 by 20 minimum. The extras retain radius 100, making the hexagon about 173 units tall, while the drag box passed to a custom factory is only about 23 units tall. The minimum-sizing path sizes its box to the minimum radius even when the actual radius is much larger.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the box floor is derived from the minimum radius instead of the effective radius
- confidence: sure

## A single supplied pencil sample creates an invisible node and an undo entry
- where: packages/editing/src/actions/insert/shape.ts:132 (isCommittableExtent)
- scenario: A pencil binding supplies its own pressure samples, as buildExtras supports, and only one sample has been collected when an otherwise threshold-crossing drag releases. The overlay suppresses the stroke because it needs two points. The commit test accepts one, so the kit factory falls back to a zero-size rectangle at the sample, creating an invisible node and a history entry instead of declining the stroke.
- evidence: read
- severity: low
- fix:
- size: line
- cause: commit and preview use different minimum sample counts
- confidence: sure

## A moved destination leaves the start held by a target in the previous container
- where: packages/editing/src/actions/insert/frame.ts:45 (shapeEndpoints)
- scenario: Draw with the start snapped to a target scoped to container A. Switch the insertion destination to B and keep moving without Space. The end snap reopens for B, but startHeld still reflects A's press session. A behavior that would place the start in B has its result blocked, and the commit can still carry A's exact start landing. A target in the old destination should cease to hold the start after the destination changes.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/session.ts, packages/core/src/domains/snap/spanSnap.ts
- size: design
- cause: destination changes reopen only the end snap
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

<!-- done: 9 findings, files read: 14 -->
