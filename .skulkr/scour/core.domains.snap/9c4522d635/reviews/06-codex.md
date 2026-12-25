## Rotation can keep snapping to a node after a view stops drawing it
- where: packages/core/src/domains/snap/rotationSource.ts:17 (rotationSnapSource)
- scenario: A host supplies a DrawnRungs record with no generation method. A target at 18° is visible on the first drag frame and switches to the none rung on the next, without a scene mutation. Rotation still offers 18° because Object.is treats the NaN cache token from snapDetail as equal across frames.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Unknown draw generation compares equal
- confidence: sure

## Snap readout stroke width is ignored for point glyphs
- where: packages/core/src/domains/snap/readoutLayer.ts:36 (createSnapReadoutLayer)
- scenario: Set readoutStyle.lineWidth to 3 and snap to a target with both a line and a point mark. The line uses 3 px while the point keeps the 1.5 px hardcoded by glyphCommands, despite the readout-wide stroke option.
- evidence: read
- severity: low
- fix: packages/core/src/domains/snap/readoutDraw.ts
- size: function
- cause: Point rendering omits the configured width
- confidence: sure

## Shift rotation at the pivot selects the step below the nearest one
- where: packages/core/src/domains/snap/angle2d.ts:39 (snapAngle)
- scenario: Start the rotate action at the selection center and drag with Shift to an unsnapped angle of 20° from an initial 0°. The press radius is zero, so all required step candidates have infinite measured distance. They tie on order and the first one yielded, 0°, wins over the nearest step, 15°. The public session also reaches this state when pivot is omitted and defaults to press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Zero reach radius also disables distance ranking for required steps
- confidence: sure

## A move snaps using the subject outline hidden by level of detail
- where: packages/core/src/domains/snap/sceneSession2d.ts:50 (createSceneSession2d)
- scenario: Enable pathSnapSource for moves and zoom out until a path is drawn as its box. Press on the box within reach of an invisible outline segment. The default geometry probe comes from that segment through ownGeometryAt, which has no drawn-rung filter. The user can land an invisible part of the dragged path on a visible target instead of landing the press or a point on the drawn geometry.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathSnap/pathSnapSource.ts
- size: function
- cause: Level of detail is passed to targets alone
- confidence: sure

## Starting a new span retains the previous span’s end landing
- where: packages/core/src/domains/snap/spanSnap.ts:69 (createSpanSnap)
- scenario: With a host returning exact landings, snap the end to (5, 6), close the span, and start another span elsewhere with the same helper. Before the new end is placed, landingAt({x: 5, y: 6}) still returns the old end’s landing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Starting a span leaves the prior end outcome in scope
- confidence: sure

## Snap debug markers use the raw pointer under a constraint
- where: packages/core/src/domains/snap/session2d.ts:85 (createSession2d)
- scenario: Hold an axis lock, drag from (0, 0) to (30, 8), and snap to a vertical guide at x=32. The source and resolver use the constrained probe at (30, 0) and land it at (32, 0), but the debug sink shows the accepted candidate at (32, 8) because it projects from the raw drag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Debug projection uses the pre-constraint delta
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
