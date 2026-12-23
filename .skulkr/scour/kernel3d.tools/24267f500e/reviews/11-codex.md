## Parallel-plane filtering drops required snap candidates
- where: packages/kernel3d/src/snap/session3d.ts:229 (candidatesOf)
- scenario: A custom 3D source offers a required horizontal plane for a pointer inserting on the ground, with a mark to show contact. The ground input lies in that plane. The resolver explicitly allows a required candidate to join without reducing the available dimensions, but the session discards it before resolution, so the candidate cannot hold or display its mark.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: parallel filter ignores required flag
- confidence: sure

## Snap exclusions survive replacement of a view's LOD record
- where: packages/kernel3d/src/snap/session3d.ts:202 (offeringOf)
- scenario: A session queries a view whose first LOD walk folds group A. The host replaces its LOD state and the replacement's first walk folds group B. Both records have generation 1, so the next snap query still excludes A and its children, still offers B's children, and reports drawn rungs from the old record. Picking reads the replacement record.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cache key omits LOD record identity
- confidence: sure

## Orbit undoes an external reset to an earlier camera from the same drag
- where: packages/kernel3d/src/tools.ts:65 (cameraStepper)
- scenario: With a synchronous camera dep, save the camera object after one orbit move, then move farther. While the drag is still active, restore the saved camera through the dep, for example by invoking Home after setting that camera as home. The next move treats the earlier object as an outstanding write and resumes the original orbit trajectory. It should apply only the new pointer motion to the restored camera.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: old writes take precedence over acknowledged latest write
- confidence: sure

## A deferred camera dep can accumulate every write during a long drag
- where: packages/kernel3d/src/tools.ts:76 (cameraStepper)
- scenario: A controlled host defers committing camera state until an outstanding render or host update completes and continues returning the same committed camera from get. Every pointer move enqueues a camera object in written. A prolonged drag through a stalled update retains the whole history, although a coalescing host can only commit its latest pending camera.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/cameraDep.ts
- size: design
- cause: unbounded history used to recognize deferred acknowledgments
- confidence: sure

## A point gesture cannot start snapping after crossing the ground horizon
- where: packages/kernel3d/src/snap/session3d.ts:82 (createSession3d)
- scenario: In a low-angle view with the ground horizon inside the pane, begin a point session with the press just above the horizon, then move the pointer below it near a grid intersection. The current ray reaches the ground, but every frame still requires the press ray to reach it. The pointer passes through unsnapped even though the same current point snaps when used as the press. The same failure occurs if the camera moves the horizon past the old press while the current pointer stays over the ground.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: current point resolution requires a successful cast at the original press
- confidence: sure

## Files read

packages/kernel3d/src/snap/session3d.ts
packages/kernel3d/src/snap/sources.ts
packages/kernel3d/src/testScene.ts
packages/kernel3d/src/toolSets.ts
packages/kernel3d/src/tools.ts
packages/kernel3d/src/world.ts

<!-- done: 5 findings, files read: 6 -->
