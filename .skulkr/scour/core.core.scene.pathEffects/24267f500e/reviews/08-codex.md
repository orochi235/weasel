## Snapshot copies drop symbol-keyed data
- where: packages/core/src/core/scene/owned.ts:54 (detachIn)
- scenario: A scene with generic node data `{ [metadata]: { label: 'Draft' } }` using a symbol key gets a detached snapshot with no metadata field, although the snapshot retains the original data type and promises to copy plain objects.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/owned.ts
- size: function
- cause: string-only key traversal
- confidence: sure

## An override notice can interrupt delivery of a scene change
- where: packages/core/src/core/scene/notifier.ts:112 (whenSettled)
- scenario: The first scene subscriber sets a pose override in response to a scene change. The override listeners run synchronously before the next scene subscriber sees the change, even though an in-progress subscriber pass should finish before its settled notices.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/notifier.ts
- size: line
- cause: immediate path ignores active emission
- confidence: sure

## A decoration ribbon starting at a pen lift bridges the gap
- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:79 (liftsWithin)
- scenario: Lay two 10-unit items on `M0 0 L10 0 M20 0 L30 0`, with an underline on only the second item. Its ribbon starts exactly at the lift, where default sampling gives the first stroke's endpoint at x=10. The next sample is on the second stroke, drawing through the gap where the underline should start at x=20.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/pathEffects/textAlongBands.ts
- size: function
- cause: endpoint lift excluded from one-sided sampling
- confidence: sure

## Repeating a multipart shape interleaves the paint of overlapping copies
- where: packages/core/src/core/scene/pathEffects/effects.ts:152 (effectParts)
- scenario: Repeat a multipart shape with a base and an accent over it, spacing the copies closer than the shape's width. All bases paint before any accents, so an earlier copy's accent can cover the later copy's base. Each copy should paint its base then its accent, preserving the source's paint order per copy.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/pathEffects/effects.ts
- size: function
- cause: repeat results emitted in part-major order
- confidence: sure

## Quantization cannot clear data to undefined
- where: packages/core/src/core/scene/outputGrid.ts:56 (applied)
- scenario: In a scene whose data type is `{ dotOffset: number } | undefined`, a rule rounds the offset and explicitly returns `{ data: undefined }` when it rounds to zero, since an absent payload represents the default. The old off-grid value survives on both commit and load because the explicit replacement is read as an omitted field.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/outputGrid.ts
- size: line
- cause: property value used to test presence
- confidence: sure

## Saved removals missing their attachment list are accepted and then block undo
- where: packages/core/src/core/scene/opTable.ts:159 (rebuild)
- scenario: Restore a saved history with a removal whose args contain the original node snapshot in `nodes` but omit `detached`. Both recovery modes accept the entry because each node has an id. Undo dereferences the missing list in the stale-replay check and throws, leaving the entry on top instead of reporting a malformed op at restore.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opTable.ts, packages/core/src/core/scene/opMemory.ts
- size: function
- cause: removal validation checks only node ids
- confidence: sure

## A live path effect accepts unused dependencies that SVG restore rejects
- where: packages/core/src/core/scene/pathEffects/derive.ts:102 (pathEffectNode)
- scenario: A caller passes two selected shapes to `pathEffectNode({ kind: 'roughen', size: 3 }, [a, b], layer, derivations)`. The live node renders a roughening of a while retaining b as a dependency, so deleting the unused b deletes the effect. An SVG round trip rejects the same arity and opens the effect as static paths. The builder should reject a source list the effect cannot use.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/pathEffects/derive.ts, packages/core/src/core/scene/pathEffects/effects.ts
- size: design
- cause: source arity checked only by saved-effect reader
- confidence: sure

## Equal decoration paints split at a styled-run boundary
- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:60 (alike)
- scenario: Two neighboring underlined text runs have identical solid ink and the same decoration metrics, with their ink defined by separate fill objects. The text item reader carries each run's fill into its bands. The join compares references, so it makes two ribbons even though the painted styles are equal, leaving a seam or angular mismatch at a run boundary on a curved spine.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/pathEffects/textAlongBands.ts
- size: line
- cause: paint reference comparison
- confidence: likely

## Node type documentation incorrectly says derived paths only reach the painter
- where: packages/core/src/core/scene/nodeTypes.ts:62 (NodeBase.derivePose)
- scenario: A consumer reads the field documentation to decide whether assigning a derived path can change picking without a derived pose. The documentation says it only reaches the painter, but derived paths are read by the pick index and provide the derived painter's silhouette for hit testing.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/nodeTypes.ts
- size: line
- cause: stale description of derived path consumers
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

<!-- done: 9 findings, files read: 16 -->
