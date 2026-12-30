## Returning to the normal span endpoint can leave the alternate endpoint's marks visible
- where: packages/core/src/domains/snap/spanSnap.ts:102 (end)
- scenario: Insert's frame can first snap about the original start, then call end again about a behavior-adjusted start. The alternate session claims the store above the normal session. If the behavior stops moving the start on the next frame, end returns the normal session's landing, but its write updates the lower claim and the previous alternate endpoint's marks and held state remain visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inactive alternate session keeps its newer claim
- confidence: sure

## A subscriber ending a writer on its first notification strands its claim
- where: packages/core/src/domains/snap/outcomeStore.ts:57 (createSnapOutcomeStore)
- scenario: Subscribe a listener that ends a writer when it first observes a held snap, such as an overlay closing on a landing. The first write synchronously notifies through claims.claim before mine is assigned. The listener's end releases nothing, then write stores the handle and leaves the ended overlay's outcome visible in the store.
- evidence: read
- severity: medium
- fix: packages/registry/src/claims.ts
- size: design
- cause: synchronous notification precedes publication of the claim handle
- confidence: sure

## Rotation snaps to nodes hidden by presentation overrides
- where: packages/core/src/domains/snap/rotationSource.ts:21 (nodeAngles)
- scenario: A second node at 30° is hidden with a documented scene pose override while its stored hidden flag stays false. Rotating near 30° still snaps to that invisible node. Scene.isHidden reads the document flag, and a hidden node skipped by the draw walk has no rung, which drawnAsIn treats as full.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target visibility uses document flags instead of effective presentation
- confidence: sure

## The default rotation source retains the last rotated scene after teardown
- where: packages/core/src/domains/snap/rotationSource.ts:25 (nodeAngles)
- scenario: Rotate a node in a canvas and then unmount the canvas or close its document. The module-level default source in canvas/deps/snap.ts still holds the scene and its scene-bound rotation reader through cached.key. The whole scene remains reachable until another rotation replaces the cache.
- evidence: read
- severity: low
- fix:
- size: function
- cause: process-lived default source strongly retains scene-scoped cache keys
- confidence: sure

## Shift removes valid edge-endpoint probes from a zero-area resize
- where: packages/core/src/domains/snap/resizeBox.ts:47 (lockedResizeProbes)
- scenario: Resize the right edge of a vertical zero-width box with height 40. Without Shift, the dragged endpoints at y=0 and y=40 are offered to box-role sources. With Shift, edgeAspect leaves the height unchanged because the starting box has no area, so both endpoints still move exactly by the drag delta. The session replaces them with a midpoint at y=20 anyway, losing an endpoint snap to a nearby anchor at y=0.
- evidence: read
- severity: low
- fix:
- size: line
- cause: probe substitution assumes the aspect reshape always applies
- confidence: sure

## Resize sources see a frozen box in small but invertible affine frames
- where: packages/core/src/domains/snap/resizeBox.ts:70 (draggedBox)
- scenario: Resize artwork in a uniformly scaled affine frame with scale 0.00001, viewed at a zoom that makes its handles usable. The frame is well-conditioned and the resize action can invert it, but draggedBox compares the determinant 1e-10 with an absolute 1e-9 cutoff, returns the starting box for every delta, and reports no moving sides to equal-spacing sources.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absolute determinant cutoff treats a uniformly small frame as singular
- confidence: sure

## The debug overlay puts accepted candidates away from the actual constrained landing
- where: packages/core/src/domains/snap/debugCandidates.ts:23 (recordSnapCandidates)
- scenario: Shift-lock a point to the diagonal y=x through (0,0), with pointer at (10,10) and a guide at x=12. The snap lands at (12,12), but the overlay draws the accepted guide candidate at (12,10), which the input constraint makes unreachable.
- evidence: read
- severity: low
- fix: packages/core/src/domains/snap/session2d.ts
- size: function
- cause: debug projection ignores the resolved delta and input subspace
- confidence: sure

## The debug overlay omits angle candidates
- where: packages/core/src/domains/snap/session2d.ts:96 (createSession2d)
- scenario: With the snap debug overlay enabled, rotate a shape near 90°. The default source supplies quarter turns and the resolver accepts 90°, but the debug sink gets no candidate records from the angle path, so the overlay cannot show the winning candidate or the alternatives.
- evidence: read
- severity: low
- fix: packages/core/src/domains/snap/angle2d.ts
- size: function
- cause: only the point-resolution path writes debug candidates
- confidence: sure

## Identical marks can survive deduplication when their fields were inserted in a different order
- where: packages/core/src/domains/snap/marks.ts:11 (distinct)
- scenario: Two in-reach sources mark the same guide segment. One constructs the mark with from before to, while the other spreads its endpoints in the opposite property order. Both marks describe the same segment, but JSON.stringify gives them different keys, so the readout paints it twice and darkens the antialiased stroke.
- evidence: read
- severity: low
- fix:
- size: function
- cause: serialization key depends on object property insertion order
- confidence: sure

## Shift suppresses resizing across a collapsed axis even when the editing action has no aspect to enforce
- where: packages/core/src/domains/snap/inputSubspace.ts:25 (inputFlat)
- scenario: Drag a corner of a zero-width, 40-unit-high box to the right while holding Shift. Editing's onDiagonal returns null for a box with no area and passes the raw pointer through, but inputFlat projects the move onto the vertical diagonal. This discards the horizontal drag that would give the box width, even with snapping suspended.
- evidence: read
- severity: low
- fix:
- size: line
- cause: aspect subspace imposes a diagonal on a box without an aspect ratio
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

<!-- done: 10 findings, files read: 27 -->
