## A thrown frame can leave overrides that release cannot remove
- where: packages/core/src/animation/rig/bindRig.ts:223 (show)
- scenario: A custom apply successfully poses the first of two nodes, then rejects the second node's pose and throws. The first override has already been registered, but installed is still false. Catching the error and releasing the rig leaves the first override registered. Release should clear all overrides the rig registered, including those from a failed first frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ownership marked after fallible writes
- confidence: sure

## A frame that cannot be stored leaves the previous frame eligible for bake
- where: packages/core/src/animation/rig/bindRig.ts:215 (show)
- scenario: Bind a child under a composing container, pose once, then flatten the container and pose again. Rebasing returns null and the child keeps its previous override entry. Baking writes that older local pose and path into the document even though the current frame produced no storable result for the child.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failed rebase leaves stale entry
- confidence: sure

## Reparenting live members can put a child ahead of its animated parent
- where: packages/core/src/animation/rig/bindRig.ts:180 (bindRigOn)
- scenario: With bindRig, bind two siblings, listing the eventual child first. Reparent it under the other bound node without rebinding, then move both with the rig. The child is converted using the parent's document pose on the first frame or its cached previous animated pose thereafter. The child should be converted using the parent's current animated pose.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/rig/rigFrames.ts
- size: function
- cause: bind-time ordering with live parent lookup
- confidence: sure

## A deleted and restored member can bake a frame it has never shown since restoration
- where: packages/core/src/animation/rig/bindRig.ts:243 (bake)
- scenario: Pose a bound node, delete it, then undo deletion and immediately bake before the next rig frame. The override table dropped its entry on deletion, but bake sees the restored node and the old stored pose in the member entry, and writes the pose that is no longer shown.
- evidence: read
- severity: low
- fix:
- size: line
- cause: bake treats cached entry as installed
- confidence: sure

## Releasing a carried rig through the original handle leaves the current overrides up
- where: packages/core/src/animation/rig/rigSeat.ts:107 (seatBinding)
- scenario: Start a clip on seat A and add a joint so B takes over mid-clip. A callback holding the original Rig invokes release. The old binding has already been dropped and its forwarding binding has a no-op drop, so B's overrides remain and its shown flag stays set.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/rig/bindRig.ts
- size: function
- cause: forwarding binding does not forward release
- confidence: sure

## Nonuniform scale places descendants of angled root joints at the wrong coordinates
- where: packages/core/src/animation/rig/rigNode.ts:63 (turnBind)
- scenario: Give a rig node a horizontal stretch of 2, a root turned 45 degrees, and a child offset along the root's local y-axis. The transformed root basis has nonperpendicular columns. turnBind keeps the first column and reconstructs a perpendicular second column from the determinant, so the child lands away from its position under the node's actual transform. This also affects edits that use the placed skeleton, such as bone placement.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/rig/bindRig.ts
- size: design
- cause: affine transform reduced to rotation and axis scales
- confidence: sure

## Edits to external pose dependencies leave a rig bound to its previous rest geometry
- where: packages/core/src/animation/rig/rigNode.ts:185 (sameRefs)
- scenario: A rig member derives its pose from a guide node outside the rig. Moving the guide changes the member's resolved document pose while the authored pose and data references in the rig stay the same. The scene version changes, but sameRefs retains the old parts and bind-time rest pose. The rig should rebind when the document pose it reads changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cache tracks authored references while binding reads derived poses
- confidence: sure

## Switching to a different scene can reuse the previous scene's seated rig state
- where: packages/core/src/animation/rig/rigNode.ts:260 (useRigNode)
- scenario: Mount a rig for one document, pose it, and switch the same component to another scene with the same joint names. The old committed pose, placement, and active animations are reused on the other document. If the new scene is still loading and lacks that rig node, the hook instead attempts to bind the previous scene's parts against it and can throw for missing members.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/rig/useRig.ts
- size: design
- cause: retained parts and seat have no scene identity
- confidence: sure

