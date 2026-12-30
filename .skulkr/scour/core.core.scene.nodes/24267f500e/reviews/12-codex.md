## Untracked deletions retain every retired ID while history is live
- where: packages/core/src/core/scene/nodeLineage.ts:162 (unrecorded)
- scenario: Record an add, then continue adding fresh IDs as recorded edits and deleting those nodes with scene.untracked. Even with old entries dropped by the history limit and a steady live node count, vacated grows by one ID per deletion. The recorded adds use fresh IDs, so they never clear it.
- evidence: read
- severity: low
- fix:
- size: design
- cause: strong tombstones survive history eviction
- confidence: sure

## History replay changes an unregistered envelope into a coordinate frame
- where: packages/core/src/core/scene/nodeFnFields.ts:154 (restoreFn)
- scenario: Under RECT_POSE_COMPOSITION, delete a group at x=100 with an inline derivePose and dependsOn set to 'children'. Its child is stored at x=20 in the frame above the group. Save the deleted state and history to JSON, reload, and undo the deletion. The null registry key drops derivePose, so the child appears at x=120. The missing function should leave the group an envelope, as replay already does for an unavailable named function.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: null registry key bypasses the envelope stand-in
- confidence: sure

## Layout growth moves the fallback pose of an omitted envelope
- where: packages/core/src/core/scene/layoutPass.ts:187 (heldOmitted)
- scenario: A layout grows leftward on arrival and leaves an existing empty envelope child out of its result. That child has dependsOn set to 'children' and a derivePose that returns null when empty, so it displays at its stored fallback pose. The resize never rebases that pose, and the envelope moves left with its parent. An omitted child should keep its world pose.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preservation walk skips envelopes' own stored poses
- confidence: sure

## Nested picking composes through envelopes with the documented adapter shape
- where: packages/core/src/core/scene/nestedHit.ts:85 (createNestedHitTester)
- scenario: Adapt a scene through getNode, getNodes, getPose and getParent, using composeRectPose. A root envelope has x=100 and a child stored at world x=20. The hit tester composes through the envelope and checks the child at x=120. The renderer skips the envelope's frame and draws the child at x=20. The adapter omits a frame predicate from its declared interface, even though the pose lookup accepts one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scene frame rules are absent from the hit adapter
- confidence: sure

## Retargeting a container reinterprets its children's stored coordinates
- where: packages/core/src/core/scene/nodeStore.ts:186 (retarget)
- scenario: With translation composition, a group at x=100 derives its pose from an explicit ID list. Its child has local x=20 and appears at x=120. Switch the group's dependency declaration to 'children'. The group now stops defining a frame, but the child's stored pose remains x=20, so the child jumps to world x=20. Retargeting can change the group's derived geometry, but the children's poses need rebasing across the change of frame.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/fieldEdits.ts, packages/core/src/core/scene/kitOps.ts
- size: design
- cause: dependency edits change frame membership without migrating stored poses
- confidence: sure

## Nested content picking intercepts clicks on annotation layers
- where: packages/core/src/core/scene/nestedHit.ts:157 (hitLeaf)
- scenario: Give the tester a scene's render-ordered nodes and layers. Place a measurement mark on a visible annotation layer above a content mark at the same point. Nested picking returns the measurement mark because the gates only check visibility, locks, and page structure. The layer contract says content picking passes through annotations.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the hit scan uses display eligibility for content picks
- confidence: sure

## Files read

packages/core/src/core/scene/layerStack.ts
packages/core/src/core/scene/layerTypes.ts
packages/core/src/core/scene/layoutPass.ts
packages/core/src/core/scene/layoutTypes.ts
packages/core/src/core/scene/layoutWriters.ts
packages/core/src/core/scene/lockGuard.ts
packages/core/src/core/scene/minSize.ts
packages/core/src/core/scene/nestedHit.ts
packages/core/src/core/scene/nodeAsShown.ts
packages/core/src/core/scene/nodeFlags.ts
packages/core/src/core/scene/nodeFnFields.ts
packages/core/src/core/scene/nodeFnTypes.ts
packages/core/src/core/scene/nodeGates.ts
packages/core/src/core/scene/nodeLineage.ts
packages/core/src/core/scene/nodeLod.ts
packages/core/src/core/scene/nodeMemo.ts
packages/core/src/core/scene/nodeStore.ts

<!-- done: 6 findings, files read: 17 -->
