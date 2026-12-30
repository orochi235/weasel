## Ending a writer from its first notification leaves its outcome claimed
- where: packages/core/src/domains/snap/outcomeStore.ts:57 (createSnapOutcomeStore)
- scenario: An overlay subscribes to the store and ends its writer when a snap first becomes held. The claim synchronously notifies before the assignment to mine, so end sees no claim. The released overlay's marks and held state remain visible after the write returns.
- evidence: read
- severity: medium
- size: function
- cause: first notification precedes publishing the claim handle
- confidence: sure

## A temporary span end can hide all later marks from the regular end
- where: packages/core/src/domains/snap/spanSnap.ts:102 (createSpanSnap.end)
- scenario: Snap an end about the start, then about a different point using about, then about the start again. The temporary session's newer claim stays above the regular session in the outcome store, so the regular end returns its new point while the readout and held state still show the temporary outcome. Insert's resizeFrame uses this sequence when a behavior moves the start on one frame and stops moving it on the next.
- evidence: read
- severity: medium
- size: function
- cause: cached leg sessions keep their original claim priority
- confidence: sure

## A failed pair can discard a snap that would still hold on its own
- where: packages/core/src/domains/snap/gather.ts:131 (farthestAlone)
- scenario: Two line candidates move an unconstrained box from (0, 0) to x=5 and y=2. The x offer remains valid when y=0, while the y offer fails its final box check both alone and with x=5. At (5, 2) both holds checks fail. The retry drops x first because its bare resolver correction is larger, then drops y and loses both. It should discard the offer that cannot hold alone first, preserving x=5.
- evidence: read
- severity: medium
- size: function
- cause: the retry ranks solo resolver membership without evaluating solo holds
- confidence: sure

## Aspect-locked edge snapping reports a single side rate at the flip
- where: packages/core/src/domains/snap/resizeBox.ts:142 (rateStep)
- scenario: Drag the right edge of a 100 by 50 box onto its pinned left edge with Shift held. At zero width, the height is proportional to the absolute width, so moving either way expands it. No nonzero unit step has the current sign of zero. The fallback positive sample reports linear y-side rates that predict the opposite y motion for a negative correction. Spacing can consequently miss an offer on the other branch or generate one the final box cannot meet. A side with no single rate at the kink should be omitted from the linear offers.
- evidence: read
- severity: low
- size: function
- cause: one-sided derivative used where the extent has two branches
- confidence: sure

## Identical marks can be drawn twice when sources construct them in different property order
- where: packages/core/src/domains/snap/marks.ts:11 (distinct)
- scenario: Two sources meeting the same anchor return point marks with the same coordinates, glyph and color, but construct the first point with x then y and the second with y then x. JSON.stringify produces different keys, so the readout draws both copies of the glyph and its label. The mark collector promises one copy when several candidates meet the same mark.
- evidence: read
- severity: low
- size: function
- cause: serialization keys depend on property insertion order
- confidence: sure

## An end positioned at the start can inherit the start's exact host landing
- where: packages/core/src/domains/snap/spanSnap.ts:115 (createSpanSnap.landingAt)
- scenario: A host returns the same projected point for the start and end but supplies distinct exact landings, such as two 3D positions on one camera ray. The coordinate-only lookup always returns the start landing for both ends. An insert asking for each endpoint's landing can therefore commit the end at the start's exact world position.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/frame.ts, packages/editing/src/actions/insert/session.ts
- size: design
- cause: endpoint identity is discarded when exact host landings are looked up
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

<!-- done: 6 findings, files read: 27 -->
