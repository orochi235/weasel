## Header double-click and insert parent read only the trait's header, not `regionHeaderOf`, so a region headed by its layout answers differently from its layout
- where: packages/diagram/src/containers/containerTitle.ts:31 (regionHeaderAt); packages/diagram/src/containers/canDropInto.ts:95 (diagramDropParentAt)
- scenario: a container node whose trait carries no `header` (`data.diagram.container = { role: 'container' }`) with `layout: CONTAINER_LAYOUTS['diagram:container']`. The layout falls back to `CONTAINER_HEADER` (`layoutHeaderOf`, `headedBy`) and draws the title in a 28-unit top strip, and `regionHeaderOf` reports that header. But `regionHeaderAt` calls `headerBox(box, trait.header)`, which is null, so a double-click on the drawn header never edits the title. `diagramDropParentAt` tests `bodyBox(world, trait.header)`, the whole box, so a stencil dropped on the header strip lands inside the container. Both should read `regionHeaderOf(node)`, as trait.ts's doc says every reader outside a layout does (containerActions and containerStencils already do).
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerTitle.ts, packages/diagram/src/containers/canDropInto.ts
- size: line
- cause: header read bypasses regionHeaderOf
- confidence: likely

## `addLane` on a pool with no lanes shrinks the pool to the new lane's 120 units
- where: packages/diagram/src/containers/containerStencils.ts:148 (addLane); packages/diagram/src/containers/laneStack.ts:105 (resized)
- scenario: a pool with no lanes is 480×240 (rows). This happens after Release members on its last lane, since `depart` keeps a lane-less pool's size, or from a stencil or data with `lanes: []`. Calling `addLane(scene, poolId)` (or clicking the add-lane button) inserts one lane. `arrive` then runs `resized`, which sets the pool's height to the sum of its lanes, so the pool drops from 240 to 120. `addLane`'s doc says "The pool grows to hold it". Expected: the pool keeps its size and the lone lane fills the body, as `rest` would give it, or at least the pool never shrinks.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/laneStack.ts
- size: function
- cause: arrive sizes pool to lane sum even from empty
- confidence: likely

## `restackLocked` sizes kept lanes unclamped while the pool's layout clamps them to `MIN_LANE_SIZE`
- where: packages/diagram/src/containers/containerStencils.ts:121 (restackLocked)
- scenario: a pool holds a stored lane 20 units along the stack (an authored or loaded document the layout has not yet re-run on), followed by a locked lane. `addLane` at the end or a lane release asks `restackLocked`, which stacks the kept lanes at their read sizes (`at[k].height`), finds every one already in place, and says nothing locked is written. The layout's `arrive`/`depart` then sizes lanes with `sizeOf` (at least `MIN_LANE_SIZE`), which grows the 20-unit lane to 40 and shifts the locked lane. Expected: the lock check uses the same `Math.max(MIN_LANE_SIZE, …)` sizes the layout writes.
- evidence: read
- severity: low
- size: line
- cause: lock check and layout size lanes differently
- confidence: likely

## Files read
packages/diagram/src/containers/canDropInto.ts
packages/diagram/src/containers/containerActions.ts
packages/diagram/src/containers/containerLayout.ts
packages/diagram/src/containers/containerStencils.ts
packages/diagram/src/containers/containerTitle.ts
packages/diagram/src/containers/index.ts
packages/diagram/src/containers/laneBoundaryLayer.ts
packages/diagram/src/containers/laneStack.ts
packages/diagram/src/containers/layouts.ts
packages/diagram/src/containers/regionSpecs.ts
packages/diagram/src/containers/titlePose.ts
packages/diagram/src/containers/trait.ts

<!-- done: 3 findings, files read: 12 -->
