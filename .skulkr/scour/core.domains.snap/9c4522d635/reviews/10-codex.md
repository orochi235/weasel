## Ending a writer from its first notification leaves its outcome in the store
- where: packages/core/src/domains/snap/outcomeStore.ts:57 (createSnapOutcomeStore)
- scenario: Subscribe a listener that calls the active writer's end when held becomes true, then make its first write with held=true. The claim synchronously notifies before write assigns it to mine. The listener's end sees null, so the writer remains active and held stays true after teardown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first claim notifies before the writer owns its release handle
- confidence: sure

## Switching a span back to its start can leave the alternate endpoint’s marks and held state visible
- where: packages/core/src/domains/snap/spanSnap.ts:102 (createSpanSnap.end)
- scenario: Snap an end about the start, snap about a different point, then call end about the start again. The alternate session claimed the readout later. The resumed session updates its existing claim in place, so the store still shows the alternate result even though end returns the current result. This also hides current marks if the alternate session last published an empty outcome.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inactive endpoint session retains the top readout claim
- confidence: sure

## A stretched view gives rotation the wrong screen reach
- where: packages/core/src/domains/snap/angle2d.ts:26 (snapAngle)
- scenario: With a view scaled 4× horizontally and 1× vertically, press 100 world units to the right of the pivot and rotate 4° off a quarter-turn target at the press angle. At 8px reach, the projected arc back to the target is about 7px. The resolver charges about 28px using the fixed 400px press radius and misses the target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: constant radial screen scale used for angular travel
- confidence: sure

## Shift rotation advertises a target hold with snapping disabled
- where: packages/core/src/domains/snap/angle2d.ts:51 (snapAngle)
- scenario: Rotate with Shift and Ctrl, or Shift on a canvas with snap.enabled=false. The required 15° constraint is the only candidate and still sets the outcome store's held flag. The same store reports false for a constrained point with snapping suspended, and its held flag is documented as indicating a snap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: required input constraint counted as a snap target
- confidence: sure

## An angle source at the Shift landing can lose its mark because reach is measured from the raw angle
- where: packages/core/src/domains/snap/angle2d.ts:37 (snapAngle)
- scenario: At a 100px press radius and 8px reach, drag to 22° while Shift constrains to 15° and a custom angle source offers a labeled 15° target. The result lands exactly on the target, but its source mark is discarded because the 7° from the unconstrained angle costs over 12px. Point snapping measures source reach from where the constraint puts the input.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Shift implemented as a candidate instead of the resolver's constrained input
- confidence: sure

## Shift constrains a zero-area corner resize even when its resize action has no aspect to preserve
- where: packages/core/src/domains/snap/inputSubspace.ts:24 (inputFlat)
- scenario: Corner-resize a horizontal path whose drawn box has zero height, such as an un-stroked line or a canvas excluding stroke from bounds. The resize action's onDiagonal returns null for that box and sends the raw drag. The snap session still projects onto the horizontal diagonal, suppressing the vertical component of the resize even with snapping suspended.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: snap aspect projection skips the resize action's zero-area check
- confidence: sure

## Shift drops the end probes of a zero-area edge resize even when its edge does not spread
- where: packages/core/src/domains/snap/resizeBox.ts:47 (lockedResizeProbes)
- scenario: Drag the top or bottom handle of a horizontal zero-height path box with stroke excluded from bounds. Both ends of the dragged edge still move by the same delta because edgeAspect leaves zero-area boxes alone. Holding Shift replaces those end probes with a midpoint, so a box-role point target near a real edge end can stop snapping.
- evidence: read
- severity: low
- fix:
- size: line
- cause: aspect probe substitution applies where aspect shaping does nothing
- confidence: sure

## The debug overlay can draw an accepted candidate away from its actual landing
- where: packages/core/src/domains/snap/debugCandidates.ts:23 (recordSnapCandidates)
- scenario: Hold the pointer to the x axis, put it at (6, 0), and snap to a guide along x+y=10 at unit zoom. The resolver lands on (10, 0), but the overlay records the accepted candidate at (8, 2), its unconstrained nearest point on the guide.
- evidence: read
- severity: low
- fix: packages/core/src/domains/snap/session2d.ts
- size: function
- cause: debug projection ignores the gesture input subspace
- confidence: sure

## Identical marks can be drawn twice when sources construct their fields in a different order
- where: packages/core/src/domains/snap/marks.ts:11 (distinct)
- scenario: Two sources mark the same met target with the same translucent point glyph and color, one using a literal with color first and the other adding color last. JSON.stringify produces different keys, so the readout draws both marks and darkens the glyph.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mark equality depends on property insertion order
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
<!-- done: 9 findings, files read: 27 -->
