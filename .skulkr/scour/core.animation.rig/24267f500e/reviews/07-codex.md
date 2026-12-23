## Placing and unplacing a skeleton changes its bind pose under anisotropic scale
- where: packages/core/src/animation/rig/rigNode.ts:63 (turnBind)
- scenario: Edit a rig with a 45° root joint inside a rig pose scaled twice as much horizontally as vertically. Placing the skeleton drops the shear from the transformed root basis. Unplacing the edited skeleton projects the already altered basis again, changing the root's bind scale and shifting off-axis descendants even if the edit only adds a separate root. The bone tool uses this round trip when storing an edit.
- evidence: read
- severity: medium
- fix: packages/rig/src/bone/boneActions.ts
- size: design
- cause: lossy decomposition used as a reversible coordinate conversion
- confidence: sure

## Derived document pose changes can leave a node rig at its old rest position
- where: packages/core/src/animation/rig/rigNode.ts:158 (read)
- scenario: Bind a node whose derivePose reads a separate scene mark. Move that mark. The scene version changes and the document pose resolves differently, but the rig's reference list only includes the bound node's authored pose and data, so it keeps the original binding and continues animating from the old rest position.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: freshness check omits derived pose dependencies
- confidence: sure

## A temporarily singular container leaves its previous child override installed
- where: packages/core/src/animation/rig/bindRig.ts:215 (bindRigOn.show)
- scenario: Show and then bake a directly bound child whose unbound parent was flattened after the first frame. Rebasing the second frame fails, but the child's earlier override and cached entry survive. Bake then writes that previous local pose even though the current frame could not pose the child.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: failed rebase skips without invalidating the member's prior frame
- confidence: sure

## An application callback throwing on a later member can strand the first frame's overrides
- where: packages/core/src/animation/rig/bindRig.ts:222 (bindRigOn.show)
- scenario: Bind two nodes with a custom apply that throws when computing the second pose, for example when its required geometry becomes unavailable. The first node already published an override through overrides.set, but installed is still false. Calling release or unmounting then leaves that override in the scene.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: cleanup guard set only after a potentially partial publication
- confidence: sure

## A retained rig handle reports old joint transforms after its target has rebound
- where: packages/core/src/animation/rig/bindRig.ts:242 (bindRigOn)
- scenario: Keep the rig handle used to start an animation, then change a bound node's pose so useRig or useRigNode rebinds with the same joint names. Calls to place or pose on the retained handle write through the current seat binding, but world() on that handle keeps returning the original binding's cached transforms. Bake on that same handle also sees installed as false once the old binding was dropped.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/rig/rigSeat.ts
- size: design
- cause: rig methods split between the current seat and the superseded binding
- confidence: sure

## Skin bindings treat inherited weights as real joint names
- where: packages/core/src/animation/rig/skinBinding.ts:71 (skinMembers)
- scenario: Use a skin with a prototype holding default weights and an own property for the actual joint. The Skin contract says inherited weights count as zero, and skinPath uses Object.entries, but bindRig enumerates the inherited name and can throw for a joint that the skin never uses. remapSkin also copies those inherited weights into own entries, making them active after a path edit.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: for-in enumeration of a record with own-key semantics
- confidence: sure

## A carried animation still re-shows the rig after baking discards its seat contribution
- where: packages/core/src/animation/rig/rigSeat.ts:113 (resetSeat)
- scenario: Start an animation, add a joint so useRigNode carries the old target, and bake during that animation. Bake releases the overrides and clears carried, but the old target's forwarding binding still calls the new binding on every tick. The next tick installs overrides again and marks the baked rig shown even though the old animation no longer contributes to its pose.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: reset discards carry state without disconnecting the forwarding binding
- confidence: sure

## The previous target can drive the current rig again after its carry has settled
- where: packages/core/src/animation/rig/rigSeat.ts:80 (createRigSeat)
- scenario: Keep a target from before a joint was added, let its carried animation finish, then release the current rig. Committing a pose to the old target calls its still-installed forwarding binding, which re-shows the current rig even though its carry was folded away and the old pose no longer contributes.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: carry completion leaves its forwarding binding attached
- confidence: sure

