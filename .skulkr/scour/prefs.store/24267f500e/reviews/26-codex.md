## Scoped length fields pick up position offsets
- where: packages/prefs/src/scopedUnit.ts:43 (prefLeafInUnitScopes)
- scenario: The selection inspector draws text padding or a node's width under a scope with factor 2 and origin 10. A stored length of zero displays as -5, and typing a length of 5 stores 20 instead of 10. The affine conversion is appropriate for position fields such as pose.x. The length fields need the scale alone, as in quantity's lengthInRoot.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/number.ts, packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts
- size: design
- cause: scope origin included in length conversion
- confidence: sure

## Schema imports requiring a Vite plugin fail during CSS generation
- where: packages/prefs/src/schemaModule.ts:80 (clientLikeEnvironment)
- scenario: An app plugin supplies a virtual design-token module used to define a numeric preference default. The app client resolves the import through the plugin's resolveId and load hooks. The stylesheet runner creates a fresh Vite config with only its own tracking plugin, so the same import cannot resolve and loading the stylesheet fails.
- evidence: read
- severity: medium
- size: design
- cause: isolated runner drops app plugin hooks
- confidence: sure

## Flushing during a hold bypasses pending persistent writes
- where: packages/prefs/src/store.ts:280 (createPrefsStore)
- scenario: Set a preference with a debounced storage adapter, take hold({}) before the write sends, then await flush(). The detached cache has no queued writes and returns true while the persistent adapter still holds the old value. Flush should send and await the write queued before the hold. If the hold has its own edits, the same call can report false from the detached cache even when every persistent write succeeds.
- evidence: read
- severity: medium
- size: line
- cause: persistence operation follows the active read cache
- confidence: sure

## Pinning an empty scoped paint loses that option on JSON reload
- where: packages/prefs/src/storeWrites.ts:155 (prefWrites)
- scenario: A clearable paint starts Auto with an auto.value scoped by mode. The light option explicitly holds undefined, and the shared paint is red. setAuto('fill', false) pins the visible empty light option in memory. The pin writes undefined into the scope member because null is itself a valid no-paint value. JSON drops that member, so after reload light inherits red. The pin needs a persistable representation of the empty member that preserves its distinction from null and from an absent override.
- evidence: read
- severity: medium
- fix: packages/prefs/src/leafRecord.ts
- size: design
- cause: no JSON-safe empty member for nullable kinds
- confidence: sure

## Reusing a CSS plugin across overlapping roots serves the second root's sheet to the first
- where: packages/prefs/src/vite.ts:70 (weaselPrefsCss)
- scenario: Run two Vite builds with the same plugin instance and different roots. The first load awaits a schema import while the second build runs configResolved and clears the shared sheet. When the first import completes, its load sees a different sheet and retries using the second root's config or pending sheet. Each build should receive the CSS from its own schema files.
- evidence: read
- severity: low
- size: design
- cause: mutable plugin state shared across build environments
- confidence: sure

## Files read

packages/prefs/src/open.ts
packages/prefs/src/order.ts
packages/prefs/src/pair.ts
packages/prefs/src/prefBindings.ts
packages/prefs/src/react.ts
packages/prefs/src/repairedOverrides.ts
packages/prefs/src/schemaModule.ts
packages/prefs/src/scopedUnit.ts
packages/prefs/src/selectors.ts
packages/prefs/src/snapshot.ts
packages/prefs/src/sources/policy.ts
packages/prefs/src/sources/prefsSource.ts
packages/prefs/src/sources/selectionSource.ts
packages/prefs/src/sources/valuesSource.ts
packages/prefs/src/splitCheck.ts
packages/prefs/src/stamp.ts
packages/prefs/src/store.auto.fixture.ts
packages/prefs/src/store.ts
packages/prefs/src/storeWrites.ts
packages/prefs/src/tabRuns.ts
packages/prefs/src/tags.ts
packages/prefs/src/testing/editAssetSet.ts
packages/prefs/src/type.ts
packages/prefs/src/usePrefsStore.ts
packages/prefs/src/vite.ts
packages/prefs/src/weightAxes.ts

<!-- done: 5 findings, files read: 26 -->
