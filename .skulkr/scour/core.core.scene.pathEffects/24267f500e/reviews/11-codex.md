## A pose override listener can run before the scene notification reaches later subscribers
- where: packages/core/src/core/scene/notifier.ts:112 (whenSettled)
- scenario: A scene subscriber sets a pose override on its first call. The override publishes through `whenSettled`, which sees no hold and calls its listeners immediately, even though the scene's notification is still visiting subscribers. The override notice should wait until the scene pass completes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: immediate delivery ignores active emission
- confidence: sure

## A scene snapshot drops symbol-keyed fields from plain node data
- where: packages/core/src/core/scene/owned.ts:54 (detachIn)
- scenario: A scene typed with plain object data has an enumerable symbol-keyed field for application metadata. The live node retains the field, but the in-memory snapshot's data omits it even though it has the same declared data type. The snapshot should carry a detached copy of the field.
- evidence: read
- severity: low
- fix:
- size: function
- cause: object copy enumerates only string keys
- confidence: sure

## A decoration starting at a pen lift bridges the gap between subpaths
- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:80 (liftsWithin)
- scenario: Lay two 10-unit items on `M0 0 L10 0 M20 0 L30 0` with only the second item underlined. Its ribbon begins at distance 10, exactly at the pen lift. Because the lift is excluded and the default station at the lift is the arriving one, the ribbon starts at x=10 and bridges to the second subpath. It should start at x=20.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ribbon endpoints do not select the appropriate side of a pen lift
- confidence: sure

## Repeating a multipart source interleaves the paint of overlapping copies
- where: packages/core/src/core/scene/pathEffects/effects.ts:151 (effectParts)
- scenario: Repeat a multipart shape with an opaque background and a foreground accent, with the copies overlapping because their combined width exceeds the spine length. The renderer receives every background followed by every accent, so a previous copy's accent can cover a later copy's background. Painting complete copies in station order preserves the foreground and background order of each copy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: repeat results are flattened part first
- confidence: sure

## Grid rules that change shape data show the old geometry during a resize
- where: packages/core/src/core/scene/outputGrid.ts:130 (quantizedPreview)
- scenario: A rule rounds a mark's painted corner radius in `data` to match its snapped width. The resize preview applies only the rule's pose, so the painter shows the previous radius until the commit's quantize pass writes both values. The preview and release should show the same grid-resolved shape.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/frame.ts, packages/editing/src/actions/move/frame.ts, packages/editing/src/actions/rotate/frame.ts, packages/editing/src/actions/clone/action.ts
- size: design
- cause: preview discards the data half of stored quantization
- confidence: sure

## Reflow listeners can publish a scene change before the remaining reflow reports
- where: packages/core/src/core/scene/notifier.ts:82 (deferred)
- scenario: A batch settles both its own layout change and a nested untracked layout change. A listener on the first reflow makes a bare scene write. The hold has already been released, so this write can notify scene subscribers and flush settled notices before the next reflow report. The batch explicitly emits all its reports before scene subscribers hear the edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: settle phase allows reentrant notification
- confidence: sure

## History restore can bind an adapter op to an unrelated scene handler
- where: packages/core/src/core/scene/outerOps.ts:96 (rebuild)
- scenario: An app registers a scene kind called `setSelection` and also uses core's `createSetSelectionOp` in `applyBatch`. A selection-only edit is saved as the outer op under that name. On restore, undo runs the app's registered handler with the selection op's arguments instead of calling the adapter, because the serialized name resolves to the scene table first.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/ops/registry.ts
- size: design
- cause: history names collide across registries
- confidence: sure

## An explicitly unbounded repeat count fails SVG metadata validation
- where: packages/core/src/core/scene/pathEffects/effects.ts:85 (repeatAlong option rules)
- scenario: A caller supplies `{ kind: 'repeatAlong', count: Infinity, spacing: 12 }` to let spacing determine how many copies fit, following `RepeatAlongPathOptions.count`'s documented treatment of non-finite counts as unset. The effect renders, and SVG metadata serialization can represent Infinity, but metadata import rejects the effect because its count validator requires a finite number.
- evidence: read
- severity: low
- fix:
- size: line
- cause: saved repeat count check is stricter than the documented geometry option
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

<!-- done: 8 findings, files read: 16 -->
