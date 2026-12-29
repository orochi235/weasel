## Undoing a frame-written pose animation lets the next frame overwrite the undo
- where: packages/core/src/animation/poseHelpers.ts:161 (tweenPose), packages/core/src/animation/poseHelpers.ts:217 (springPose)
- scenario: Start either move with the nested, axes-free pose and scene adapter from poseHelpers.untracked.test.ts. Undo the recorded transform halfway through. Undo restores the starting pose, then the still-live animation writes over it and eventually puts the node back at the undone destination.
- evidence: read
- severity: medium
- size: function
- cause: fallback frame writers keep running after the recorded edit is undone
- confidence: sure

## Frame-written pose moves publish their destination before the first animation frame
- where: packages/core/src/animation/poseHelpers.ts:164 (tweenPose), packages/core/src/animation/poseHelpers.ts:220 (springPose)
- scenario: Start an axes-free move from x=0 to x=100 with the scene adapter and default recording from poseHelpers.untracked.test.ts. The set-pose op immediately exposes x=100 to scene readers and subscribers. The first animation tick writes an intermediate pose near x=0, so the published move jumps to the destination and back before traveling there.
- evidence: read
- severity: medium
- size: function
- cause: the recorded operation and animation frames both write the visible pose
- confidence: sure

## A refused pose move can still edit the document and history
- where: packages/core/src/animation/poseHelpers.ts:145 (tweenPose), packages/core/src/animation/poseHelpers.ts:197 (springPose)
- scenario: Start a move on a scene node with animator A, then ask either helper to move the same node with animator B. Both get the cached scene target. The preflight checks the options but misses target ownership, so the helper records the second destination before B throws. The rejected call leaves a transform in history and can cut short A's move.
- evidence: read
- severity: medium
- size: line
- cause: preflight has no animator context for its ownership check
- confidence: sure

## Recording a retarget can cancel the previous move before the new one starts
- where: packages/core/src/animation/poseHelpers.ts:145 (tweenPose), packages/core/src/animation/poseHelpers.ts:197 (springPose)
- scenario: Use the laid-out container and animated child reflow from poseTarget.reflow.test.tsx, but resize through the pose helpers with default recording. Retarget its width mid-move. The transform op lays out the children and publishes their reflow overrides before the animator starts the new move. The old target sees an external write and stops. The tween loses the offset it should add to, and the spring loses the velocity it should inherit.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/poseTarget.ts
- size: design
- cause: history writes happen outside the target's own-write guard
- confidence: likely

## A layout-only reflow retains claims for deleted nodes
- where: packages/core/src/animation/reflow.ts:108 (createClaims)
- scenario: Use an animated reflow as `reflowTransition` alone. Repeatedly create layout siblings, start their preview glides with `glide`, and delete them. The scene clears their override entries. The transition keeps their claims after the animations end because they are previews, and querying an absent id also returns its stale claim. A long-lived transition accumulates one entry per deleted id.
- evidence: read
- severity: medium
- size: design
- cause: claims have no removal cleanup outside the optional pose transition binding
- confidence: sure

## A pose transition can retarget an override hidden beneath a drag
- where: packages/core/src/animation/poseTransition.ts:86 (bindPoseTransition)
- scenario: While a node is settling through this transition, lay a drag pose override above its glide and call `scene.setPose` on the node. The existing-glide branch retargets from the hidden glide and skips the override check. When the drag drops its override during that settle, the node can show the retargeted glide at a pose unrelated to the drag's last visible position.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/reflow.ts
- size: design
- cause: a glide claim is treated as proof that it owns the visible pose
- confidence: sure

## Loading a scene can display a restored node beside its departure ghost
- where: packages/core/src/animation/poseTransition.ts:67 (bindPoseTransition)
- scenario: Save a scene, remove a node with an exit transition, and load the saved state while its ghost is leaving. `loadState` restores the node without a pose-write report, so the binding never recalls its ghost. Both are visible until the old exit finishes.
- evidence: read
- severity: low
- size: design
- cause: ghost recall depends exclusively on pose-write reports
- confidence: sure

