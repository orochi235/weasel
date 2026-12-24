## An overlapping scroll container can block scrolling inside the topmost container
- where: packages/core/src/interactions/actions/defaults/containerScroll.ts:98 (scrollablesAt)
- scenario: Two sibling scroll containers overlap, with the topmost painted child belonging to the first container visited and the other container having empty space at that point. Both viewport boxes hit. The scan retains only the last matching container's ancestry, then pastTop discards it because it does not contain the painted child. The wheel falls through to viewport pan even though the first container can scroll.
- evidence: read
- severity: medium
- size: function
- cause: candidate ancestry chosen before topmost hit filtering
- confidence: sure

## Segment reach changes the size of the anchor exclusion zone
- where: packages/core/src/interactions/actions/defaults/segmentUnder.ts:24 (segmentUnder)
- scenario: Set the Segment reach preference to 32 px and leave the anchor target settings at their defaults. Alt-click directly on a long straight segment 20 px from its endpoint. The segment is within reach and the endpoint is outside its own target, but segmentAt also uses the 32 px tolerance to exclude endpoints, so insertPathAnchor declines the click. The endpoint exclusion should follow the anchor target independently of the segment reach.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts
- size: function
- cause: one tolerance controls two separately configured targets
- confidence: sure

## Slicing a source path can delete an untouched dependent
- where: packages/core/src/interactions/actions/defaults/sliceOps.ts:96 (computeSliceOps)
- scenario: Create a path effect such as Text Along a Path that depends on a visible source, then slice across the source. slicePaths accepts the free source and skips the derived result. The generated delete cascades to the effect, and the inserts only restore the source's new pieces, so the text disappears despite being skipped by the slice. The source should be skipped when its replacement cannot preserve the dependent.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/slice/slicePaths.ts
- size: function
- cause: replacement uses cascading delete without accounting for dependents
- confidence: sure

## Copying a mixed-layer group into a higher layer can fail on its children
- where: packages/core/src/interactions/actions/defaults/copySubtree.ts:29 (copySubtree)
- scenario: A group is on the bottom layer and one of its children is on the middle layer. Copy the group into a container on the top layer through copyOps with rootParent. The root moves to the top layer but the middle-layer child retains its layer. Scene insertion rejects that child below its new parent, so the copy cannot produce the populated group promised by copyOps.
- evidence: read
- severity: medium
- size: design
- cause: layer remapping only matches the source root's layer
- confidence: sure

## Files read

packages/core/src/interactions/actions/defaults/cancelAll.ts
packages/core/src/interactions/actions/defaults/containerScroll.ts
packages/core/src/interactions/actions/defaults/contextMenu.ts
packages/core/src/interactions/actions/defaults/copySubtree.ts
packages/core/src/interactions/actions/defaults/index.ts
packages/core/src/interactions/actions/defaults/lockedReach.ts
packages/core/src/interactions/actions/defaults/nudgeSteps.ts
packages/core/src/interactions/actions/defaults/requiresOperands.ts
packages/core/src/interactions/actions/defaults/segmentUnder.ts
packages/core/src/interactions/actions/defaults/sliceOps.ts

<!-- done: 4 findings, files read: 10 -->
