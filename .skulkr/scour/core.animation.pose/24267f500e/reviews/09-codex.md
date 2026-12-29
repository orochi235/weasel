## Undo during a fallback pose animation is overwritten by its next frame
- where: packages/core/src/animation/poseHelpers.ts:161 (tweenPose), packages/core/src/animation/poseHelpers.ts:217 (springPose)
- scenario: Use the scene-backed Nested pose and lerp from poseHelpers.untracked.test.ts with default history recording. Undo the move from x=0 to x=100 after it has started but before it finishes. Undo restores x=0, but the still-running animation writes more untracked frames and ends at x=100. The document now shows the undone destination even though history has moved back.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fallback frames write directly without checking for an intervening edit
- confidence: sure

## An active lower glide can retarget underneath a drag and later pull the node back
- where: packages/core/src/animation/poseTransition.ts:86 (bindPoseTransition)
- scenario: A node is gliding after a direct pose write. Begin a drag so its preview takes the top pose override, then issue another direct scene.setPose while the drag is held. The existing glide bypasses the override guard and retargets from its own hidden pose. Cancel the drag before it lands and the stale lower glide becomes visible. The documented rule leaves the write to the overriding preview.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/reflow.ts
- size: design
- cause: ownership test is bypassed for an existing glide
- confidence: sure

## A separately configured layout glide can mask an undo until it finishes
- where: packages/core/src/animation/poseTransition.ts:90 (bindPoseTransition)
- scenario: Give SceneCanvas separate transitions for layout reflow and pose writes. Move a child so the layout moves a sibling and starts its reflow glide. Undo before that sibling arrives. Layout does not report reflow on undo, and the pose seat skips the sibling because the layout glide owns its override. That glide continues toward the undone slot, then the override clears and the sibling snaps back to its restored slot.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneCanvasLayers.ts, packages/core/src/layout/types.ts
- size: design
- cause: pose writes cannot distinguish a layout settle from a live preview
- confidence: likely

## Reloading a scene can show a live node alongside its departure ghost
- where: packages/core/src/animation/poseTransition.ts:69 (bindPoseTransition)
- scenario: Save a scene, remove a node under a seat with exit animation, then load the saved scene before the ghost finishes. loadState restores the live node without emitting onPoseWrite. The recall loop never sees the restored node and its ghost remains drawn over the live scene until it finishes.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/departures.ts, packages/core/src/core/scene/scene.ts
- size: design
- cause: ghost recall depends entirely on pose-write reports
- confidence: sure

## A refused pose move can still change the document and add history
- where: packages/core/src/animation/poseHelpers.ts:144 (tweenPose), packages/core/src/animation/poseHelpers.ts:196 (springPose)
- scenario: Start a recorded move in one animator using a scene adapter. While it is moving, call tweenPose with a second animator and the same adapter and node. Both get the cached target. The precheck accepts the options and records the new destination, then the animator rejects the target because the first animator owns it. The caller receives an error after the requested destination has been applied and recorded. The spring takes the same precheck and write path.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/checks.ts, packages/animator/src/engine/offsets.ts
- size: design
- cause: preflight omits target ownership
- confidence: sure

## A recorded retarget can cut off a container's in-flight move before the new move starts
- where: packages/core/src/animation/poseHelpers.ts:94 (recordMove), packages/core/src/animation/poseTarget.ts:148 (build)
- scenario: Use the laid-out container and onReflow wiring in poseTarget.reflow.test.tsx, but invoke tweenPose with default op recording for both width changes. With the first width tween in flight, the second move's history op writes the new width and reflows the children. Their override publication makes the first target see an external write and stop before the second tween joins it. The second tween starts from the first committed destination instead of combining with the remaining first move, so the shown width jumps.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: helper history writes bypass the target's own-write guard
- confidence: sure

## A settling glide's completion can stop the glide started by its end listener
- where: packages/core/src/animation/reflow.ts:192 (makeGlides)
- scenario: Watch a settling glide's end in animator.watch. In the callback, stop that glide and call settle on the same node with a new explicit from pose. The end event precedes the old onDone. The old Glide still says settling and its target is inactive, so the old closure calls stop(id) and removes the replacement glide and its override.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: completion stops by id without checking claim ownership
- confidence: sure

## A deleted node's held preview can remain in a reflow indefinitely
- where: packages/core/src/animation/reflow.ts:117 (createClaims)
- scenario: Use createReflowTransition directly, glide a node to a preview slot, and let the glide complete. Remove the node without a pose transition seat. The completed preview remains in the transition's map and poseOf still returns its pose for the deleted id. Repeating with fresh ids accumulates held glides until the transition is disposed.
- evidence: read
- severity: low
- fix:
- size: design
- cause: held previews have no removal cleanup
- confidence: sure

## A rewinding tween starts its return leg backward under a reversed animator clock
- where: packages/core/src/animation/rewind.ts:77 (rewindingTween)
- scenario: Move x=0 to x=100 with rewind, advance to the middle, reverse the animator globally with setTimeScale(-1), then undo before the tween reaches its start. The undo starts a return leg at its local time zero and sets a positive handle rate. The globally reversed clock plays the new leg toward its own start, where it already is, so the leg ends without traveling back and may commit that starting offset against the undone pose.
- evidence: read
- severity: low
- fix:
- size: function
- cause: replacement leg ignores the global playback direction
- confidence: sure

## Turning off the pose transition leaves its active overrides masking later writes
- where: packages/core/src/animation/poseTransition.ts:110 (usePoseTransition)
- scenario: Keep a createReflowTransition instance, pass it to SceneCanvas as its pose transition, and start a glide by writing x=100. Set the seat to null and then write x=200 before the glide ends. Cleanup unsubscribes and drops ghosts, but the first glide continues to show a pose heading toward x=100 and masks x=200 until it finishes. The SceneCanvas prop promises that writes snap when the seat is null.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/reflow.ts
- size: design
- cause: binding cleanup does not release the settling glides it started
- confidence: sure

## A reflow preview can drop the newly added tail of an array pose
- where: packages/core/src/animation/reflowGlide.ts:27 (mapsTo), packages/core/src/animation/reflowGlide.ts:81 (wayTo)
- scenario: Use an array of numeric axes, which poseTarget documents as a supported pose, and glide a preview from [0, 0] to [10, 20, 30]. The inferred two-axis mapping reads only the first two entries of the destination, so mapsTo incorrectly accepts it. The live mapping retains its original count when the three-element destination is committed, and the held preview reconstructs [10, 20] instead of landing on the full three-element slot as it does for incompatible path shapes.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/axes.ts
- size: function
- cause: fixed-length projection hides extra destination axes from shape validation
- confidence: sure

## Files read

packages/core/src/animation/poseHelpers.ts
packages/core/src/animation/poseTarget.ts
packages/core/src/animation/poseTransition.ts
packages/core/src/animation/reflow.ts
packages/core/src/animation/reflowGlide.ts
packages/core/src/animation/rewind.ts

<!-- done: 11 findings, files read: 6 -->
