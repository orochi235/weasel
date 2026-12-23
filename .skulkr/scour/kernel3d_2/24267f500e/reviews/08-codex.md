## Publishing an intermediate camera discards a newer pending camera
- where: packages/kernel3d/src/createCameraDep.ts:40 (createCameraDep)
- scenario: A deferred host initially publishes A. Two wheel samples set B and then C before the viewport updates. If the host publishes B while C is still pending, get() clears C and a third sample builds on B, losing one increment. The camera dep should keep accumulating from the latest pending write until it is published or superseded externally.
- evidence: read
- severity: medium
- size: function
- cause: any viewport identity change is treated as acknowledgment of the latest write
- confidence: sure

## A drag loses its last valid camera if the pane collapses after its first frame
- where: packages/kernel3d/src/deps.ts:51 (createCastableViewportReader)
- scenario: Move a mark in one pointer update, collapse its pane to zero width, then move again. The move action computes the first pose before publishing its override, so the last castable viewport was saved with no held IDs. The next frame rejects that viewport and returns the starting pose, snapping the mark back even though its preview is already in flight.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/deps.ts, packages/editing/src/actions/move/action.ts
- size: design
- cause: scene override presence is used as gesture identity before the first preview exists
- confidence: sure

## A node factory can typecheck without the scene it requires
- where: packages/kernel3d/src/insert.ts:77 (InsertOptions)
- scenario: Switch a viewport-only insert from a host-owned mint callback to the node callback that lets the dep commit and undo the insert. Keeping the existing world still typechecks, but createInsert3dDep throws immediately. The node branch should require world.scene in its type while the mint branch continues to accept a viewport-only world.
- evidence: read
- severity: low
- size: design
- cause: optional scene on the common part of both option variants
- confidence: sure

## Opaque spans can seed and lose the stencil bit reserved for translucent coverage
- where: packages/kernel3d/src/lines/cover.ts:95 (drawLineSpans)
- scenario: In a host framebuffer with bit 0 clear on entry, leave the stencil test enabled with an opaque depth-pass operation of REPLACE and reference 1, then draw an opaque line followed by a crossing translucent one. The opaque span writes bit 0 under the host state. The translucent span clears it at the intersection and the pass leaves it set on the rest of the opaque line. The scratch bit should stay clear between spans and on return when clear on entry.
- evidence: read
- severity: medium
- size: function
- cause: opaque spans inherit the host write mask for the coverage bit
- confidence: sure

## A zero-width arrowhead erases the line it caps
- where: packages/kernel3d/src/lines/head.ts:78 (layoutLine)
- scenario: Supply a 4 px shaft and a custom head with lenRatio 8, maxShare 0.5, and aspect 0, a value included in the head-shape property-test generator. On a 100 px run the head has length 16 but zero area, and its zero width also reduces the shaft width to zero. A non-drawable head should leave the shaft running to the tip at its supplied width.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/lines/head.ts, packages/kernel3d/src/lines/pass.glsl.ts
- size: function
- cause: the no-head fallback checks length only
- confidence: sure

## A rotated nested container lets descendants escape a flattened ancestor
- where: packages/kernel3d/src/composePose3.ts:38 (POSE3_COMPOSITION.compose)
- scenario: Set a root container's scale to (0, 1, 1), put a child container at its origin with a 90-degree Z rotation and unit scale, and place a mark under that child at local (0, 1, 0). The scene's root-down fold turns the child into a rotated frame with scale (0, 1, 1), then places the mark at world (-1, 0, 0). The mark's origin should stay on the root's collapsed x=0 plane. Keeping the child's own shape axes as an approximation does not require losing the ancestor's positional flattening.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/composePose3.ts, packages/core/src/core/scene/composeFrame.ts
- size: design
- cause: the fold represents the ancestor's collapsed axis in the rotated child's axes
- confidence: sure

## Files read

packages/kernel3d/src/composePose3.ts
packages/kernel3d/src/createCameraDep.ts
packages/kernel3d/src/deps.ts
packages/kernel3d/src/ground.ts
packages/kernel3d/src/icons.gen.ts
packages/kernel3d/src/icons.table.ts
packages/kernel3d/src/index.ts
packages/kernel3d/src/insert.ts
packages/kernel3d/src/kitSettings.ts
packages/kernel3d/src/lines/cover.ts
packages/kernel3d/src/lines/head.ts

<!-- done: 6 findings, files read: 11 -->
