## Regrabbing one rider records another writer's pose as part of the flick
- where: packages/core/src/animation/behaviors/coastOnTargets.ts:174 (coastOnTargets)
- scenario: Flick two nodes, then edit one rider's stored pose and start a new drag on the other before the next animation tick. Stopping the coast refreshes both riders' ownership baselines unconditionally. The edited node is included in the flick's undo record, although it should have been left to the other writer.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: stop overwrites the ownership baseline before checking it
- confidence: sure

## A fast move after a sparse pointer sample produces no coast
- where: packages/core/src/animation/behaviors/momentum.ts:128 (momentum)
- scenario: Release immediately after a fast pointer move delivered 90 ms after the preceding move under load. With the default 80 ms window, the search selects the newest sample as both endpoints and returns at zero elapsed time, even though two recent delivered positions establish a speed above the threshold.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: velocity window can select the last sample as its own predecessor
- confidence: likely

## Direct-write coasts record history after the document already holds the final pose
- where: packages/core/src/animation/behaviors/coastByWrite.ts:116 (commitFlick)
- scenario: Use a document-backed move adapter with setPose and applyOps but no previewPoses or usable pose target. The coast writes its final pose with setPose, then sends a transform to that same pose. When applyOps records the observed document change, as the scene does, there is no transform back to the press pose. The target-based coast explicitly restores the origin before recording for this reason.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: history is recorded after the direct document writes
- confidence: sure

## Finished data targets stay cached after their nodes are deleted
- where: packages/core/src/animation/dataTarget.ts:119 (sceneDataTarget)
- scenario: In one long-lived scene, repeatedly insert a node with a fresh ID, animate its opacity to completion, then delete it. At completion the node still exists, so rest retains its target. Deletion has no cleanup path unless a caller later requests that missing ID. The per-scene map holds every deleted node's target, lens, and last value for the life of the scene.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene scene lifecycle, packages/core/src/animation/dataTarget.ts
- size: design
- cause: cache eviction depends on target activity after deletion
- confidence: sure

## The clip binder cannot resolve data field aliases that contain dots
- where: packages/core/src/animation/clipTargets.ts:34 (sceneClipTargets)
- scenario: Register a numeric opacity lens under the alias 'style.opacity' and bind a track named 'data:box.style.opacity'. The binder looks for the alias 'opacity' on node 'box.style', so the supplied lens is ignored or the track binds to a different node when both aliases exist. The options accept arbitrary string aliases while the address parser reserves dots in that part of the name.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: field alias grammar is absent from the options contract
- confidence: sure

## A non-rectangle path pose can omit its required descriptor
- where: packages/core/src/animation/pathMotion.ts:50 (pathMotion)
- scenario: A kernel3d consumer can call pathMotion<Pose3>(path) and pass a Pose3 to at. This typechecks and promises a Pose3 result, but rectangle placement reads x, y, width and height from the Pose3 and uses those missing fields in its translation. The rectangle overload should require a rectangle-compatible pose, with custom poses requiring a descriptor.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: generic default descriptor is cast to every pose type
- confidence: sure

## Files read

packages/core/src/animation/behaviors/coast.ts
packages/core/src/animation/behaviors/coastByWrite.ts
packages/core/src/animation/behaviors/coastOnTargets.ts
packages/core/src/animation/behaviors/momentum.ts
packages/core/src/animation/clipTargets.ts
packages/core/src/animation/dataTarget.ts
packages/core/src/animation/departures.ts
packages/core/src/animation/index.ts
packages/core/src/animation/motionMs.ts
packages/core/src/animation/pathMotion.ts

<!-- done: 6 findings, files read: 10 -->
