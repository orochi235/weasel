## Rotation targets reuse stale visibility when the drawn record has no generation
- where: packages/core/src/domains/snap/rotationSource.ts:17 (nodeAngles)
- scenario: A rotate session reads a DrawnRungs implementation without generation. During the drag a zoom change hides a node previously drawn at an angle of 35°. snapDetail supplies NaN on both frames and Object.is considers the keys equal, so the hidden node can still snap the rotation. The next query should use the current drawn rungs.
- evidence: read
- severity: medium
- size: line
- cause: NaN sentinel compared with Object.is
- confidence: sure

## A rotation pressed at its pivot chooses the previous Shift step
- where: packages/core/src/domains/snap/angle2d.ts:40 (snapAngle)
- scenario: Begin an angle session with the documented default pivot (the press point) and a 15° constraint. At 14° with Shift, the required 0°, 15° and 30° candidates all measure Infinity because the screen projection returns NaN. They also share the same order, so the first candidate wins and the result is 0° instead of the nearest step, 15°.
- evidence: read
- severity: medium
- size: function
- cause: zero radius erases required-candidate distance
- confidence: sure

## A required angle source can override the Shift constraint
- where: packages/core/src/domains/snap/angle2d.ts:95 (collectAngles)
- scenario: A custom rotate source yields 40° with required true. With a 15° Shift constraint and the pointer at 40°, the 40° candidate beats the 45° step because the resolver needs only one required member and ranks 40° closer. The rotate should stay on its Shift step.
- evidence: read
- severity: medium
- size: function
- cause: input constraint and source targets share one required group
- confidence: sure

## Snap debugging projects candidates from the raw pointer during constrained motion
- where: packages/core/src/domains/snap/session2d.ts:85 (createSession2d)
- scenario: Shift constrains a point drag at (10, 2) to (10, 0). A vertical guide at x=12 is offered against (10, 0), but the debug record projects the raw point and reports (12, 2), even marking it accepted when the point actually lands at (12, 0).
- evidence: read
- severity: low
- size: line
- cause: raw delta passed to debug projection
- confidence: sure

## Replacing a span start leaves the previous end landing available
- where: packages/core/src/domains/snap/spanSnap.ts:64 (drop)
- scenario: A host returns an exact landing for an end at P. The caller reanchors the span or places a new start at P without landing metadata. The old end session is closed, but landingAt(P) still returns its exact landing. An insert consumer can consequently associate metadata from a discarded end with the newly positioned start.
- evidence: read
- severity: low
- size: line
- cause: stale end outcome survives session teardown
- confidence: sure

## A geometry source's wider reach is ignored when placing the move probe
- where: packages/core/src/domains/snap/sceneSession2d.ts:49 (createSceneSession2d)
- scenario: A move source takes the geometry role and overrides the canvas's 8px reach with 20px. A press 12px inside a filled shape has an outline point within the source's reach, but ownGeometryAt is called with the canvas's 8px and misses it. buildProbes falls back to the press, so dragging the outline within range of a target can snap the interior press point to the target instead.
- evidence: read
- severity: medium
- size: function
- cause: probe search uses canvas reach for all geometry sources
- confidence: likely

## A rejected geometric match can still draw its mark
- where: packages/core/src/domains/snap/gather.ts:106 (resolveHolding)
- scenario: A move source offers an x-alignment with a mark and a holds check requiring overlap on y. Another source offers the same x-alignment without that condition. A y target moves the box out of overlap. If the unconditional candidate supplies the x member, the conditional one is never checked, yet it remains geometrically satisfied and its mark draws. The mark should disappear when the overlap condition fails.
- evidence: read
- severity: low
- size: function
- cause: holds checks apply to members but skip other satisfied candidates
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
