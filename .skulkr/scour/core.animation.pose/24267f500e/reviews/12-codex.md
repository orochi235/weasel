## A pose transition can retarget a glide hidden by a drag preview
- where: packages/core/src/animation/poseTransition.ts:86 (bindPoseTransition)
- scenario: A node is settling after a direct scene write and a drag then previews it with its own pose override. A second direct write during the drag takes the existing-glide branch and retargets the hidden glide. If the drag is canceled before that glide finishes, the node shows the hidden glide's new trajectory. The binding promises to leave a pose owned by another override to that owner, including when the transition already has a glide for the node.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/reflow.ts, packages/core/src/layout/types.ts
- size: design
- cause: glide existence checked before visible pose ownership
- confidence: sure

## A refused pose animation can still move the node and record undo history
- where: packages/core/src/animation/poseHelpers.ts:145 (tweenPose), packages/core/src/animation/poseHelpers.ts:197 (springPose)
- scenario: Start a pose move on a scene with animator A, then try to move the same node through a second animator B before A finishes. The adapter supplies the same scene target. Both helpers pass option validation, apply the transform op and then throw when B checks target ownership. The document and history have already changed despite the rejected move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: option validation omits the animator's target ownership check
- confidence: sure

## Reloading a document can leave a departing ghost beside its restored node
- where: packages/core/src/animation/poseTransition.ts:67 (bindPoseTransition)
- scenario: Save a scene with a node, remove the node with an exit transition, then load the saved state while the ghost is still leaving. The real node comes back immediately and the ghost remains visible until its animation ends. The binding only recalls ghosts on addition reports, and loadState deliberately suppresses those reports.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/departures.ts, packages/core/src/core/scene/scene.ts
- size: function
- cause: ghost recall depends solely on pose-write notifications
- confidence: sure

## Stopping a new reflow glide from its start notification leaves it running
- where: packages/core/src/animation/reflow.ts:198 (makeGlides)
- scenario: An animator.watch listener calls transition.stop(id) on the first start event for that node's glide, for example when a controller disables the transition at start. The animator emits start synchronously, before the transition adds the glide to its map, so stop does nothing. The original call then installs the override and keeps animating. Calling dispose at the same point has the same effect on the newly starting glide.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: glide ownership registered after synchronous start callbacks
- confidence: sure

## A direct edit to a rewind endpoint is mistaken for undo or redo
- where: packages/core/src/animation/rewind.ts:65 (rewindingTween), packages/core/src/animation/rewind.ts:116 (rewindingSpring)
- scenario: Start a rewinding move from x=0 to x=100 and, halfway through, use a reset button that directly calls scene.setPose to return the node to x=0. The animation turns and travels back as if its history entry had been undone, even though the direct edit should win immediately. A direct write of x=100 during the reverse leg is likewise mistaken for redo.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/poseHelpers.ts, packages/core/src/animation/poseTarget.ts
- size: design
- cause: endpoint equality used as a proxy for history replay
- confidence: sure

## Turning off pose transitions can leave new writes hidden behind an old glide
- where: packages/core/src/animation/poseTransition.ts:110 (usePoseTransition)
- scenario: Give SceneCanvas a pose transition created with createReflowTransition, write x=100, and turn the seat off halfway through the glide while retaining the transition object. Write x=300 with the seat off. Cleanup unsubscribes and clears ghosts, but the live glide still overrides the node, so this write stays hidden until the old glide finishes. Writes are documented to snap when the seat is null.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seat teardown leaves its live-node settling claims installed
- confidence: sure

## Repeated removal of previewed nodes grows the reflow's claim map indefinitely
- where: packages/core/src/animation/reflow.ts:98 (createClaims)
- scenario: Keep a createReflowTransition instance for an editor, preview each selected node with glide, let it reach its preview slot, and delete the node via the scene. Without a separate pose-transition binding, the scene clears the deleted node's override but the reflow keeps the claim and its target. Previewing and deleting other nodes never prunes those entries, and poseOf can still return a pose for a deleted id.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: persistent preview claims do not track scene removal
- confidence: sure

## A final canceled glide can leave its animator tick subscription attached
- where: packages/core/src/animation/reflowGlide.ts:118 (createGlideFeed)
- scenario: Start a reflow preview as the animator's only work, then call animator.cancelAll. The animator shows resting targets and halts without emitting a tick. The reflow holds its stopped preview as designed, but its feed stays subscribed until unrelated animator work ticks or the transition is disposed, even though no glide is moving.
- evidence: read
- severity: low
- fix: packages/core/src/animation/reflow.ts
- size: function
- cause: feed unsubscribe depends on a tick after cancellation
- confidence: sure

## A pose spring can start behind the pose currently shown
- where: packages/core/src/animation/poseHelpers.ts:187 (springPose)
- scenario: A node moving in a layout reflow has committed x=100 and is currently shown at x=50. Call springPose toward x=200 without from. The helper starts at target.read(), which has no knowledge of the reflow override and answers x=100. The spring claims the top pose override and the node jumps to x=100 before moving, despite the documented default start at the pose on screen.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default start read from the animation target instead of the effective scene pose
- confidence: sure

## Reflow truncates an array pose when the destination adds a coordinate
- where: packages/core/src/animation/reflowGlide.ts:79 (wayTo)
- scenario: Use the documented numeric-array pose mapping in a reflow preview. Glide from a two-coordinate pose [0, 0] to an expanded pose [20, 10, 5]. The start's axes read exactly two values from any array, so wayTo accepts the new shape and the moving target builds two-coordinate poses. The third coordinate appears only at rest. The preview should land immediately on all three coordinates when the two pose shapes cannot interpolate.
- evidence: read
- severity: low
- fix:
- size: function
- cause: compatibility checked only through the start shape's fixed-width projection
- confidence: sure

## Files read

packages/core/src/animation/poseHelpers.ts
packages/core/src/animation/poseTarget.ts
packages/core/src/animation/poseTransition.ts
packages/core/src/animation/reflow.ts
packages/core/src/animation/reflowGlide.ts
packages/core/src/animation/rewind.ts

<!-- done: 10 findings, files read: 6 -->
