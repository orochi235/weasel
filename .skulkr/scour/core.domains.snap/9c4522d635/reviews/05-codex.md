## Rotation target cache reuses stale visibility when the draw record has no generation
- where: packages/core/src/domains/snap/rotationSource.ts:17 (nodeAngles)
- scenario: A host supplies a live drawn-rung record without a generation callback. Rotate near a neighboring node's angle, then zoom until the node is no longer drawn without changing the scene. The cached rotation remains a target because the missing-generation sentinel from snapDetail is NaN and Object.is considers it equal to itself. The target should disappear.
- evidence: read
- severity: medium
- size: line
- cause: unknown generation treated as cache hit
- confidence: sure

## A rotation pressed at its pivot takes the wrong Shift step
- where: packages/core/src/domains/snap/angle2d.ts:40 (snapAngle)
- scenario: Use a rotate session with its press at the pivot, a 15° Shift step and no explicit angular reach. At 22°, the step candidates are 0°, 15° and 30°. The NaN screen projection gives all three required targets the same infinite cost, so the first wins at 0° instead of the nearest at 15°. A zero radius should rule out optional pixel snaps while still ranking required angles by angular distance.
- evidence: read
- severity: medium
- size: function
- cause: zero radius also disables required-target ranking
- confidence: sure

## Debug marks for constrained drags use the raw pointer displacement
- where: packages/core/src/domains/snap/session2d.ts:85 (createSession2d)
- scenario: Lock a point drag horizontally through the press and move to (40, 4) relative to it. A source offers a vertical guide through x=42. The guide is gathered and resolved from the projected probe at (40, 0), but the candidate overlay projects (40, 4) onto that guide and marks (42, 4) as accepted. The accepted location is (42, 0).
- evidence: read
- severity: low
- size: line
- cause: debug projection starts before the input constraint
- confidence: sure

## Standalone resize sessions never offer a probe to their sources
- where: packages/core/src/domains/snap/pointerSession.ts:31 (createPointerSnapSession)
- scenario: A standalone host starts a resize with a box and a right-edge handle and supplies a pointer-role guide source for resize. Dragging the edge within reach of the guide cannot snap, since the constructor computes a resize subject but supplies an empty probe list. The dragged midpoint and corners are available from the supplied box and handle.
- evidence: read
- severity: medium
- size: function
- cause: probe construction limited to point gestures
- confidence: sure

## Moving a span's anchor can leave exact landing data for an invalidated end
- where: packages/core/src/domains/snap/spanSnap.ts:64 (drop)
- scenario: A host supplies an exact landing B for the end of a span. Call anchor with B as the new start, for example after a behavior shapes the start, then snap the end to C. The start's old landing is cleared, but when queried before the new end snaps, landingAt(B) still returns the closed end session's payload even though B was supplied externally. A new start or anchor should discard end landing data from the old session.
- evidence: read
- severity: low
- size: line
- cause: invalidating the end session retains its outcome
- confidence: sure

## Rejected dependent targets can still draw as satisfied
- where: packages/core/src/domains/snap/gather.ts:107 (resolveHolding)
- scenario: A fixed guide and a dependent equal-gap candidate offer the same vertical locus, with the guide ordered first. A horizontal snap moves the subject away from the neighbor defining the gap. The guide and horizontal snap win, and the equal-gap candidate remains geometrically satisfied but its holds predicate is false. Since only winning members are checked, the readout can still draw the invalid gap.
- evidence: read
- severity: medium
- size: function
- cause: satisfied nonmembers bypass their holds predicate
- confidence: sure

## A move can snap from an outline hidden by level of detail
- where: packages/core/src/domains/snap/sceneSession2d.ts:49 (createSceneSession2d)
- scenario: Move a container drawn as one box with path snapping enabled for moves. A descendant's hidden path runs near the press. The default geometry probe searches the whole subtree without the current view's drawn-rung filter, so alignment can snap from that invisible outline. Path targets already honor the asking view's drawn rungs.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathSnap/pathSnapSource.ts
- size: function
- cause: drawn-rung filter omitted from subject outline query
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