## Skin baking can save a path that the rig never reads back
- where: packages/core/src/animation/rig/bindRig.ts:246 (bake)
- scenario: Supply restPath for a typed custom node that keeps its polygon on data.outline. The displayed override bends that polygon, but bake writes data.path and leaves outline unchanged. When the override drops, the custom node no longer shows the baked shape, and the next binding reads the unbent outline again.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/rig/skinBinding.ts, packages/core/src/animation/rig/rigNode.ts
- size: design
- cause: custom rest path reader has a fixed storage writer
- confidence: sure

## Stagger start cancellation strands the waiting holds
- where: packages/core/src/animation/staggerSpringPose.ts:86 (staggerSpringPose)
- scenario: Start a stagger with explicit from poses and a cancelKey, with a watch listener that cancels that key on its start event. The animator supports this and starts none of the items. The holds were installed before the stagger, and the cleanup listener is attached after the synchronous cancel, leaving those holds showing and the listener subscribed indefinitely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: late subscription to synchronous cancellation
- confidence: sure

## A synchronous stagger setup failure strands holds on delayed items
- where: packages/core/src/animation/staggerSpringPose.ts:66 (staggerSpringPose)
- scenario: Explicit from poses install holds for two nodes. The first spring starts synchronously and its destination callback throws because the requested destination was removed. The stagger call throws before its cleanup watcher is attached, and the second node's hold remains with no stagger to take it over.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no rollback around stagger setup
- confidence: sure

## Tween timing options typecheck alongside spring settings and are silently ignored
- where: packages/core/src/animation/wrappers/animateOnSetPose.ts:10 (AnimateOnSetPoseOptions)
- scenario: A caller adds spring tuning to existing options with ms and easing. The documented mutual exclusion is unenforced and the spring branch ignores both timing fields.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independently optional options for mutually exclusive modes
- confidence: sure

## Wrapping a class instance erases its runtime class identity
- where: packages/core/src/animation/wrappers/overlayAdapter.ts:7 (overlayAdapter)
- scenario: Wrap a class-based adapter with animateOnSetPose and pass the returned adapter to code using instanceof to select class-specific handling. The return type remains the original class and its methods are forwarded, but the proxy has Object.prototype, so the class check fails.
- evidence: read
- severity: low
- fix:
- size: function
- cause: plain-object proxy target
- confidence: sure

## Written pose targets keep writing after their node disappears
- where: packages/core/src/animation/writtenPoseTarget.ts:53 (createWrittenPoseTarget)
- scenario: Use the documented plain-record store with read returning record[id] and write assigning record[id], then delete the node during a tween. A later frame writes the id back into the record despite read returning undefined for the deleted node. The target should leave the absent node absent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: writes ignore current store membership
- confidence: sure

## A resting pose commit fires onRest even though the target was already at rest
- where: packages/core/src/animation/writtenPoseTarget.ts:59 (createWrittenPoseTarget)
- scenario: Commit a pose directly on an idle target whose onRest callback performs animation completion bookkeeping. createTarget runs show immediately after the write, and the idle show calls onRest without any preceding motion. Repeated idle commits repeatedly signal animation completion.
- evidence: read
- severity: low
- fix:
- size: function
- cause: idle display mistaken for rest transition
- confidence: sure

## The exit destination becomes the document pose before the node is removed
- where: packages/core/src/animation/wrappers/animateLifecycle.ts:109 (removeNode)
- scenario: Start an exit over a scene-backed adapter and save or read the document before the tween completes. tweenPose's scene target commits the exit destination immediately even with recordOp false. The saved node has the temporary exit pose. The final restore helps the removal's undo entry but cannot undo an intervening save or document read.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exit uses a destination-committing pose target
- confidence: sure

## Reinsertion from an exit start callback leaves the exit tween alive
- where: packages/core/src/animation/wrappers/animateLifecycle.ts:95 (removeNow)
- scenario: On an exit animation's synchronous start event, insert a replacement with the same id through the wrapper and omit enterFrom. removeNow restores and removes the old node, but the exit tween has not returned its handle yet so nothing cancels it. After insertion the exit tween continues to target the replacement id, visibly moving it or writing into its pose.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation requested before handle assignment is lost
- confidence: likely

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

<!-- done: 17 findings, files read: 14 -->
