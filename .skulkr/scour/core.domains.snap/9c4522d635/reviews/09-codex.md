## Ending a writer from its first notification leaves its outcome claimed
- where: packages/core/src/domains/snap/outcomeStore.ts:57 (createSnapOutcomeStore)
- scenario: An overlay subscribes to the store and ends its writer as soon as that writer reports a held snap. The first write calls claims.claim, which notifies synchronously before the return value is assigned to mine. The subscriber's end sees no claim, then write saves the claim after the subscriber has ended it. The ended overlay's marks and held flag remain visible.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/snap/outcomeStore.ts, packages/registry/src/claims.ts
- size: function
- cause: first notification precedes claim ownership assignment
- confidence: sure

## A temporary span origin can mask subsequent snaps about the original start
- where: packages/core/src/domains/snap/spanSnap.ts:102 (createSpanSnap.end)
- scenario: Snap the end about the start, then call end with another origin and get a different mark or no snap. Call end about the start again, for example when an insert behavior that shifted the start on the previous frame stops doing so. The original session resolves the endpoint correctly but its writer stays below the newer temporary session, so the readout and store.held() still show the temporary result.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/snap/spanSnap.ts, packages/core/src/domains/snap/outcomeStore.ts
- size: design
- cause: two retained endpoint sessions share a first-write-ordered store
- confidence: sure

## Hold filtering can discard a valid snap in favor of one that fails even by itself
- where: packages/core/src/domains/snap/gather.ts:132 (farthestAlone)
- scenario: A move at delta (0, 0) has two target-line candidates within the usual 8 px reach. One pins x to 1 and holds only if y is at least 4. The other pins y to 2 and holds only if x is below 0.5. The combined result (1, 2) breaks both. The candidate pinning y holds on its own at (0, 2), but is dropped first because it moves farther. The closer candidate then fails at (1, 0), leaving no snap. When ranking the candidates alone, the closer one should count as unable to meet its own target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: standalone ranking checks membership without checking holds
- confidence: sure

## Shift prevents a zero-height resize box from gaining height
- where: packages/core/src/domains/snap/inputSubspace.ts:25 (inputFlat)
- scenario: Resize a stroke-free horizontal line or another zero-height subject from a corner with Shift held. The resize action's onDiagonal returns null for a box with no area and passes the free pointer through. The snap session then constrains the delta to the horizontal diagonal anyway, discarding its vertical component and preventing the subject from gaining height. This also happens with snapping suspended.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/snap/inputSubspace.ts, packages/core/src/domains/snap/session2d.ts
- size: function
- cause: snap aspect eligibility differs from resize aspect eligibility
- confidence: sure

## Small invertible resize frames report a stationary box to snap sources
- where: packages/core/src/domains/snap/resizeBox.ts:70 (draggedBox)
- scenario: Resize a shape in a frame uniformly scaled by 0.00001, for example artwork with large local coordinates scaled down to a normal visible size. The matrix is well-conditioned, so the action maps the world drag into local space and moves the box. The snap calculation sees determinant 1e-10 and substitutes a zero local drag. A spacing source receives the press box and no moving sides, so it cannot snap the actual moving extent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absolute determinant cutoff disagrees with the action's affine inverse
- confidence: sure

## Debug dots can mark a point the snap never reaches
- where: packages/core/src/domains/snap/debugCandidates.ts:23 (recordSnapCandidates)
- scenario: On a view scaled by (4, 1), snap a pointer at (2, 0) to a diagonal target line y = x. The resolver minimizes displacement in pixels and lands near (1.88, 1.88). The debug sink instead records the unscaled nearest point (1, 1) as accepted. The accepted dot should show where the probe landed.
- evidence: read
- severity: low
- fix: packages/core/src/domains/snap/session2d.ts
- size: function
- cause: debug renderer projects in world distance independently of the resolver
- confidence: sure

## Finishing a point placement erases the debug candidates of a live trail
- where: packages/core/src/domains/snap/session2d.ts:99 (createSession2d.end)
- scenario: While pointSnap.trail is visibly snapped, call pointSnap.place with the same dep. The placement claims the outcome temporarily, then its end restores the trail's marks and held flag. Both sessions share the canvas debug sink, and the placement has overwritten and then cleared the records, so the restored trail shows no debug candidates until another trail frame.
- evidence: read
- severity: low
- fix: packages/core/src/domains/snap/session2d.ts, packages/core/src/domains/snap/debugCandidates.ts, packages/core/src/canvas/deps/snap.ts
- size: design
- cause: session debug records share an unowned slot
- confidence: sure

## Files read

packages/core/src/domains/snap/angle2d.ts
packages/core/src/domains/snap/debugCandidates.ts
packages/core/src/domains/snap/detail.ts
packages/core/src/domains/snap/gather.ts
packages/core/src/domains/snap/inputSubspace.ts
packages/core/src/domains/snap/lazySession.ts
packages/core/src/domains/snap/marks.ts
packages/core/src/domains/snap/outcomeStore.ts
packages/core/src/domains/snap/pointSnap.ts
packages/core/src/domains/snap/pointerSession.ts
packages/core/src/domains/snap/probes2d.ts
packages/core/src/domains/snap/reach.ts
packages/core/src/domains/snap/readoutDep.ts
packages/core/src/domains/snap/readoutDraw.ts
packages/core/src/domains/snap/readoutLayer.ts
packages/core/src/domains/snap/registry.ts
packages/core/src/domains/snap/resizeBox.ts
packages/core/src/domains/snap/roles.ts
packages/core/src/domains/snap/rotationSource.ts
packages/core/src/domains/snap/sceneReads.ts
packages/core/src/domains/snap/sceneSession2d.ts
packages/core/src/domains/snap/screen.ts
packages/core/src/domains/snap/session2d.ts
packages/core/src/domains/snap/spanSnap.ts
packages/core/src/domains/snap/stepAngles.ts
packages/core/src/domains/snap/testing/sessionDep.ts
packages/core/src/domains/snap/types.ts

<!-- done: 7 findings, files read: 27 -->
