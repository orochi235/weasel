## Switching back to the main span endpoint leaves the alternate endpoint's snap readout visible

- where: packages/core/src/domains/snap/spanSnap.ts:103 (createSpanSnap.end)
- scenario: The insert flow in packages/editing/src/actions/insert/frame.ts calls `end` about the original start, then about a start shifted by a behavior. The alternate session writes last and claims the readout. When a later frame only asks the original session, it returns and applies the current snap, but its writes stay underneath the alternate session's old marks and held state. The readout should follow the endpoint used on that frame.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/snap/outcomeStore.ts
- size: function
- cause: reused sessions retain first-write claim order
- confidence: sure

## Rotation's pixel reach grows along the stretched axis of a nonuniform view

- where: packages/core/src/domains/snap/angle2d.ts:26 (snapAngle)
- scenario: In a view scaled 1× horizontally and 4× vertically, rotate about (0,0) from a press at (100,0). At 3° from the built-in 0° target, the session measures about 5.2 px and snaps with an 8 px reach. The press-radius point moves about 21 screen px vertically when it snaps, so the visible correction exceeds the configured reach.
- evidence: read
- severity: medium
- size: function
- cause: screen radius treated as constant pixels per radian
- confidence: sure

## Ending a writer from its first notification leaves its claim visible

- where: packages/core/src/domains/snap/outcomeStore.ts:57 (createSnapOutcomeStore)
- scenario: A readout subscriber ends the active writer as soon as `store.held()` reports true. On the first write, `claims.claim(next)` synchronously invokes the subscriber before returning its claim, so the writer's `end()` sees null and releases nothing. The held state and marks survive the cancellation.
- evidence: read
- severity: medium
- size: function
- cause: writer ownership assigned after synchronous notification
- confidence: sure

## The snap debugger marks a location the constrained probe cannot land on

- where: packages/core/src/domains/snap/debugCandidates.ts:23 (recordSnapCandidates)
- scenario: With a horizontal input lock through (0,0), put the unsnapped probe at (4,0) and offer the guide y=x within an 8 px reach. The resolver accepts the guide at (0,0), its only intersection with the input line. The debugger colors (2,2) as accepted because it projects onto the unconstrained guide, even though the probe cannot land there.
- evidence: read
- severity: low
- fix: packages/core/src/domains/snap/session2d.ts
- size: function
- cause: debug projection ignores the input subspace
- confidence: sure

## The default rotation source retains the last rotated canvas after unmount

- where: packages/core/src/domains/snap/rotationSource.ts:16 (rotationSnapSource.nodeAngles)
- scenario: Rotate an object in a canvas, end the rotation, then unmount the canvas. The module-level default source in packages/core/src/canvas/deps/snap.ts still holds the scene and the session's rotation reader in its last cache key. The entire scene can stay alive indefinitely if no later canvas queries rotation snapping, even though the session and its canvas are gone.
- evidence: read
- severity: medium
- size: function
- cause: globally owned cache strongly references session data
- confidence: sure

## An invertible small resize frame freezes the box supplied to snap sources

- where: packages/core/src/domains/snap/resizeBox.ts:70 (draggedBox)
- scenario: A caller supplies the documented affine box frame with uniform scale 0.00002, as for a small scaled asset under a zoomed-in view. Its determinant is 4e-10 and it is well-conditioned. A drag of 0.0002 world units moves the probe by 10 local units, but the snap session reports the original box from both `box` and `boxAt` and no moving sides. Box-based spacing consequently gets no resize candidates on that frame.
- evidence: read
- severity: low
- size: function
- cause: absolute determinant cutoff rejects well-conditioned transforms
- confidence: sure

## Equivalent point marks survive deduplication when their fields were constructed in a different order

- where: packages/core/src/domains/snap/marks.ts:11 (distinct)
- scenario: Two sources yield the same anchor mark at (10,20), one with `at: { x: 10, y: 20 }` and the other with `at: { y: 20, x: 10 }`. When both candidates are met, their serialized keys differ and the readout draws the marker and its label twice. The same mark should be drawn once.
- evidence: read
- severity: low
- size: function
- cause: serialization keys depend on property insertion order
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