## Stagger setup can strand the waiting holds when the first item fails to start
- where: packages/core/src/animation/staggerSpringPose.ts:66 (staggerSpringPose)
- scenario: Supply from for two items and a to callback that throws on the immediately due first item, such as when its destination was deleted. The stagger cancels its own children and rethrows synchronously, before this wrapper subscribes. The second item's already-installed hold remains active indefinitely and the caller receives no handle.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: waiting holds installed before fallible setup without rollback
- confidence: sure

## Canceling a stagger from a start listener leaves its waiting holds active
- where: packages/core/src/animation/staggerSpringPose.ts:89 (staggerSpringPose)
- scenario: Register an animator watcher that cancels a stagger by id when its first spring starts. With a from pose and a positive delay for later items, the cancellation is published before the wrapper subscribes, so the remaining start poses stay held and the newly registered watcher never sees a terminal event.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: terminal watcher registered after synchronous child startup
- confidence: sure

## The gesture bypass leaves an existing written-target glide competing with the gesture
- where: packages/core/src/animation/wrappers/animateOnSetPose.ts:69 (animateOnSetPose)
- scenario: Wrap a plain pose store that exposes createWrittenPoseTarget. Start a glide, then put the node in gestureScope with skipDuringGesture enabled and drag it. The bypass writes directly to the store but endGlide refuses to cancel because a target exists. The written target overwrites the drag on the next frame with its still-active glide.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: bypass assumes every pose target reacts to external store writes
- confidence: sure

## Spring and tween options can be supplied together even though the tween settings are ignored
- where: packages/core/src/animation/wrappers/animateOnSetPose.ts:10 (AnimateOnSetPoseOptions)
- scenario: Pass ms and easing as common wrapper settings, then add spring for one adapter. The declared options accept both even though the documentation makes them mutually exclusive. The spring branch silently drops the duration and easing, so the caller cannot rely on the compiler to expose the conflicting settings.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: independent optional fields encode mutually exclusive modes
- confidence: sure

## A written target resurrects a deleted node when the store writer assigns its pose
- where: packages/core/src/animation/writtenPoseTarget.ts:53 (createWrittenPoseTarget)
- scenario: Start a tween on a one-value store whose read returns undefined after deletion and whose write assigns its pose, as in writtenPoseTarget.test.tsx. Delete the node mid-flight. The next active frame writes the animated pose back, recreating the node. The rest path also writes a stored committed pose without checking membership.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: target writes without checking whether the node still exists
- confidence: sure

## Lifecycle completion can restore a deleted node's pose into its replacement
- where: packages/core/src/animation/wrappers/animateLifecycle.ts:84 (animateLifecycle.removeNode)
- scenario: Start an exit, then use the underlying scene's undo or other document mutation to remove that node and insert a different node with the same id before the exit ends. The pending exit is keyed solely by id. Its completion restores the old pose by id and then removes the replacement. Reinsertion through the wrapper has a guard, but document mutations bypass it.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: delayed removal tracks an id without tracking node lifetime
- confidence: sure

## Wrapping a class adapter loses its runtime class identity
- where: packages/core/src/animation/wrappers/overlayAdapter.ts:7 (overlayAdapter)
- scenario: Wrap a class adapter and hand the returned value to a consumer that uses instanceof to select the class-specific adapter path. Both wrappers return the original generic type, but the proxy has a plain object's prototype, so the runtime check fails and the consumer takes the wrong path.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: proxy target does not preserve the adapter prototype
- confidence: sure

## Reparenting bound members can make child poses lag behind their bound container
- where: packages/core/src/animation/rig/bindRig.ts:180 (bindRigOn)
- scenario: Bind two sibling nodes with the child-to-be listed first, then move it under the second node in a composing scene. Pose both joints. The stored write still processes the child first, so it rebases against the second node's previous frame or document pose. The parent is then moved, carrying the child away from the world pose calculated for its own joint.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/rig/rigFrames.ts
- size: function
- cause: bind-time depth order used with live parent lookups
- confidence: sure

## Switching to another scene without a rig can bind the previous scene's members into it
- where: packages/core/src/animation/rig/rigNode.ts:260 (useRigNode)
- scenario: Reuse a mounted component when switching from a document with a rig to a document where the requested rig has not been created yet. next is null and held still describes the first document, but useSeatedRig gets the second scene. It throws if any old member id is absent and can override unrelated nodes if those ids exist.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: missing-node fallback is retained across scene and rig identity changes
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

<!-- done: 17 findings, files read: 14 -->
