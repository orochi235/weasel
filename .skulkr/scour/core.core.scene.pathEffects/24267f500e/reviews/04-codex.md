## Committed resize quantization loses the held-side anchor
- where: packages/core/src/core/scene/outputGrid.ts:76 (quantizePass)
- scenario: Use a stored rule that rounds the coordinate of the held edge to the grid, selecting that coordinate with the documented resize anchor. A left-handle preview calls the rule with max, so it rounds the right edge. On release the edit pass calls the rule without max and rounds the left edge. A rectangle whose width is off-grid shifts even when the resize commits the preview pose.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit pass drops resize anchor
- confidence: likely

## Text decoration draws across gaps between disconnected subpaths
- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:61 (ribbonPart)
- scenario: Lay an underlined word across a guide made of two disconnected line segments, with the underline spanning their pen lift. The ribbon samples points on each segment and joins them into one polygon, painting across the empty space. The guide's track exposes the lift so the decoration can end on the first segment and resume on the second.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ribbon sampling ignores track lifts
- confidence: sure

## Fitting mixed-width text can truncate its underline
- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:45 (bandParts)
- scenario: Fit an underlined wide glyph of advance 20 followed by a narrow glyph of advance 6 onto a line of length 16. The gap is -10, so the second glyph's band ends at 16 inside the first band's extent of 20. Joining replaces the existing endpoint with 16 and erases the last four units of the first glyph's underline even though both glyph centers are kept.
- evidence: read
- severity: low
- fix:
- size: line
- cause: merged ribbon endpoint can move backward
- confidence: sure

## Path effect cache misses source layer changes
- where: packages/core/src/core/scene/pathEffects/derive.ts:111 (current)
- scenario: Register a custom effect source reader that selects outline or paint from dep.node.layer, as allowed by DerivedDep. Move the same source node to another layer while keeping its pose, data, path and inherited paint. The effect can reuse the prior outline or paint because its cache remembers the source object's identity and has no layer snapshot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cache omits mutable dependency layer
- confidence: likely

## Settled callback errors escape when no notification is held
- where: packages/core/src/core/scene/notifier.ts:89 (whenSettled)
- scenario: Call whenSettled with a callback that throws, first inside a deferred edit and then outside one. The deferred call logs the error and lets the edit return. The immediate call propagates the exception even though whenSettled promises to log callback errors. The same callback can therefore abort its caller depending on whether the caller happens to be in a batch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: immediate path bypasses callback error handling
- confidence: sure

## Files read

packages/core/src/core/scene/nodeTypes.ts
packages/core/src/core/scene/notifier.ts
packages/core/src/core/scene/opMemory.ts
packages/core/src/core/scene/opTable.ts
packages/core/src/core/scene/outerOps.ts
packages/core/src/core/scene/outputGrid.ts
packages/core/src/core/scene/outsideReads.ts
packages/core/src/core/scene/owned.ts
packages/core/src/core/scene/pathEffects/derive.ts
packages/core/src/core/scene/pathEffects/effects.ts
packages/core/src/core/scene/pathEffects/foundHidden.ts
packages/core/src/core/scene/pathEffects/index.ts
packages/core/src/core/scene/pathEffects/source.ts
packages/core/src/core/scene/pathEffects/textAlong.ts
packages/core/src/core/scene/pathEffects/textAlongBands.ts
packages/core/src/core/scene/pathEffects/tween.ts

<!-- done: 5 findings, files read: 16 -->
