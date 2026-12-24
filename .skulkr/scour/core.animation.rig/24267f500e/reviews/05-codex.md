## A flattened parent leaves the child's previous rig override installed

- where: packages/core/src/animation/rig/bindRig.ts:215 (show)
- scenario: Pose a bound child, then resize its unbound container to zero scale and pose the rig again. Rebasing returns null but the previous child override survives, and bake can write that old local pose to the document even though the current frame could not place the child.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failed rebase preserves the previous frame's entry
- confidence: sure

## Reparenting a bound ancestor below a bound child makes updates run in the old order

- where: packages/core/src/animation/rig/bindRig.ts:181 (bindRigOn)
- scenario: Bind two groups as siblings, with A first, then reparent A under B during playback. A rebases against B's previous frame (or its document pose), since the ordering is sorted only at bind time. B advances afterward, carrying A away from its requested world pose.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/rig/rigFrames.ts
- size: function
- cause: bind-time depth order with live parent reads
- confidence: sure

## Placing a rotated root under nonuniform scale misplaces its children

- where: packages/core/src/animation/rig/rigNode.ts:63 (turnBind)
- scenario: Place a root with a 45-degree bind rotation under a pose frame scaled 2:1. A child ten units along the root's local Y axis should follow the transformed Y axis of the original root. The reconstructed root makes its axes perpendicular, so the child lands away from the same point carried through the node's frame.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: affine composition represented by a rotation and two scales
- confidence: sure

## A path becoming eligible for skinning can leave the old binding in place

- where: packages/core/src/animation/rig/rigNode.ts:185 (sameRefs)
- scenario: Supply a stable restPath callback that resolves paths through a separate source, initially returning null for a skinned node. When that source provides a path and a scene version change triggers a reread, the new reading includes the skin, but its refs are identical and the hook keeps the pathless reading. The reverse transition also keeps a skin bound to a path the callback no longer supplies.
- evidence: read
- severity: low
- fix:
- size: function
- cause: equality compares input identities without comparing path eligibility
- confidence: sure

## Derived rest poses can change without a rig rebind

- where: packages/core/src/animation/rig/rigNode.ts:159 (read)
- scenario: Bind a node whose document pose derives from a driver outside the rig. Move the driver. The scene version changes, but the rig compares the bound node's authored pose and data plus its ancestors' authored poses. The derived world pose that the binding captured has changed while those references stay the same, so subsequent rig frames still use the old rest position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rebind keys omit the dependencies of document poses
- confidence: sure

## Baking through a retained rig silently skips the current binding

- where: packages/core/src/animation/rig/bindRig.ts:243 (bake)
- scenario: Retain the Rig returned by useRig, change a binding option while preserving joint names, and use the retained Rig to pose and bake. Pose routes through the shared seat and updates the new binding. Bake checks the old binding's installed flag, which cleanup cleared, so the displayed frame never reaches the document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bake closes over the retired binding
- confidence: sure

## Canceling a stagger in its start event leaves its waiting poses held indefinitely

- where: packages/core/src/animation/staggerSpringPose.ts:89 (staggerSpringPose)
- scenario: Start a stagger with explicit from poses and a pose-target adapter while an animator start watcher cancels the stagger by its key. The holds already exist, but the cleanup watcher is registered after the cancel event. Delayed springs never start and the holds keep their overrides and watcher alive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: terminal event subscription starts after synchronous scheduling
- confidence: sure

## A synchronous stagger setup error strands the waiting holds

- where: packages/core/src/animation/staggerSpringPose.ts:66 (staggerSpringPose)
- scenario: Give a stagger an explicit from pose and a destination callback that fails at the first due item, for example when it requires a parent pose and the item was reparented out of its group. The zero-delay factory runs before each returns. Its error cancels the stagger and propagates before the waiting-hold cleanup watcher is installed, leaving the remaining delayed items held.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hold acquisition has no error cleanup around scheduling
- confidence: sure

## A gesture write cannot displace a running glide on a written pose target

- where: packages/core/src/animation/wrappers/animateOnSetPose.ts:65 (endGlide)
- scenario: Wrap a store-backed adapter using createWrittenPoseTarget, start a glide, and then add the node to gestureScope and write its dragged pose. The skip branch writes directly, but endGlide returns early because the adapter has a target. The glide's next frame overwrites the gesture's write, as the written target keeps its committed pose separately during playback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct-write cancellation excludes all pose targets
- confidence: sure

## Spring mode accepts duration and easing options that it silently discards

- where: packages/core/src/animation/wrappers/animateOnSetPose.ts:14 (AnimateOnSetPoseOptions)
- scenario: Add spring tuning to an existing options object holding ms and easing. The resulting call typechecks despite the documented mutual exclusion, and silently ignores both tween options.
- evidence: read
- severity: low
- fix:
- size: design
- cause: mutually exclusive options declared as independent optional fields
- confidence: sure

## An idle commit calls the written pose target's rest callback

- where: packages/core/src/animation/writtenPoseTarget.ts:59 (createWrittenPoseTarget)
- scenario: Give a written target an onRest callback to save a completed move, then use target.commit to seed or update it while idle. createTarget calls show even on an idle commit, and show calls onRest unconditionally in the idle branch. A series of idle commits therefore triggers completion work for moves that never ran.
- evidence: read
- severity: low
- fix:
- size: function
- cause: idle display treated as a transition to rest
- confidence: sure

## A wrapped class adapter silently accepts writes to read-only members

- where: packages/core/src/animation/wrappers/overlayAdapter.ts:21 (overlayAdapter)
- scenario: Wrap a class adapter exposing a getter-only numeric property. TypeScript structural assignment permits passing that adapter to a typed consumer that writes the property. On the original class strict-mode assignment throws, but on the wrapper the setter discards Reflect.set's false result and the write silently disappears.
- evidence: read
- severity: low
- fix:
- size: line
- cause: forwarding accessor hides failed assignment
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

<!-- done: 12 findings, files read: 14 -->
