## A stationary release can commit past a live clamp boundary
- where: packages/editing/src/actions/move/action.ts:104 (moveAction.onEnd)
- scenario: The demo-style bounds callback reads the current canvas size. Drag near the right edge, let the canvas shrink while the pointer remains still, and release at the same point with the same modifiers. The action commits its old delta without consulting the new boundary, so the object lands outside the current clamp rect.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release frame deduplication ignores live constraint inputs
- confidence: likely

## A layout refusal cannot clear on release at the same point
- where: packages/editing/src/actions/move/behaviors/layoutDrop.ts:74 (layoutDrop.onEnd)
- scenario: A layout container refuses an item because it is full. While the pointer is held still, another edit removes an occupant and the container can take the item. Releasing at the same point still sends the item home based on the cached refusal. Accepted drops already ask the container again against the current scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached negative verdict bypasses release revalidation
- confidence: sure

## Canceling in onRunStart leaves the move preview installed
- where: packages/editing/src/actions/move/action.ts:89 (moveAction.onMove)
- scenario: A binding's onRunStart calls the dispatcher's cancelAll to tear down the active gesture, for example when changing editing modes. onEnd cancels the behaviors and drops the hold synchronously. The original onMove then resumes, evaluates the already-canceled behaviors, and publishes poses through the same hold. The dispatcher has removed the handle, so no later end clears those overrides.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame continues after synchronous gesture teardown
- confidence: sure

## ClampMove lets explicit snap poses escape its bounds
- where: packages/editing/src/actions/move/behaviors/clampMove.ts:76 (clampMove)
- scenario: Put clampMove after snapToContainer as the clamp documentation directs. Drag a node over a snap slot outside the clamp rectangle. The clamp corrects the group's translation but leaves the slot pose and snap claim intact. The preview uses the explicit slot and the snap commit puts the node there, outside the bounds.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/frame.ts, packages/editing/src/actions/move/behaviors/snapToContainer.ts
- size: design
- cause: translation constraint cannot constrain explicit poses or placement
- confidence: sure

## Two armed container snaps can preview one container and commit to another
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:171 (released)
- scenario: Bind two snapToContainer behaviors whose target regions overlap and let both arm on the same drag. The second behavior's slot wins the pose fold and is shown, but the first behavior claims the commit with its own committed target. The dropped node lands somewhere other than its displayed slot. Clone placement has the same disagreement.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: preview and commit choose the snap owner independently
- confidence: sure

## A later snap still calls its target resolver after an earlier behavior has decided the drop
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:158 (snapToContainer.onEnd)
- scenario: With two dragged roots and an armed container snap, put an earlier behavior on the binding that has already claimed the drop. The snap's end hook still calls findTarget for the second root and builds placement ops. If the earlier behavior has torn down the target state it shared with findTarget during onEnd, the unnecessary call can throw and cancel the earlier successful claim. End hooks passed answered should only clean up.
- evidence: read
- severity: low
- fix:
- size: line
- cause: end hook ignores answered after canceling its timer
- confidence: sure

## Snapping into a different parallax plane shifts unslotted members on release
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:252 (keptInPlace)
- scenario: Drag two selected nodes on a normal layer into a group on a parallax layer while the camera is panned. Give the first node a slot and let the second ride along. The second node's shown pose is in the source layer's plane. The commit rebases its numbers under the destination parent without crossing planes, so changing its layer moves it on screen away from the preview. For example, a source-plane x of 100 should become 150 in a destination plane with a +50 offset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source-layer world pose used as destination-layer world pose
- confidence: sure

## Alt-drag previews only the first copy's snap placement
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:145 (snapToContainer.clone)
- scenario: Alt-drag two nodes 20 units apart into a container that supplies two slots 80 units apart. The clone preview consumes the first slot's translation and ignores the behavior's per-node poses, so the ghosts remain 20 units apart. Release writes both explicit slots and the second copy jumps 60 units.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/clone/behaviors.ts, packages/editing/src/actions/clone/action.ts
- size: design
- cause: clone preview and placement receive different slot information
- confidence: sure

## Removing a snapped container can turn a snap-back into a plain move
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:171 (released)
- scenario: Use the MoveSnapDemo behavior order, with snapToContainer before snapBackOrDelete. After the token snaps, remove the separate target container while the pointer stays still, then release. The snap behavior defers because the parent is gone but leaves its snap in the gesture context. The snap-back behavior sees that stale snap and also defers, so the action applies the last snap's translation with no container. The Alt-drag can similarly leave a free copy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release validation leaves the invalidated target in the shared context
- confidence: sure

## Built-in drop previews can advertise an outcome preempted by a container snap
- where: packages/editing/src/actions/move/behaviors/layoutDrop.ts:54 (layoutDrop.onMove), packages/editing/src/actions/move/behaviors/pageDrop.ts:29 (pageDrop.onMove), packages/editing/src/actions/move/behaviors/reparentOnDrop.ts:23 (reparentOnDrop.onMove)
- scenario: Arm a binding's snapToContainer toward one parent while the pointer is over a different layout container, or over a group that refuses reparenting with a reason. The built-in drop still shifts the unrelated layout's siblings or displays its refusal. On release the binding's snap has first claim and places the item elsewhere. The built-ins already suppress their previews for an armed swap.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/behaviors/snapToContainer.ts
- size: design
- cause: built-in drop previews lack the binding's claim on the drop
- confidence: sure

## Files read

packages/editing/src/actions/move/action.ts
packages/editing/src/actions/move/behaviors/clampMove.ts
packages/editing/src/actions/move/behaviors/index.ts
packages/editing/src/actions/move/behaviors/layoutDrop.ts
packages/editing/src/actions/move/behaviors/pageDrop.ts
packages/editing/src/actions/move/behaviors/reparentOnDrop.ts
packages/editing/src/actions/move/behaviors/snapBackOrDelete.ts
packages/editing/src/actions/move/behaviors/snapToContainer.ts

<!-- done: 10 findings, files read: 8 -->
