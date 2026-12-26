## A behavior-owned insert gets a different undo label when a selection was cleared
- where: packages/editing/src/actions/insert/commit.ts:49 (commitInsert)
- scenario: A host binds an InsertBehavior whose onEnd returns a labeled op batch, for example "Connect ports". With no selection the history label comes from the first behavior op. With an existing selection the same action is recorded as "Insert" because the prepended selection op becomes the first op seen by readRunLifecycle's labelFor. Keep the selection clear undoable and use the behavior's label in both cases.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: bookkeeping op takes precedence over the claimed batch's label
- confidence: sure

## A start-only behavior gives the next behavior an endpoint constrained about the old start
- where: packages/editing/src/actions/insert/frame.ts:66 (shapeEndpoints)
- scenario: Shift-drag a line from (0, 0) roughly horizontally. The first behavior moves only the start to (0, 10). A second behavior reads the proposed slope or bounds to decide what to do. It receives the moved start with an endpoint on y=0. If it defers, the final endpoint is constrained again about (0, 10), so its decision used a shape that never appears. Recompute an unclaimed constrained end before handing the new start to the next behavior.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: reconstraining is deferred until after the entire behavior chain
- confidence: sure

## A refusing scene insert can settle a behavior as committed
- where: packages/editing/src/actions/insert/commit.ts:64 (commitBehaviorOps)
- scenario: A behavior returns an insert op into a container whose arrival policy refuses it. The scene-only path receives false from scene.applyBatch and restores the selection. When applyOps is wired and delegates to that same scene, commitRunOps treats the hook's call as success, so onSettled receives true and closeInsert skips restoring the selection. Preserve the scene refusal through the hook or otherwise distinguish a refused local batch from an externally owned commit.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/runLifecycle.ts, packages/core/src/interactions/actions/engineDeps.ts
- size: design
- cause: the custom applyOps contract discards the batch outcome
- confidence: sure

## A documented radial center stays fixed while Space carries the drag
- where: packages/editing/src/actions/insert/extras.ts:44 (buildExtras)
- scenario: Bind a corner-mode polygon with center (100, 100) and radius 20, both documented insert params. While drawing it, hold Space and move 40 units right. The drag box, its site, and anchor dot move, but the polygon stays at (100, 100). The star branch does the same with outerRadius. The explicit center needs the carry translation too.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/frame.ts, packages/editing/src/actions/insert/shape.ts
- size: design
- cause: explicit geometry is rebuilt from the original binding coordinates
- confidence: sure

## A snapped Space carry can make the shape jump when resizing resumes
- where: packages/editing/src/actions/insert/frame.ts:119 (nextFrame)
- scenario: Draw a width-40 rectangle from x=0 to x=40. Hold Space and move the pointer to x=70. The carried start would be x=30, but a nearby target holds it at x=36, so the rectangle now reaches x=76. Release Space and move the pointer to x=71 with no end target nearby. The rectangle abruptly shrinks to width 35, although the pointer moved outward. Resume from the carried endpoint and retain the pointer-to-end offset.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/repositionAction.ts, packages/editing/src/actions/insert/live.ts
- size: design
- cause: the kept reach is discarded without rebasing the resize pointer
- confidence: sure

## Click placement accepts a zero or negative size when a minimum masks it
- where: packages/editing/src/actions/insert/placeAction.ts:55 (placeAction)
- scenario: Bind a click with size { width: 0, height: 40 } and minSize { width: 20, height: 20 }. The action validates the floored 20-by-40 size and inserts a node. The placement guide says a size that is not positive and finite places nothing. Validate the requested size before applying the minimum.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: validation follows normalization
- confidence: sure

## A missed pointer-up draws to where the pointer reentered the surface
- where: packages/editing/src/actions/insert/action.ts:124 (insertAction.onEnd)
- scenario: Start a rectangle, release outside the surface without a delivered pointer-up, then move the unpressed pointer back in at a distant point. The pointer channel supplies an unseenRelease context whose world point is the reentry position. Insert treats it as a final move and commits the resized box. The pencil path also uses the release trail, which sampleRelease extends to that position. Commit the last observed drag geometry and exclude the synthetic sample.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureFacts.ts
- size: function
- cause: synthetic release coordinates are treated as sampled drag input
- confidence: sure

## The quantized landing preview picks a descriptor from an incomplete node
- where: packages/editing/src/actions/insert/lands.ts:30 (insertLanding)
- scenario: A host configures a pose descriptor whose forNode chooses custom bounds for mark nodes, using the same kind-based dispatch supported by the move action. Draw a mark on a grid whose stored rule changes a dimension that the custom descriptor interprets differently. dep.peek supplies only data and pose, so forNode here sees no kind and uses the fallback. The landing is measured differently from the inserted mark.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/insertDeps.ts, packages/editing/src/deps/insert.ts
- size: design
- cause: the preview cannot pass the node discriminants to descriptor dispatch
- confidence: sure

## Quantized landing deltas use the document frame during a live parent transform
- where: packages/editing/src/actions/insert/lands.ts:47 (worldOf)
- scenario: Insert into a composing container while an animation or pose override scales its visible frame to twice its document size. A stored grid rule shifts the child one local unit. insertSite stores the child's pose through scenePoseFrame, which uses the effective parent pose. The preview maps its quantization delta through sceneViewPoseAdapter, which uses documentPose, so it depicts a one-unit shift where the visible child shifts two units.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: preview and placement compose different parent poses
- confidence: sure

## Releasing in place after changing containers keeps the previous container's snap
- where: packages/editing/src/actions/insert/action.ts:124 (insertAction.onEnd)
- scenario: Draw while insertInto names container A and snap the moving endpoint to one of A's children. Change insertInto to B, which has no target at that point, then release without changing position or modifiers. The preview and commit use B as the parent, but reuse the endpoint and landing from A. The moving endpoint should be resolved in B while the already placed start stays fixed.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/frame.ts
- size: function
- cause: release invalidation does not include the snap scope
- confidence: sure

## A snap teardown error during press can strand behavior resources
- where: packages/editing/src/actions/insert/session.ts:182 (pressStart)
- scenario: A custom snap source returns an unheld start and its session throws while closing. An insert behavior starts a timer in onStart and moves the start, so snap.anchor ends that session. pressStart fails before returning a handle and only closes snapping. The started behavior never receives onCancel or onSettled, leaving the timer it was documented to clean up running.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: post-start failure bypasses behavior teardown
- confidence: sure

## Space can resize a shape by re-enabling an endpoint override
- where: packages/editing/src/actions/insert/frame.ts:37 (shapeEndpoints)
- scenario: Bind an insert behavior that rounds the proposed endpoint to a 10-unit grid, and draw a rectangle whose endpoint is held by a snap target at x=47. The snap wins over the behavior. Hold Space and carry the box three units left. The end should translate to x=44 with the same width, but the kept reach is reported as unheld, so the behavior rounds it to x=40 and changes the width.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: reposition preserves the pre-behavior reach and reruns endpoint shaping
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

<!-- done: 12 findings, files read: 14 -->
