## A subscriber can deliver a settled notice before later scene subscribers run
- where: packages/core/src/core/scene/notifier.ts:112 (createNotifier.whenSettled)
- scenario: During scene notification, the first subscriber installs a pose override. The override calls whenSettled, which immediately emits its own notice because held is zero. Override subscribers run before the remaining scene subscribers have seen the original edit. A nested edit that queues that same notice under a hold waits until the subscriber pass ends.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: immediate delivery ignores an active subscriber pass
- confidence: sure

## A decoration ribbon can start on the wrong subpath at a pen lift
- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:78 (liftsWithin)
- scenario: Lay a 10-unit underlined item starting at the break of a path made of two disjoint 10-unit horizontal segments, using start 0.5 and side path. The break is the ribbon's first distance, so the strict interior check drops it and runPlaceAt starts the ribbon at the first segment's endpoint. Its next sample is on the second segment, so the underline bridges the gap. Its first sample should use the break's departing station.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pen-lift endpoint loses its departing station
- confidence: sure

## Overlapping copies of a multipart repeat paint out of order
- where: packages/core/src/core/scene/pathEffects/effects.ts:152 (effectParts)
- scenario: Repeat a two-part source with a translucent foreground over an opaque background, using count 2 on a spine shorter than the source's width. Both copies stack at the spine's middle. The per-part expansion paints both backgrounds, then both foregrounds, so the translucent foreground composites twice over the top background. Painting each copy in turn gives the same result as painting just the top copy, since its opaque background covers the lower copy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: part-major ordering across whole-shape copies
- confidence: sure

## Initial quantization misses a locked parent with a generated id
- where: packages/core/src/core/scene/outputGrid.ts:110 (quantizedSpecs)
- scenario: Initialize a scene with an output grid, a locked id-less group, and a child whose parent id is the first id returned by the configured generateId. Construction resolves that parent because it adds the group first and lifts locks. The earlier quantization pass indexes the group under a synthetic key, fails to see the child's inherited lock, and snaps the child. The same locked child keeps its stored pose when loaded with an explicit parent id.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/treeEdits.ts, packages/core/src/core/scene/scene.ts
- size: design
- cause: lock checks precede id assignment
- confidence: sure

## A locked node's quantized preview can differ from its committed pose
- where: packages/core/src/core/scene/outputGrid.ts:129 (quantizedPreview)
- scenario: With a grid and a width-rounding rule, preview a width of 3.3 for a node locked by its parent, then commit that width inside scene.unlocked. The preview rounds it to 3, but the commit pass leaves 3.3 stored because it skips locked nodes even during a lifted-lock write. The preview API promises the width the commit will store.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview omits the commit pass's lock check
- confidence: sure

## Equal decoration paints can produce separate ribbons
- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:60 (alike)
- scenario: Lay two adjacent 10-unit items on a curve with full-length bands of equal depth and independently constructed but equal fill and stroke values. The documented EffectBand input allows each item its own paint objects. Identity comparison leaves them as two stroked polygons with a visible crossbar at their join, where equal paint and depth should give one continuous ribbon.
- evidence: read
- severity: low
- fix:
- size: line
- cause: paint identity used for visual equality
- confidence: sure

## Retargeting a path effect strips the node data's class methods
- where: packages/core/src/core/scene/pathEffects/foundHidden.ts:25 (foundHiddenRetargeted)
- scenario: A consumer's typed scene stores effect data in a class instance with a pathEffect field and a method its painter calls. Retarget a tween whose hidden spine was recorded in foundHidden. The retarget spreads the instance into a plain object and stores it as the same data type. The painter's next call to its method throws, although scene data supports class instances.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/fieldEdits.ts
- size: design
- cause: retarget clones arbitrary typed data as a plain record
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

<!-- done: 7 findings, files read: 16 -->
