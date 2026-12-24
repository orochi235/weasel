## Registered op methods lose their receiver during replay
- where: packages/core/src/core/scene/opTable.ts:97 (run)
- scenario: Register a handler with method syntax whose apply and revert call a helper through this. The initial remembered edit calls handler.apply and succeeds. Undo calls the extracted revert with undefined as this and throws instead of reversing the edit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: detached method invocation
- confidence: sure

## Loading a locked node snaps values that a grid edit leaves alone
- where: packages/core/src/core/scene/outputGrid.ts:107 (quantizedSpecs)
- scenario: Lock an off-grid node, set a grid with a stored rule and save. The grid edit skips the locked node, but construction or load with that same grid runs storedOf on its spec and changes the saved pose or data.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial quantization ignores locks
- confidence: sure

## Layer-sensitive path effect readers keep stale geometry after a layer move
- where: packages/core/src/core/scene/pathEffects/derive.ts:113 (current)
- scenario: Create path effect derivations with a source reader that chooses an outline using dep.node.layer. Move a source from one layer to another without changing its pose or resolved inherited paint. NodeBase documents that derivations see changes to a dependency's layer, but the inner effect cache sees the same mutable node, data, pose, path and paint and returns the previous outline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dependency layer missing from cache key
- confidence: sure

## Applying a roughen effect to a painted tween loses the tween's paint
- where: packages/core/src/core/scene/pathEffects/effects.ts:73 (effectParts)
- scenario: Use a tween between filled shapes as the source of a roughen effect. The tween's own painter draws the fills from its derived parts, but readEffectSource supplies the joined outline with paint taken from the tween node's data, which pathEffectNode initializes with no fill or stroke. Roughen uses that paint for the whole output, so the visibly filled source yields unpainted geometry instead of roughened painted parts. Zigzag and puckerBloat take the same paint path.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/pathEffects/readSource.ts, packages/core/src/core/scene/pathEffects/source.ts
- size: design
- cause: multipart source reduced to node-level paint
- confidence: sure

## Fitting decorated items can erase the end of an earlier decoration
- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:45 (bandParts)
- scenario: Lay two same-paint underlined items with advances 100 and 10 along an open 70-unit path using overflow fit and start alignment. Both centers are on the path at 50 and 65. The negative gap overlaps the ribbons at [0,100] and [60,70]. The join replaces the first ribbon's endpoint with 70 and erases its last 30 units, even though the placement rule keeps the first item and the band renderer extends decoration beyond an open end.
- evidence: read
- severity: low
- fix:
- size: line
- cause: joined ribbon endpoint can move backward
- confidence: sure

## A collapsed tween spine piles count-spaced steps onto one point
- where: packages/core/src/core/scene/pathEffects/tween.ts:87 (tweenParts)
- scenario: Use a zero-width, zero-height spine, such as a path whose anchors have all been dragged together, with a three-step count tween. When measurePath returns a zero-length measure, the tween still places all three steps at distance zero, although tweenParts promises no result for a spine with no length.
- evidence: read
- severity: low
- fix:
- size: line
- cause: measure presence checked without its length
- confidence: sure

## Reentrant scene notifications deliver settled callbacks before later subscribers
- where: packages/core/src/core/scene/notifier.ts:54 (notify)
- scenario: An edit queues an override-change callback through whenSettled. Its first scene subscriber performs a second edit once. The inner notification flushes the outer edit's queued callback while the original subscriber pass still has listeners left, violating the documented subscriber-before-settled ordering.
- evidence: read
- severity: low
- fix:
- size: function
- cause: flush guards edit depth but ignores notification depth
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
