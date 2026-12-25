## Rotation targets go stale when a draw record has no generation
- where: packages/core/src/domains/snap/rotationSource.ts:17 (nodeAngles)
- scenario: A host supplies a DrawnRungs record with rungOf and skips and no generation. During a rotate, zoom changes a nearby 33° node from full to none without changing the scene. The next angle frame can still snap to 33° even though the target is no longer drawn.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/snap/detail.ts
- size: line
- cause: Object.is treats the NaN cache-miss sentinel as equal to itself
- confidence: sure

## Debug markers project from the unconstrained pointer
- where: packages/core/src/domains/snap/session2d.ts:85 (createSession2d)
- scenario: Shift holds a drag from (0,0) to (100,30) along x. A vertical guide at x=102 can snap the point to (102,0), but its accepted debug marker is plotted at (102,30). Both candidate collection and reach measurement start from the constrained point at (100,0).
- evidence: read
- severity: low
- fix:
- size: line
- cause: debug projection receives raw delta instead of constrained delta
- confidence: sure

## Shift-resizing an edge offers snap targets for the wrong box
- where: packages/core/src/domains/snap/resizeBox.ts:59 (movedBox)
- scenario: Shift-drag the right edge of an axis-aligned 100×50 box right by 20. The resize action scales the height to 60 about its center, but the snap session offers a 120×50 box and leaves the top and bottom out of the moving sides. Box probes for the moved edge's corners are also 5 units off. Alignment and spacing sources consequently miss targets on the actual growing edges or snap to a corner the preview never reaches.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/snap/session2d.ts, packages/core/src/domains/snap/types.ts, packages/editing/src/actions/resize/aspect.ts
- size: design
- cause: snap geometry models only the pointer-driven axis
- confidence: sure

## A required rotate source can override Shift's angle constraint
- where: packages/core/src/domains/snap/angle2d.ts:67 (collectAngles)
- scenario: Set a 15° Shift step and register a rotate source that requires 20°. At an unsnapped 20° with Shift held, the resolver prefers the exact 20° target over the 15° step. A required candidate makes the resolver select at least one required target, so marking the step and source that way does not enforce the step.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mandatory input steps and source targets share one disjunctive constraint
- confidence: sure

## A new span can expose its previous end's landing
- where: packages/core/src/domains/snap/spanSnap.ts:69 (place)
- scenario: Start a span and snap its end at (5,6) with an exact host landing. Start again at (5,6) with snapping suspended so the new start has no landing. Before the new end snaps, landingAt({x:5,y:6}) returns the previous span's host landing through endOut, even though the new span has no landing there.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a new start keeps the previous end outcome
- confidence: sure

## The outcome store notifies with mismatched marks and held state
- where: packages/core/src/domains/snap/session2d.ts:89 (createSession2d)
- scenario: A store subscriber reads marks and held when a point first snaps to a marked target. The first notification exposes the new mark with held still false. Teardown similarly notifies that marks are empty while held is still true. A subscriber that records or reacts to each notification sees states that never occurred in the gesture.
- evidence: read
- severity: low
- fix: packages/core/src/domains/snap/outcomeStore.ts, packages/core/src/domains/snap/angle2d.ts
- size: design
- cause: the two fields of one outcome publish independently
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