## A second tween aimed back at the start falsely rewinds the first tween
- where: packages/core/src/animation/rewind.ts:65 (rewindingTween)
- scenario: Start a rewinding tween from x=0 to x=100. Halfway through, call `tweenPose` back to x=0 on the same node without invoking undo. The second tween commits x=0, which the first mistakes for an undo. The first cancels its forward leg, travels backward and never calls its forward completion callback. The helpers promise that these two tweens add without canceling each other.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/poseHelpers.ts
- size: design
- cause: endpoint equality is used as a proxy for history replay
- confidence: sure

## Undo resumes an individually paused rewinding move
- where: packages/core/src/animation/rewind.ts:85 (rewindingTween), packages/core/src/animation/rewind.ts:117 (rewindingSpring)
- scenario: Pause a rewinding pose move halfway with its returned handle, then undo it while the animator is still ticking another animation. A paused animation with an onTick still receives ticks at its frozen clock. The rewind replaces that leg and copies its time scale, but the new leg is unpaused. The returned handle now reports it is running and the node moves without a resume.
- evidence: read
- severity: medium
- size: function
- cause: leg replacement drops the pause state
- confidence: sure

## The fallback uses rectangle interpolation even when the adapter has the right descriptor
- where: packages/core/src/animation/poseHelpers.ts:148 (tweenPose), packages/core/src/animation/poseHelpers.ts:200 (springPose)
- scenario: Configure `sceneToAdapter` with the axes-free nested descriptor from poseHelpers.untracked.test.ts as its `poseDescriptor`, then call either helper without repeating `geometry`. The adapter correctly declines a numeric target. The helper then interpolates undefined rectangle fields into NaNs while leaving the nested position at its start. The descriptor configured for the scene already knows how to interpolate the two positions.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneAdapter.ts
- size: design
- cause: the adapter descriptor is only consulted during target lookup
- confidence: sure

## A scene target can advertise rectangle axes after its node becomes a line
- where: packages/core/src/animation/poseTarget.ts:236 (scenePoseTarget), packages/core/src/animation/poseTarget.ts:57 (liveAxes)
- scenario: Make a target for a Path rect using `pathPoseDescriptor`. Change the node's pose to a two-point polygon with explicit M and L commands, then get its target again. Both shapes have four numeric axes. The cached target still advertises x, y, width and height, even though its mapping now reads the two point pairs. A caller using the advertised width axis drives the line's endpoint x coordinate.
- evidence: read
- severity: low
- size: design
- cause: axis count alone is used to decide whether a cached mapping is compatible
- confidence: sure

## Canceling all animations leaves the ordinary reflow feed subscribed
- where: packages/core/src/animation/reflowGlide.ts:117 (createGlideFeed)
- scenario: Start a glide on a regular `createReflowTransition`, then use `animator.cancelAll()` and keep the animator alive. Cancel-all stops the pending frame and performs a final target show without running the frame subscribers. Ordinary reflows do not install a cancellation watcher, so the feed stays subscribed after the last glide stops. The animator retains the transition's callbacks and their scene until another frame happens or the transition is explicitly disposed.
- evidence: read
- severity: low
- fix: packages/core/src/animation/reflow.ts
- size: function
- cause: the feed checks for idle only inside a frame callback
- confidence: sure

## Starting a recorded pose move can skip interpolation of a path's corners
- where: packages/core/src/animation/poseHelpers.ts:139 (tweenPose)
- scenario: Supply `pathPoseDescriptor` as geometry for a polygon tween with matching commands but different corner radii. The descriptor's lerp interpolates corners, but the target compositor projects its result onto point coordinates and reconstructs each visible pose using the already committed destination's corners. The corners snap even though the caller selected a lerp that animates them.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/pathPoseDescriptor.ts, packages/animator/src/engine/tweenPath.ts
- size: design
- cause: custom interpolation is projected onto axes that omit corner geometry
- confidence: sure

## Files read

packages/core/src/animation/poseHelpers.ts
packages/core/src/animation/poseTarget.ts
packages/core/src/animation/poseTransition.ts
packages/core/src/animation/reflow.ts
packages/core/src/animation/reflowGlide.ts
packages/core/src/animation/rewind.ts

<!-- done: 13 findings, files read: 6 -->
