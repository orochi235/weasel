## Rotation targets stay stale when the drawn rung record has no generation
- where: packages/core/src/domains/snap/rotationSource.ts:17 (nodeAngles)
- scenario: A host supplies a DrawnRungs record without the optional generation method. During a rotate, the view culls a previously visible node without a scene edit. snapDetail supplies NaN on both frames, and Object.is treats the two values as equal. The gesture still snaps to the culled node's cached angle instead of recomputing visible targets.
- evidence: read
- severity: medium
- size: line
- cause: uncacheable generation sentinel compares equal
- confidence: sure

## A Shift-constrained rotate with zero press radius chooses the previous step
- where: packages/core/src/domains/snap/angle2d.ts:39 (snapAngle)
- scenario: Begin a rotate with the documented default pivot at the press and a 15° constraint. With Shift held and theta at 16°, the candidates are 0°, 15° and 30°. The zero-radius screen mapping gives all three required candidates infinite distance, so the resolver keeps the first, 0°, instead of the nearest, 15°.
- evidence: read
- severity: medium
- size: function
- cause: zero-radius reach rejection also removes required-angle distance ranking
- confidence: sure

## A rejected equal-gap target can still appear in the snap readout
- where: packages/core/src/domains/snap/gather.ts:107 (resolveHolding)
- scenario: An extension source offers an equal-gap snap with a static line mark and a holds predicate like the built-in spacing source. An x guide imposes the same constraint, and a y guide moves the subject out of overlap with the neighbors that defined the gap. The resolver can select the guides as members and return the spacing candidate only in satisfied. Its static mark still draws even though its holds predicate would reject the gap at the final position.
- evidence: read
- severity: low
- size: function
- cause: dependent candidates in satisfied bypass holds validation
- confidence: sure

## Snap diagnostics project candidates from the raw pointer after Shift constrains it
- where: packages/core/src/domains/snap/session2d.ts:85 (createSession2d)
- scenario: During a Shift-constrained horizontal move from (0, 0) to a raw (20, 5), the source sees its probe at (20, 0). For a vertical guide x = 22, the accepted point is (22, 0), but recordSnapCandidates receives the raw delta and plots the accepted guide candidate at (22, 5).
- evidence: read
- severity: low
- size: line
- cause: debug projection uses raw rather than constrained probe position
- confidence: sure

## Replacing a span start leaves the previous end's exact landing available
- where: packages/core/src/domains/snap/spanSnap.ts:64 (createSpanSnap)
- scenario: A host supplies exact landing data, the span snaps an end, and the caller then places a new start with start or carry. Both calls tear down the previous end session. Before the new end snaps, landingAt at the former endpoint still returns the old session's landing. The replacement span has no end landing yet.
- evidence: read
- severity: low
- size: line
- cause: dropping the end session leaves endOut populated
- confidence: sure

## Placing a point clears the active trail's readout
- where: packages/core/src/domains/snap/pointSnap.ts:38 (pointSnap)
- scenario: Call trail with a marked target, then call place against the same dep while the trail remains active. The short placement session overwrites the shared canvas store and its end clears it. The live trail still exists, but its mark and held state disappear before stop or another trail update.
- evidence: read
- severity: low
- size: function
- cause: placement and trail sessions share a store without coordinated teardown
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
