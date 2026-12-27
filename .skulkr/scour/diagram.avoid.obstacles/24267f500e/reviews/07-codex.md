## Nudging can reverse the direction of a port stub
- where: packages/diagram/src/avoid/nudge.ts:154 (nudgeAxis)
- scenario: Two routes share the horizontal run from (0, 0) to (100, 0). One has ports at y = -2 and the other has ports at y = 2, at the corresponding x coordinates, facing the shared run. With clearance 0 and default spacing 8, nudging moves the runs to y = -4 and y = 4 in open space. Both stubs now point backwards, so the stored bends fail the drawing router's facing check and the connector falls back. The spread should preserve the departure and arrival directions.
- evidence: read
- severity: medium
- size: function
- cause: offset unconstrained by adjacent port stub lengths
- confidence: sure

## A port stub can run through another shape
- where: packages/diagram/src/avoid/edgeRoute.ts:46 (exitsOf)
- scenario: Start a named east port at (100, 30) and place a thin vertical shape from x = 100.25 to x = 100.75 across y = 30. With default clearance, the exit at (111, 30) lies outside the other shape's inflated box. The single-port branch skips the stub check, so the search can find a path from the exit and prepend a segment straight through the other shape. The port stub may cross its own shape and has a documented exception for labels, so this candidate should fail.
- evidence: read
- severity: medium
- size: function
- cause: blocked stubs accepted for single-port and all-blocked ends
- confidence: sure

## Drag previews can leave an unroutable connector unchanged after opening a path
- where: packages/diagram/src/avoid/dragIndex.ts:74 (DragIndex.frame)
- scenario: Surround a source with four unattached blocking rectangles. Its connector to a target on the east falls back straight through the east wall. Drag the north wall away, opening a way out without touching the source, its ports, or the fallback line. The drag index never marks the connector dirty, so the preview keeps the colliding fallback. The commit checks all previously pathless connectors on an obstacle change and can find the new path.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/router.ts
- size: design
- cause: drag invalidation lacks the commit's pathless set
- confidence: sure

## Nudging ignores the region membership exemptions used by the search
- where: packages/diagram/src/avoid/nudge.ts:111 (freeSpan)
- scenario: Two connectors between members of a pool share a horizontal run at y = 2 just outside the pool's lower border at y = 0. In open space the default spread would put the runs at y = -2 and y = 6. The search exempts the pool because the endpoints are members, but nudging still clamps the spread to y >= 1 and moves both runs to the outside. The pool should impose the same constraints during search and nudging.
- evidence: read
- severity: low
- fix: packages/diagram/src/avoid/router.ts, packages/diagram/src/avoid/settleLabels.ts
- size: design
- cause: nudge routes omit endpoint membership information
- confidence: sure

## The cached fallback runs on a different lane from the drawn fallback
- where: packages/diagram/src/avoid/dirty.ts:86 (fullRoute)
- scenario: Seed from a connector between east-facing ports at (0, 0) and (100, 0), on ordinary 60-unit-tall rectangles centered vertically at y = 0. With no stored route or waypoints, the actual edge router supplies the endpoint bounds and the orthogonal fallback jogs over the shapes at y = -46. fullRoute omits those bounds and reconstructs a jog at y = -16. A label on a locked connector is consequently filed on the wrong line, and obstacle invalidation and crossing counts can also consult the wrong segments.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/types.ts, packages/diagram/src/avoid/sceneInput.ts
- size: design
- cause: fallback reconstruction drops endpoint bounds
- confidence: sure

## Unlocking a connector's layer leaves disturbed routes stale
- where: packages/diagram/src/avoid/install.ts:151 (installAvoidRouting)
- scenario: Lock a layer holding a straight avoid connector, add a wall across it on an unlocked layer, then unlock the connector's layer. The wall edit correctly skips the locked connector. The unlock is absent from the edit summary's node sets, so the avoid pass skips the unlock and the route still crosses the wall until another node edit. Unlocking the connector itself reaches the pass and reroutes it immediately.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/editPass.ts, packages/diagram/src/editSummary.ts
- size: design
- cause: edit-pass gate omits layer lock changes
- confidence: sure

## Drag routing uses attached labels at their committed positions
- where: packages/diagram/src/avoid/dragIndex.ts:63 (DragIndex.frame)
- scenario: Drag both ends of a labeled connector so its midpoint label lands on an otherwise stationary connector, with the moving shapes far from that connector. The preview reroutes the moved connector and its derived label follows it, but the drag index retains the synthesized label box at its committed location and never invalidates the stationary connector at the new location. The stationary connector should route around the label as previewed.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/router.ts
- size: design
- cause: synthesized label boxes are frozen across drag frames
- confidence: sure

## A blocked exit can discard the only usable port
- where: packages/diagram/src/avoid/edgeRoute.ts:53 (exitsOf)
- scenario: At a shape with north and east ports, put a wall just beyond the north stub so the stub misses the raw wall and its exit is inside the wall's clearance. Put a peer label over the east stub with labelClearance 0, ending just short of its exit. The filter keeps only the north port, then the search rejects its exit and returns no route. The east exit is usable and the label-crossing exception should apply when the other exit cannot be used.
- evidence: read
- severity: medium
- size: function
- cause: raw stub filtering precedes inflated exit viability
- confidence: sure

## A zero initial margin can stop the search inside an inflated obstacle
- where: packages/diagram/src/avoid/edgeRoute.ts:90 (routeEdge)
- scenario: Use margin 0 and clearance 10, with two 4-by-4 endpoint shapes, an east-facing port at (4, 0), a west-facing port at (100, 0), and a wall at x = 45 through 55 and y = -15 through 15. The search windows grow by 0, 10 and 20. At 20 the window encloses all raw boxes, satisfying the limit check, but the wall is inflated from y = -25 to y = 25 and still spans the entire window. The search gives up although the next window could route around the wall.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/router.ts, packages/diagram/src/avoid/dragIndex.ts
- size: function
- cause: search limit covers raw bounds instead of inflated bounds
- confidence: sure

## Files read

packages/diagram/src/avoid/avoid.bench.ts
packages/diagram/src/avoid/avoidFixture.ts
packages/diagram/src/avoid/avoidScene.bench.ts
packages/diagram/src/avoid/dirty.ts
packages/diagram/src/avoid/dragIndex.ts
packages/diagram/src/avoid/edgeRoute.ts
packages/diagram/src/avoid/grid.ts
packages/diagram/src/avoid/hash.ts
packages/diagram/src/avoid/heap.ts
packages/diagram/src/avoid/holds.ts
packages/diagram/src/avoid/index.ts
packages/diagram/src/avoid/install.ts
packages/diagram/src/avoid/labels.ts
packages/diagram/src/avoid/nudge.ts
packages/diagram/src/avoid/obstacles.ts
packages/diagram/src/avoid/routedNodes.ts

<!-- done: 9 findings, files read: 16 -->
