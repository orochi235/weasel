## Reparenting a bound node can make it follow the previous frame of its bound parent
- where: packages/core/src/animation/rig/bindRig.ts:180 (bindRigOn)
- scenario: Bind two sibling nodes, with the future parent ordered after the future child, then reparent the child into that parent while keeping the rig. Subsequent frames rebase the child before posing its parent, so the child uses the parent's document pose on the first frame and its previous rig pose thereafter. Both nodes should reach their joints' current world poses.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/rig/rigFrames.ts
- size: function
- cause: bind-time traversal order reused with live parent links
- confidence: sure

## A released rig can overwrite edits when baked after a member could not be posed
- where: packages/core/src/animation/rig/bindRig.ts:215 (show)
- scenario: Pose a bound child, release the rig, and flatten its container with a singular transform such as [0, 0, 0, 1]. Pose the rig again and bake. Rebasing the child fails so no child override is installed, but bake writes the prior entry's pose and path into the document. Bake should only write members successfully shown in the current frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: skipped members retain their previous frame's bake data
- confidence: sure

## A throwing custom apply can leave an override behind after release
- where: packages/core/src/animation/rig/bindRig.ts:222 (show)
- scenario: On the rig's first pose, a custom apply succeeds for the first member and throws for the second. The first member's override is already set, but release and hook cleanup both skip clearing it because installed was never set.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: installation flag set after partially mutating the scene
- confidence: sure

## An older rig handle commands the current binding but reports obsolete joint transforms
- where: packages/core/src/animation/rig/bindRig.ts:242 (bindRigOn)
- scenario: Retain the rig in the callback for a running animation. Edit a member's rest pose so useRigNode rebinds on the same seat, then call place on the retained handle. The current binding places the nodes, but world on the same handle still returns the old binding's cached matrices.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commands follow the seat but world reads a binding-local cache
- confidence: sure

## Rig reads retain stale rest data when a derived pose changes through an external dependency
- where: packages/core/src/animation/rig/rigNode.ts:185 (sameRefs)
- scenario: Use a rig node with derivePose following a node outside the rig subtree. Move that external node. read computes a newly placed skeleton from the updated document pose, but its refs contain the rig node's authored pose and data, so the new skeleton is discarded and the rig stays at its previous origin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rebind comparison tracks authored inputs instead of resolved poses
- confidence: sure

## A custom pose descriptor can lose rotation when placing a skeleton
- where: packages/core/src/animation/rig/rigNode.ts:93 (placeSkeleton)
- scenario: Supply a descriptor for a pose with nested bounds and an angle returned by getRotation. getBounds locates the box correctly, but poseFrameOf requires flat x/y/width/height and rotation fields. A root joint offset from the box center stays unturned even when the node is drawn rotated. unplaceSkeleton has the same gap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame extraction bypasses the supplied descriptor
- confidence: sure

## Placing and unplacing a rotated skeleton under nonuniform scale changes its bind transforms
- where: packages/core/src/animation/rig/rigNode.ts:74 (turnBind)
- scenario: Place a root rotated 45 degrees through a rig node with transform [2, 0, 0, 1]. The transformed basis vectors are no longer perpendicular. turnBind rebuilds a perpendicular second axis from the determinant, dropping the shear. A child offset along the root's local y-axis lands in the wrong place, and unplaceSkeleton cannot recover the original bind transform.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/types.ts
- size: design
- cause: transformed joint bases are reduced to rotation and diagonal scale
- confidence: sure

## A replaced seat retains its successor and that successor still shows after its carry was reset
- where: packages/core/src/animation/rig/rigSeat.ts:108 (seatBinding)
- scenario: Start a hold, change joint order so a new seat carries it, then bake through useRigNode. resetSeat drops the carry, but touching the original hold still calls the forwarding binding and reinstalls the new rig's overrides. The old target keeps its forwarding closure even after the carry ends or the successor unmounts.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/rig/useRig.ts
- size: function
- cause: forwarding binding has no teardown
- confidence: sure

## A stagger canceled by its start watcher leaves every start-pose hold running
- where: packages/core/src/animation/staggerSpringPose.ts:89 (staggerSpringPose)
- scenario: Supply from and a cancelKey, and register the start-event cancellation used in packages/animator/src/stagger.lifecycle.test.ts. The holds are installed before the stagger starts and the cleanup watcher is registered after synchronous cancellation. No item runs and the nodes keep their held poses indefinitely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation subscription installed after start
- confidence: sure

## A synchronous first-item failure leaves the delayed items held
- where: packages/core/src/animation/staggerSpringPose.ts:66 (staggerSpringPose)
- scenario: Supply from for a stagger of two nodes and resolve each destination from the store in to. If the first lookup throws because its destination disappeared, the first factory runs synchronously and the stagger cancels and rethrows. The delayed node's hold was already installed and survives because the cleanup watcher was never reached.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: setup lacks rollback for holds
- confidence: sure

## Spring options silently discard duration and easing
- where: packages/core/src/animation/wrappers/animateOnSetPose.ts:9 (AnimateOnSetPoseOptions)
- scenario: Typecheck a wrapper configuration with spring and ms or easing, for example by spreading shared tween options and adding a spring preset. The declaration accepts the combination its documentation calls mutually exclusive, and the spring branch silently ignores the timing options.
- evidence: read
- severity: low
- fix:
- size: design
- cause: mutually exclusive modes share one options interface
- confidence: sure

## Exit animations on write-only adapters bake an interrupted entrance into the removal
- where: packages/core/src/animation/wrappers/animateLifecycle.ts:80 (animateLifecycle)
- scenario: Insert a node with enterFrom on an adapter without poseTarget, then remove it halfway through the entrance. The exit interrupts the entrance and restores its halfway pose before removing it, so an undoable adapter's removal records a transient entrance frame instead of the inserted pose. The target-backed path restores the committed entrance destination for the same sequence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exit captures a transient write as the original document pose
- confidence: sure

## A written pose target keeps writing after its node is deleted
- where: packages/core/src/animation/writtenPoseTarget.ts:53 (createWrittenPoseTarget)
- scenario: Use the documented plain-record store with read returning the entry and write assigning it. Delete the entry during a tween. The next frame writes it back, and a landing write can also recreate it. read explicitly supports a missing node, but the active get bypasses it and the write paths never check it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: writes ignore the store's missing-node signal
- confidence: sure

## Files read

packages/core/src/animation/rig/bindRig.ts
packages/core/src/animation/rig/index.ts
packages/core/src/animation/rig/rigFrames.ts
packages/core/src/animation/rig/rigNode.ts
packages/core/src/animation/rig/rigSeat.ts
packages/core/src/animation/rig/skinBinding.ts
packages/core/src/animation/rig/useRig.ts
packages/core/src/animation/staggerSpringPose.ts
packages/core/src/animation/wrappers/animateLifecycle.ts
packages/core/src/animation/wrappers/animateOnSetPose.ts
packages/core/src/animation/wrappers/index.ts
packages/core/src/animation/wrappers/instantPose.ts
packages/core/src/animation/wrappers/overlayAdapter.ts
packages/core/src/animation/writtenPoseTarget.ts

<!-- done: 13 findings, files read: 14 -->
